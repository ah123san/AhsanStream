import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { roles,type MemberRow } from '@/lib/server/access';
import { database,row,now } from '@/lib/server/storage';
import { formSuccess,formError } from '@/lib/server/forms';
import { requireWriteAccess,writePermission } from '@/lib/server/write-access';
export async function POST(request:Request){try{
 const actor=await adminRequest(request,'owner'),form=await readForm(request),id=textValue(form,'user_id',200),expectedEmail=textValue(form,'email',320).toLowerCase(),action=textValue(form,'action');
 await requireWriteAccess(actor,'owner');
 const allowed=['action','user_id','email','confirm','expected_role','expected_status',action==='role'?'role':'status'];
 for(const key of form.keys())if(!allowed.includes(key)||form.getAll(key).length!==1)throw new HttpError('Refresh Users & permissions and submit one account change.');
 if(form.get('confirm')!=='yes')throw new HttpError('Confirm the account and requested change.');
 const target=await row<MemberRow>('SELECT * FROM members WHERE user_id=?',id),owner=await row<{value:string}>("SELECT value FROM settings WHERE key='owner_user_id'");
 if(!target||target.email!==expectedEmail)throw new HttpError('The verified account changed or was not found. Refresh and choose it again.',409);
 if(id===actor.userId||id===owner?.value)throw new HttpError('The owner account cannot be changed here.',403);
 const value=textValue(form,action==='role'?'role':'status');
 if(action==='role'&&!roles.includes(value as typeof roles[number]))throw new HttpError('Choose an available role.');
 if(action==='status'&&!['active','suspended'].includes(value))throw new HttpError('Choose a valid access status.');
 if(!['role','status'].includes(action))throw new HttpError('Choose a valid member action.');
 // Expected fields are the exact old snapshot, not values to grant. Allow a
 // confirmed Owner to repair an invalid legacy role/status while all new values
 // remain restricted to the recognized choices above.
 const expectedRole=form.get('expected_role'),expectedStatus=form.get('expected_status');
 if(typeof expectedRole!=='string'||typeof expectedStatus!=='string'||expectedRole.length>200||expectedStatus.length>200)throw new HttpError('Refresh Users & permissions, then confirm the current account access.');
 if(target.role!==expectedRole||target.status!==expectedStatus)throw new HttpError('This account’s permissions changed. Refresh and review them before saving.',409);
 if(target[action as 'role'|'status']===value&&!(action==='status'&&value==='suspended'))return formSuccess(request,`/admin/users?q=${encodeURIComponent(target.email)}&notice=unchanged`);
 const db=database(),eventId=crypto.randomUUID(),access=writePermission(actor,'owner');
 // The conditional audit entry and its matching update share one transaction.
 // A changed email/role/status produces neither a mutation nor a success audit.
 const statements=[
  db.prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM members WHERE user_id=? AND email=? AND role=? AND status=?) AND NOT EXISTS (SELECT 1 FROM settings WHERE key='owner_user_id' AND value=?) AND ${access.clause}`).bind(eventId,actor.userId,actor.email,`member.${action}`,id,JSON.stringify({email:target.email,from:target[action as 'role'|'status'],to:value}),now(),id,expectedEmail,expectedRole,expectedStatus,id,...access.values),
  db.prepare(action==='role'?'UPDATE members SET role=? WHERE user_id=? AND email=? AND role=? AND status=? AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)':'UPDATE members SET status=? WHERE user_id=? AND email=? AND role=? AND status=? AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)').bind(value,id,expectedEmail,expectedRole,expectedStatus,eventId)
 ];
 if(action==='status'&&value==='suspended')statements.push(db.prepare("UPDATE client_sessions SET revoked_at=?,token_hash='',code_hash='' WHERE user_id=? AND revoked_at=0 AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)").bind(now(),id,eventId));
 const results=await db.batch(statements);
 if(results[1].meta.changes!==1){await requireWriteAccess(actor,'owner');throw new HttpError('This account’s permissions changed. Refresh and review them before saving.',409);}
 return formSuccess(request,`/admin/users?q=${encodeURIComponent(target.email)}&notice=saved`);
}catch(error){return formError(request,error)}}
