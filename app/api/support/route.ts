import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue,responseError } from '@/lib/server/authorization';
import { formSuccess,formError } from '@/lib/server/forms';
import { database,row,rows,now } from '@/lib/server/storage';
import { getTitleSummary,titleEpisode } from '@/lib/server/catalog';
import { categories,type Ticket } from '@/lib/server/support';
import { supportRequestId,sendSupportReply } from '@/lib/server/support-writes';
import { required } from '@/lib/server/validation';
import { supportReturnPath,supportListPageSize } from '@/lib/support-list';
import { replyPageUrl } from '@/lib/support-thread';
import { supportApiState,viewerSupportList } from '@/lib/server/support-list';
export async function GET(request:Request){try{
 const user=await userRequest(request,true),state=supportApiState(new URL(request.url).searchParams);
 if(!state)return Response.json({tickets:await rows<Ticket>('SELECT * FROM support_tickets WHERE user_id=? ORDER BY updated_at DESC LIMIT 50',user.userId)},{headers:{'Cache-Control':'private, no-store'}});
 const result=await viewerSupportList(user.userId,state);
 return Response.json({tickets:result.items,total:result.total,page:result.page,pages:result.pages,pageSize:supportListPageSize},{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return responseError(error)}}
export async function POST(request:Request){let returnTo:string|undefined;try{
 const user=await userRequest(request,true),form=await readForm(request),action=textValue(form,'action'),message=required(form,'message',2000),time=now();
 returnTo=form.getAll('return_to').length<=1?supportReturnPath(String(form.get('return_to')||'')):undefined;
 const destination=(ticketId:string)=>{const path=replyPageUrl(ticketId,false,undefined,returnTo);return path+(path.includes('?')?'&':'?')+'notice=sent';};
 if(message.length<5)throw new HttpError('Please include a little more detail.');
 const id=supportRequestId(form);
 if(action==='reply'){
  const ticketId=required(form,'ticket_id',80);await sendSupportReply(user,ticketId,message,id);
  return formSuccess(request,destination(ticketId));
 }
 if(action&&action!=='create')throw new HttpError('Choose a valid support action.');
 const category=required(form,'category',40),subject=required(form,'subject',120),titleId=textValue(form,'title_id',80)||null,episodeId=textValue(form,'episode_id',80)||null;
 if(!categories.includes(category as typeof categories[number]))throw new HttpError('Choose a request category.');
 if(titleId){const title=await getTitleSummary(titleId);if(!title)throw new HttpError('This title is no longer available.');if(episodeId&&!await titleEpisode(title,episodeId))throw new HttpError('Choose a valid episode.');}else if(episodeId)throw new HttpError('Choose the title for this episode.');
 const matches=(ticket:Ticket|null)=>{
  if(!ticket)return false;
  if(ticket.user_id!==user.userId||ticket.category!==category||ticket.subject!==subject||ticket.message!==message||ticket.title_id!==titleId||ticket.episode_id!==episodeId)throw new HttpError('This request ID was already used. Keep a copy of your message, then refresh before sending it again.',409);
  return true;
 };
 if(matches(await row<Ticket>('SELECT * FROM support_tickets WHERE id=?',id)))return formSuccess(request,destination(id));
 const key='support_quota:'+user.userId,window=Math.floor(time/86400),db=database();
 const results=await db.batch([
  // A simultaneous retry cannot consume another daily slot. Both statements
  // execute in one transaction, so the existence check includes earlier sends.
  db.prepare("INSERT INTO settings (key,value) SELECT ?,json_object('window',?,'count',1,'request',?) WHERE NOT EXISTS (SELECT 1 FROM support_tickets WHERE id=?) ON CONFLICT(key) DO UPDATE SET value=json_object('window',?,'count',CASE WHEN json_extract(value,'$.window')=? THEN json_extract(value,'$.count')+1 ELSE 1 END,'request',?) WHERE json_extract(value,'$.window')!=? OR json_extract(value,'$.count')<5").bind(key,window,id,id,window,window,id,window),
  db.prepare("INSERT INTO support_tickets (id,user_id,category,subject,message,title_id,episode_id,status,created_at,updated_at) SELECT ?,?,?,?,?,?,?,'open',?,? WHERE changes()>0 AND EXISTS (SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.request')=?) ON CONFLICT(id) DO NOTHING").bind(id,user.userId,category,subject,message,titleId,episodeId,time,time,key,id)
 ]);
 if(!results[1].meta.changes&&!matches(await row<Ticket>('SELECT * FROM support_tickets WHERE id=?',id)))throw new HttpError('You can open up to five requests each day. Add a reply to an existing request instead.',429);
 return formSuccess(request,destination(id));
}catch(error){return formError(request,error,returnTo)}}
