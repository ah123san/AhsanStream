import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now } from '@/lib/server/storage';
import { formSuccess,formError } from '@/lib/server/forms';
import { historyReturnPath } from '@/lib/history';
import { accountRemovalForm, removeAccountData } from '@/lib/server/account-removal';
export async function POST(request:Request){let historyPath:string|undefined;try{
 const user=await userRequest(request,true),form=await readForm(request),action=textValue(form,'action');
 if(action==='close-account'){
  await removeAccountData(user,accountRemovalForm(form),'self');
  return formSuccess(request,'/settings/closed');
 }
 if(action==='remove-progress')historyPath=historyReturnPath(textValue(form,'return_to',160));
 if(form.get('confirm')!=='yes')throw new HttpError('Confirm this action before continuing.');
 const statements:D1PreparedStatement[]=[];
 if(action==='clear-history'||action==='delete-data')statements.push(database().prepare('DELETE FROM watch_progress WHERE user_id=?').bind(user.userId));
 if(action==='clear-list'||action==='delete-data')statements.push(database().prepare('DELETE FROM library_items WHERE user_id=?').bind(user.userId));
 if(action==='reset-settings')statements.push(database().prepare("UPDATE profiles SET preferences='{}',updated_at=? WHERE user_id=?").bind(now(),user.userId));
 if(action==='delete-data')statements.push(database().prepare('DELETE FROM support_tickets WHERE user_id=?').bind(user.userId),database().prepare('DELETE FROM profiles WHERE user_id=?').bind(user.userId),database().prepare("UPDATE client_sessions SET revoked_at=?,code_hash='',token_hash='' WHERE user_id=? AND revoked_at=0").bind(now(),user.userId));
 if(action==='remove-progress'){const title=textValue(form,'title_id',80),episode=textValue(form,'episode_id',80);if(!title)throw new HttpError('Choose a history item.');statements.push(database().prepare('DELETE FROM watch_progress WHERE user_id=? AND title_id=? AND episode_id=?').bind(user.userId,title,episode));}
 if(!statements.length)throw new HttpError('Unknown account action.');
 await database().batch(statements);
 return formSuccess(request,historyPath?`${historyPath}${historyPath.includes('?')?'&':'?'}notice=removed`:action==='delete-data'?'/profile?notice=reset':`/settings?notice=${action}#privacy`);
}catch(e){return formError(request,e,historyPath)}}
