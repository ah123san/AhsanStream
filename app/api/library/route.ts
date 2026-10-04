import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now,rows } from '@/lib/server/storage';
import { getTitleSummary } from '@/lib/server/catalog';
import { formSuccess,formError } from '@/lib/server/forms';
export async function GET(request:Request){try{const user=await userRequest(request);const items=await rows<{title_id:string}>('SELECT title_id FROM library_items WHERE user_id=? ORDER BY created_at DESC',user.userId);return Response.json({items},{headers:{'Cache-Control':'no-store'}})}catch(e){return formError(request,e)}}
export async function POST(request:Request){try{
 const user=await userRequest(request),form=await readForm(request),id=textValue(form,'title_id',80),action=textValue(form,'action');
 if(!['add','remove'].includes(action))throw new HttpError('Choose add or remove.');
 if(action==='add'){if(!await getTitleSummary(id))throw new HttpError('Title not available.',404);await database().prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?) ON CONFLICT(user_id,title_id) DO NOTHING').bind(user.userId,id,now()).run();}
 else await database().prepare('DELETE FROM library_items WHERE user_id=? AND title_id=?').bind(user.userId,id).run();
 const returnTo=textValue(form,'return_to',80),library=/^\/library(?:\?page=([0-9]{1,5}))?$/.exec(returnTo),page=Number(library?.[1]||1);
 const returnPath=library&&page>=1&&page<=10000?(page>1?`/library?page=${page}`:'/library'):`/title/${encodeURIComponent(id)}`;
 return formSuccess(request,returnPath);
}catch(e){return formError(request,e)}}
