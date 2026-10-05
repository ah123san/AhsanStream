import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { database, now } from './storage';
import { writePermission } from './write-access';
export function auditStatement(user:ChatGPTUser,action:string,target='',details:Record<string,unknown>={}){
 return database().prepare('INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) VALUES (?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.userId,user.email,action,target,JSON.stringify(details),now());
}
export async function audit(user:ChatGPTUser,action:string,target='',details:Record<string,unknown>={}){await auditStatement(user,action,target,details).run();}
// Put this statement before its guarded mutations in one D1 batch. Ownership
// is checked inside that transaction, after any form read or storage await.
export function ownerAudit(user:ChatGPTUser,action:string,target='',details:Record<string,unknown>={}){
 const access=writePermission(user,'owner'),eventId=crypto.randomUUID();
 const statement=database().prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? WHERE ${access.clause}`).bind(eventId,user.userId,user.email,action,target,JSON.stringify(details),now(),...access.values);
 return {statement,eventId,guard:'EXISTS (SELECT 1 FROM audit_events WHERE id=?)'};
}
