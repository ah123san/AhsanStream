import { database } from './storage';
import { HttpError } from './authorization';

export const BACKUP_EXPORT_LIMIT=25*1024*1024;
export const BACKUP_EXPORT_ROWS=10000;
const columns={
 titles:'id,title,type,year,duration,description,genres,language,status,poster_asset,poster_url,video_asset,video_url,subtitle_asset,subtitle_language,creator,age_rating,rights_notes,created_at,updated_at',
 episodes:'id,title_id,season,number,title,duration,description,video_asset,video_url,subtitle_asset,subtitle_language',
 assets:'id,owner_id,object_key,name,kind,content_type,size,status,integrity,created_at',
 settings:'key,value',
 members:'user_id,email,name,role,status,joined_at,last_seen_at',
 profiles:'user_id,display_name,avatar_color,avatar_style,preferences,created_at,updated_at',
 library_items:'user_id,title_id,created_at',
 watch_progress:'user_id,title_id,episode_id,position,duration,updated_at',
 support_tickets:'id,user_id,category,subject,message,title_id,episode_id,status,created_at,updated_at',
 support_messages:'id,ticket_id,user_id,message,staff,created_at',
 audit_events:'id,actor_id,actor_email,action,target_id,details,created_at',
 catalog_backups:'id,owner_id,object_key,filename,status,size,sha256,title_count,episode_count,created_at',
 billing_orders:'id,user_id,request_id,provider,environment,provider_reference,amount_minor,currency,period_months,status,created_at,updated_at,paid_at,period_start,period_end',
 billing_events:'id,provider,environment,event_id,order_id,kind,fingerprint,applied,received_at'
} as const;
type BackupTable=keyof typeof columns;
export async function exportBackup(full=false,maxBytes=BACKUP_EXPORT_LIMIT){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<8192||maxBytes>BACKUP_EXPORT_LIMIT)throw new Error('Invalid backup transport budget.');
 const tables:BackupTable[]=['titles','episodes','assets','settings',...(full?['members','profiles','library_items','watch_progress','support_tickets','support_messages','audit_events','catalog_backups','billing_orders','billing_events'] as const:[])];
 const datasets=tables.map(table=>({table,fields:columns[table],where:table==='assets'||table==='catalog_backups'?"status='ready'":table==='settings'&&!full?"key IN ('show_samples','site_notice','playback_paused')":'1'}));
 // Count at most one row beyond the limit. SQLite computes compact JSON sizes
 // without returning record text; the reserve covers pretty printing/numbers.
 // All identifiers and filters below are fixed application definitions.
 const sizes=datasets.map(set=>{
  const fields=set.fields.split(','),json='json_array('+set.fields+')',reserve=fields.reduce((n,field)=>n+field.length+3,fields.length*32+64);
  const limited=' FROM '+set.table+' WHERE '+set.where+' LIMIT '+(BACKUP_EXPORT_ROWS+1);
  return "('"+set.table+"',(SELECT COUNT(*) FROM (SELECT 1"+limited+')),(SELECT COALESCE(SUM(length(CAST('+json+' AS BLOB))+'+reserve+'),0) FROM (SELECT '+set.fields+limited+')))';
 }).join(',');
 const prefix='WITH export_sizes(table_name,row_count,estimated_bytes) AS (VALUES '+sizes+'),export_budget AS (SELECT MAX(row_count) AS max_rows,SUM(estimated_bytes)+8192 AS estimated_bytes FROM export_sizes) ';
 const db=database(),results=await db.batch([
  db.prepare(prefix+'SELECT export_sizes.*,export_budget.estimated_bytes AS total_bytes FROM export_sizes CROSS JOIN export_budget'),
  ...datasets.map(set=>db.prepare(prefix+'SELECT '+set.fields+' FROM '+set.table+' WHERE '+set.where+' AND EXISTS (SELECT 1 FROM export_budget WHERE max_rows<='+BACKUP_EXPORT_ROWS+' AND estimated_bytes<=?1) LIMIT '+BACKUP_EXPORT_ROWS).bind(maxBytes))
 ]);
 const sizesResult=results[0].results as {table_name:string;row_count:number;estimated_bytes:number;total_bytes:number}[];
 if(sizesResult.some(size=>size.row_count>BACKUP_EXPORT_ROWS))throw new HttpError('This database is too large for the browser export. Use a provider-level database backup.',413);
 const large=()=>new HttpError(maxBytes<BACKUP_EXPORT_LIMIT?'Stored catalog copies are limited to 5 MB. Download a catalog export instead.':'This export is too large. Use a provider-level database backup.',413);
 if(sizesResult[0].total_bytes>maxBytes)throw large();
 const data:Record<string,unknown[]>={};
 datasets.forEach((set,index)=>{
  const rows=results[index+1].results,size=sizesResult.find(size=>size.table_name===set.table);
  if(!size||rows.length!==size.row_count)throw new Error('Backup export snapshot was incomplete.');
  data[set.table]=rows;
 });
 const notes=['This JSON includes database records and a media manifest, not video or image bytes.','Download each ready media file separately. A copy on different hosting needs new storage bindings and authentication mapping.','Version 3 preserves purchased membership durations as well as server-verified SHA-256 chunk fingerprints for completed uploads that have them. Empty integrity records mark older/unverified media; they do not prove original bytes.'];
 if(full)notes.push('Ready saved catalog-copy records are included. Download their JSON files separately from Saved backups. Interrupted copies and temporary recovery previews are excluded.','Billing orders and event deduplication records are included. Protect this financial data and map account IDs when recovering on other hosting. Provider credentials are not included.');
 const exportedAt=new Date().toISOString(),payload={format:'ahsan-stream-backup',version:3,exportedAt,scope:full?'full':'catalog',mediaIncluded:false,incompleteUploadsIncluded:false,savedCatalogCopiesIncluded:full,incompleteCatalogCopiesIncluded:false,temporaryRecoveryPreviewsIncluded:false,notes,tables:data};
 const content=JSON.stringify(payload,null,2),bytes=new TextEncoder().encode(content);if(bytes.length>maxBytes)throw large();
 return {content,bytes,payload};
}
