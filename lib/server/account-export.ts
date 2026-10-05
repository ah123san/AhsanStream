import { database } from './storage';
import { HttpError } from './authorization';

export const ACCOUNT_EXPORT_LIMIT=5*1024*1024;
export const ACCOUNT_EXPORT_ROWS=10000;
const unavailable='Your account is too large for this download. Contact support for a complete account export. Your saved data has not been changed.';
const datasets=[
 {key:'savedTitles',table:'library_items',fields:'title_id,created_at',where:'user_id=?1',order:'created_at DESC,title_id',text:['title_id']},
 {key:'watchHistory',table:'watch_progress',fields:'title_id,episode_id,position,duration,updated_at',where:'user_id=?1',order:'updated_at DESC,title_id,episode_id',text:['title_id','episode_id']},
 {key:'supportRequests',table:'support_tickets',fields:'id,user_id,category,subject,message,title_id,episode_id,status,created_at,updated_at',where:'user_id=?1',order:'created_at,rowid',text:['id','user_id','category','subject','message','title_id','episode_id','status']},
 {key:'supportReplies',table:'support_messages',fields:'ticket_id,message,staff,created_at',where:'ticket_id IN (SELECT id FROM support_tickets WHERE user_id=?1)',order:'created_at,rowid',text:['ticket_id','message']},
 {key:'paymentRecords',table:'billing_orders',fields:'id,provider,amount_minor,currency,period_months,status,created_at,paid_at,period_start,period_end',where:"user_id=?1 AND environment='live'",order:'created_at,id',text:['id','provider','currency','status']}
] as const;
// UTF-8 source bytes times six cover JSON's worst string escaping. Per-row and
// profile reserves cover keys, numbers, punctuation and pretty-print spacing.
// This is a conservative transport budget, not a storage/delete quota.
const counts=datasets.map(set=>'SELECT COUNT(*) AS n,COALESCE(SUM('+set.text.map(field=>"length(CAST(COALESCE("+field+",'') AS BLOB))").join('+')+'),0) AS bytes FROM '+set.table+' WHERE '+set.where).join(' UNION ALL ');
const budget='WITH export_sizes AS ('+counts+'),export_budget AS (SELECT COALESCE(SUM(n),0) AS total_rows,COALESCE(SUM(bytes*6+n*512),0)+16384 AS estimated_bytes FROM export_sizes) ';
export async function accountExportRecords(userId:string){
 const db=database(),result=await db.batch([
  db.prepare(budget+'SELECT total_rows,estimated_bytes FROM export_budget').bind(userId),
  ...datasets.map(set=>db.prepare(budget+'SELECT '+set.fields+' FROM '+set.table+' WHERE '+set.where+' AND EXISTS (SELECT 1 FROM export_budget WHERE total_rows<=?2 AND estimated_bytes<=?3) ORDER BY '+set.order+' LIMIT ?2').bind(userId,ACCOUNT_EXPORT_ROWS,ACCOUNT_EXPORT_LIMIT))
 ]);
 const size=result[0].results[0] as {total_rows:number;estimated_bytes:number};
 if(size.total_rows>ACCOUNT_EXPORT_ROWS||size.estimated_bytes>ACCOUNT_EXPORT_LIMIT)throw new HttpError(unavailable,413);
 const record=Object.fromEntries(datasets.map((set,index)=>[set.key,result[index+1].results]));
 // The size check and all five datasets share one D1 transaction. An oversized
 // account returns one budget row and no private record payloads.
 if(result.slice(1).reduce((n,item)=>n+item.results.length,0)!==size.total_rows)throw new Error('Account export snapshot was incomplete.');
 return record;
}
export function accountExportContent(profile:unknown,records:Record<string,unknown>){
 const content=JSON.stringify({exportedAt:new Date().toISOString(),profile,...records},null,2);
 if(new TextEncoder().encode(content).byteLength>ACCOUNT_EXPORT_LIMIT)throw new HttpError(unavailable,413);
 return content;
}
