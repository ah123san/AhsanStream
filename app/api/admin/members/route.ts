import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { roles,type MemberRow } from '@/lib/server/access';
import { database,row,now } from '@/lib/server/storage';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{
 const actor=await adminRequest(request,'owner'),form=await readForm(request),id=textValue(form,'user_id',200),expectedEmail=textValue(form,'email',320).toLowerCase(),action=textValue(form,'action');
 if(form.get('confirm')!=='yes')throw new HttpError('Confirm the account and requested change.');
 const target=await row<MemberRow>('SELECT * FROM members WHERE user_id=?',id),owner=await row<{value:string}>("SELECT value FROM settings WHERE key='owner_user_id'");
 if(!target||target.email!==expectedEmail)throw new HttpError('The verified account changed or was not found. Refresh and choose it again.',409);
 if(id===actor.userId||id===owner?.value)throw new HttpError('The owner account cannot be changed here.',403);
 const value=textValue(form,action==='role'?'role':'status');
 if(action==='role'&&!roles.includes(value as typeof roles[number]))throw new HttpError('Choose an available role.');
 if(action==='status'&&!['active','suspended'].includes(value))throw new HttpError('Choose a valid access status.');
 if(!['role','status'].includes(action))throw new HttpError('Choose a valid member action.');
 const expectedRole=textValue(form,'expected_role'),expectedStatus=textValue(form,'expected_status');
 if(!roles.includes(expectedRole as typeof roles[number])||!['active','suspended'].includes(expectedStatus))throw new HttpError('Refresh Users & permissions, then confirm the current account access.');
 if(target.role!==expectedRole||target.status!==expectedStatus)throw new HttpError('This account’s permissions changed. Refresh and review them before saving.',409);
 if(target[action as 'role'|'status']===value)return formSuccess(request,`/admin/users?q=${encodeURIComponent(target.email)}&notice=unchanged`);
 const db=database(),eventId=crypto.randomUUID();
 // The conditional audit entry and its matching update share one transaction.
 // A changed email/role/status produces neither a mutation nor a success audit.
 const results=await db.batch([
  db.prepare('INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM members WHERE user_id=? AND email=? AND role=? AND status=?)').bind(eventId,actor.userId,actor.email,`member.${action}`,id,JSON.stringify({email:target.email,from:target[action as 'role'|'status'],to:value}),now(),id,expectedEmail,expectedRole,expectedStatus),
  db.prepare(action==='role'?'UPDATE members SET role=? WHERE user_id=? AND email=? AND role=? AND status=? AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)':'UPDATE members SET status=? WHERE user_id=? AND email=? AND role=? AND status=? AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)').bind(value,id,expectedEmail,expectedRole,expectedStatus,eventId)
 ]);
 if(results[1].meta.changes!==1)throw new HttpError('This account’s permissions changed. Refresh and review them before saving.',409);
 return formSuccess(request,`/admin/users?q=${encodeURIComponent(target.email)}&notice=saved`);
}catch(error){return formError(request,error)}}
