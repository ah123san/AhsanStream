import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { HttpError } from './authorization';
import { database,row,now } from './storage';
import { SUPPORT_REPLY_LIMIT,type Ticket,type SupportMessage } from './support';
import { requireWriteAccess,writePermission } from './write-access';
export type SupportState=Ticket&{reply_count:number;reply_last:number};
const ticketColumns=['id','user_id','category','subject','message','title_id','episode_id','status','created_at','updated_at'] as const;
const changed='This conversation changed since you opened it. Your changes were not saved. Keep a copy of your reply, then refresh and review the latest messages.';
const reload='This request ID was already used. Keep a copy of your reply, then refresh before sending it again.';
export function supportRequestId(form:FormData){
 const values=form.getAll('request_id');
 if(values.length>1)throw new HttpError('Reload the form before sending this request.');
 const raw=values[0]??null;
 if(raw===null)return crypto.randomUUID(); // Older clients have no retry identifier.
 if(typeof raw!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw))throw new HttpError('Reload the form before sending this request.');
 return raw.toLowerCase();
}
async function digest(value:unknown){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function supportState(id:string):Promise<SupportState|null>{
 return row<SupportState>('SELECT t.*,(SELECT COUNT(*) FROM support_messages WHERE ticket_id=t.id) AS reply_count,COALESCE((SELECT MAX(rowid) FROM support_messages WHERE ticket_id=t.id),0) AS reply_last FROM support_tickets t WHERE t.id=?',id);
}
// This token compares the saved conversation. It never grants account access.
export function supportVersion(state:SupportState){
 return digest([...ticketColumns.map(column=>state[column]),state.reply_count,state.reply_last]);
}
function sameReply(saved:SupportMessage|null,user:ChatGPTUser,id:string,message:string){
 if(!saved)return false;
 if(saved.ticket_id!==id||saved.user_id!==user.userId||saved.staff!==0||saved.message!==message)throw new HttpError(reload,409);
 return true;
}
export async function sendSupportReply(user:ChatGPTUser,id:string,message:string,requestId:string){
 // All callers are authorized before entering this helper; ticket ownership is
 // checked again inside the insert and status update, in the same transaction.
 const ticket=await row<Ticket>('SELECT * FROM support_tickets WHERE id=? AND user_id=?',id,user.userId);
 if(!ticket)throw new HttpError('Support request not found.',404);
 if(sameReply(await row<SupportMessage>('SELECT * FROM support_messages WHERE id=?',requestId),user,id,message))return;
 const time=now(),db=database();
 const result=await db.batch([
  db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) SELECT ?,id,?,?,0,? FROM support_tickets WHERE id=? AND user_id=? AND (SELECT COUNT(*) FROM support_messages WHERE ticket_id=?)<? ON CONFLICT(id) DO NOTHING').bind(requestId,user.userId,message,time,id,user.userId,id,SUPPORT_REPLY_LIMIT),
  // changes() is the immediately preceding insert within this atomic D1 batch.
  // A retry or full conversation changes neither the status nor updated time.
  db.prepare("UPDATE support_tickets SET status='open',updated_at=max(updated_at,?) WHERE id=? AND user_id=? AND changes()>0").bind(time,id,user.userId)
 ]);
 if(result[0].meta.changes===1)return;
 if(sameReply(await row<SupportMessage>('SELECT * FROM support_messages WHERE id=?',requestId),user,id,message))return;
 if(!await row<Ticket>('SELECT * FROM support_tickets WHERE id=? AND user_id=?',id,user.userId))throw new HttpError('Support request not found.',404);
 throw new HttpError('This conversation is full. Please open a new request.',429);
}
type SupportAudit={actor_id:string;action:string;target_id:string;details:string};
async function isStaffRetry(user:ChatGPTUser,id:string,requestId:string,hash:string){
 const saved=await row<SupportAudit>('SELECT actor_id,action,target_id,details FROM audit_events WHERE id=?',requestId);
 if(!saved)return false;
 let details:Record<string,unknown>={};
 try{const parsed=JSON.parse(saved.details);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))details=parsed;}catch{}
 if(saved.actor_id!==user.userId||saved.action!=='support.update'||saved.target_id!==id||details.request_hash!==hash)throw new HttpError(reload,409);
 return true;
}
export async function saveSupportResponse(user:ChatGPTUser,id:string,status:string,message:string,requestId:string,version:FormDataEntryValue|null){
 await requireWriteAccess(user,'support');const access=writePermission(user,'support');
 const current=await supportState(id);if(!current)throw new HttpError('Support request not found.',404);
 const hash=await digest([status,message]);
 // A completed retry succeeds even after newer messages/statuses, without
 // overwriting them or creating a second reply/audit.
 if(await isStaffRetry(user,id,requestId,hash))return;
 if(version!==null){
  if(typeof version!=='string'||!/^[a-f0-9]{64}$/.test(version))throw new HttpError('Reload this conversation before saving.');
  if(version!==await supportVersion(current))throw new HttpError(changed,409);
 }
 if(message&&current.reply_count>=SUPPORT_REPLY_LIMIT)throw new HttpError('This conversation has reached its reply limit.',429);
 const db=database(),time=now(),snapshot=ticketColumns.map(column=>'t.'+column+' IS ?').join(' AND '),values=ticketColumns.map(column=>current[column]);
 const statements=[
  db.prepare('INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? FROM support_tickets t WHERE '+snapshot+' AND (SELECT COUNT(*) FROM support_messages WHERE ticket_id=t.id)=? AND COALESCE((SELECT MAX(rowid) FROM support_messages WHERE ticket_id=t.id),0)=? AND NOT EXISTS (SELECT 1 FROM support_messages WHERE id=?) AND '+access.clause+' ON CONFLICT(id) DO NOTHING').bind(requestId,user.userId,user.email,'support.update',id,JSON.stringify({from:current.status,to:status,replied:!!message,request_hash:hash}),time,...values,current.reply_count,current.reply_last,requestId,...access.values)
 ];
 if(message)statements.push(db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) SELECT ?,?,?,?,1,? WHERE changes()>0').bind(requestId,id,user.userId,message,time));
 statements.push(db.prepare('UPDATE support_tickets SET status=?,updated_at=max(updated_at,?) WHERE id=? AND changes()>0').bind(status,time,id));
 const result=await db.batch(statements);if(result[0].meta.changes===1)return;
 await requireWriteAccess(user,'support');
 if(await isStaffRetry(user,id,requestId,hash))return;
 if(await row<SupportMessage>('SELECT * FROM support_messages WHERE id=?',requestId))throw new HttpError(reload,409);
 if(!await supportState(id))throw new HttpError('Support request not found.',404);
 throw new HttpError(changed,409);
}
