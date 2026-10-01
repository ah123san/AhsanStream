import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { roles,type MemberRow } from '@/lib/server/access';
import { database,row } from '@/lib/server/storage';
import { auditStatement } from '@/lib/server/audit';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{
 const actor=await adminRequest(request,'owner'),form=await request.formData(),id=textValue(form,'user_id',200),expectedEmail=textValue(form,'email',320).toLowerCase(),action=textValue(form,'action');
 if(form.get('confirm')!=='yes')throw new HttpError('Confirm the account and requested change.');
 const target=await row<MemberRow>('SELECT * FROM members WHERE user_id=?',id),owner=await row<{value:string}>("SELECT value FROM settings WHERE key='owner_user_id'");
 if(!target||target.email!==expectedEmail)throw new HttpError('The verified account changed or was not found. Refresh and choose it again.',409);
 if(id===actor.userId||id===owner?.value)throw new HttpError('The owner account cannot be changed here.',403);
 const value=textValue(form,action==='role'?'role':'status');
 if(action==='role'&&!roles.includes(value as typeof roles[number]))throw new HttpError('Choose an available role.');
 if(action==='status'&&!['active','suspended'].includes(value))throw new HttpError('Choose a valid access status.');
 if(!['role','status'].includes(action))throw new HttpError('Choose a valid member action.');
 await database().batch([
  database().prepare(action==='role'?'UPDATE members SET role=? WHERE user_id=? AND email=?':'UPDATE members SET status=? WHERE user_id=? AND email=?').bind(value,id,expectedEmail),
  auditStatement(actor,`member.${action}`,id,{email:target.email,from:target[action as 'role'|'status'],to:value})
 ]);
 return formSuccess(request,`/admin/users?q=${encodeURIComponent(target.email)}&notice=saved`);
}catch(error){return formError(request,error)}}
