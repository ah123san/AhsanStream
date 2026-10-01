import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { database, now } from './storage';
export function auditStatement(user:ChatGPTUser,action:string,target='',details:Record<string,unknown>={}){
 return database().prepare('INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) VALUES (?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.userId,user.email,action,target,JSON.stringify(details),now());
}
export async function audit(user:ChatGPTUser,action:string,target='',details:Record<string,unknown>={}){await auditStatement(user,action,target,details).run();}
