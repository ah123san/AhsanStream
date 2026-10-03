import { database } from './storage';
import type { SupportMessage } from './support';
export type ReplyWindow={messages:SupportMessage[];total:number;page:number;pages:number};
export async function supportReplies(id:string,requested:number):Promise<ReplyWindow> {
 const db=database(),result=await db.batch([
  db.prepare('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?').bind(id),
  db.prepare('SELECT * FROM support_messages WHERE ticket_id=?1 ORDER BY created_at,rowid LIMIT 25 OFFSET CASE WHEN ?2=0 THEN max(0,CAST(((SELECT COUNT(*) FROM support_messages WHERE ticket_id=?1)-1)/25 AS INTEGER))*25 ELSE min(?2-1,max(0,CAST(((SELECT COUNT(*) FROM support_messages WHERE ticket_id=?1)-1)/25 AS INTEGER)))*25 END').bind(id,requested)
 ]);
 const total=(result[0].results[0] as {n:number}).n,pages=Math.max(1,Math.ceil(total/25));
 return {messages:result[1].results as SupportMessage[],total,pages,page:requested?Math.min(requested,pages):pages};
}
