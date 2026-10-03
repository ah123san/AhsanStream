import { userRequest,HttpError,textValue,responseError } from '@/lib/server/authorization';
import { formSuccess,formError } from '@/lib/server/forms';
import { database,row,rows,now } from '@/lib/server/storage';
import { getTitleSummary,titleEpisode } from '@/lib/server/catalog';
import { categories,type Ticket } from '@/lib/server/support';
import { required } from '@/lib/server/validation';
export async function GET(request:Request){try{const user=await userRequest(request,true);return Response.json({tickets:await rows<Ticket>('SELECT * FROM support_tickets WHERE user_id=? ORDER BY updated_at DESC LIMIT 50',user.userId)},{headers:{'Cache-Control':'no-store'}});}catch(error){return responseError(error)}}
export async function POST(request:Request){try{
 const user=await userRequest(request,true),form=await request.formData(),action=textValue(form,'action'),message=required(form,'message',2000),time=now();
 if(message.length<5)throw new HttpError('Please include a little more detail.');
 if(action==='reply'){
  const id=required(form,'ticket_id',80),ticket=await row<Ticket>('SELECT * FROM support_tickets WHERE id=? AND user_id=?',id,user.userId);if(!ticket)throw new HttpError('Support request not found.',404);
  const count=await row<{n:number}>('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?',id);if((count?.n||0)>=100)throw new HttpError('This conversation is full. Please open a new request.',429);
  await database().batch([database().prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,0,?)').bind(crypto.randomUUID(),id,user.userId,message,time),database().prepare("UPDATE support_tickets SET status='open',updated_at=? WHERE id=? AND user_id=?").bind(time,id,user.userId)]);
  return formSuccess(request,`/support/${id}?notice=sent`);
 }
 const category=required(form,'category',40),subject=required(form,'subject',120),titleId=textValue(form,'title_id',80)||null,episodeId=textValue(form,'episode_id',80)||null;
 if(!categories.includes(category as typeof categories[number]))throw new HttpError('Choose a request category.');
 if(titleId){const title=await getTitleSummary(titleId);if(!title)throw new HttpError('This title is no longer available.');if(episodeId&&!await titleEpisode(title,episodeId))throw new HttpError('Choose a valid episode.');}else if(episodeId)throw new HttpError('Choose the title for this episode.');
 const requested=textValue(form,'request_id',80).toLowerCase();if(requested&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(requested))throw new HttpError('Reload the form before sending this request.');
 const id=requested||crypto.randomUUID(),existing=await row<{user_id:string}>('SELECT user_id FROM support_tickets WHERE id=?',id);if(existing){if(existing.user_id!==user.userId)throw new HttpError('Reload the form before sending this request.',409);return formSuccess(request,`/support/${id}?notice=sent`);}
 const key=`support_quota:${user.userId}`,window=Math.floor(time/86400);
 const results=await database().batch([
  database().prepare("INSERT INTO settings (key,value) VALUES (?,json_object('window',?,'count',1,'request',?)) ON CONFLICT(key) DO UPDATE SET value=json_object('window',?,'count',CASE WHEN json_extract(value,'$.window')=? THEN json_extract(value,'$.count')+1 ELSE 1 END,'request',?) WHERE json_extract(value,'$.window')!=? OR json_extract(value,'$.count')<5").bind(key,window,id,window,window,id,window),
  database().prepare("INSERT INTO support_tickets (id,user_id,category,subject,message,title_id,episode_id,status,created_at,updated_at) SELECT ?,?,?,?,?,?,?,'open',?,? WHERE EXISTS (SELECT 1 FROM settings WHERE key=? AND json_extract(value,'$.request')=?) ON CONFLICT(id) DO NOTHING").bind(id,user.userId,category,subject,message,titleId,episodeId,time,time,key,id)
 ]);
 if(!results[1].meta.changes)throw new HttpError('You can open up to five requests each day. Add a reply to an existing request instead.',429);
 return formSuccess(request,`/support/${id}?notice=sent`);
}catch(error){return formError(request,error)}}
