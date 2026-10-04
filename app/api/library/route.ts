import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now } from '@/lib/server/storage';
import { getTitleSummary } from '@/lib/server/catalog';
import { formSuccess,formError } from '@/lib/server/forms';
import { libraryReturnPath } from '@/lib/library';
import { savedListApiPage,savedListItems } from '@/lib/server/saved-list';
export async function GET(request:Request){try{
 const user=await userRequest(request),page=savedListApiPage(new URL(request.url).searchParams);
 return Response.json(await savedListItems(user.userId,page),{headers:{'Cache-Control':'private, no-store'}});
}catch(e){return formError(request,e,'/library',{heading:'Could not load your saved list',guidance:'Open My list to browse your titles, or contact Support if the list cannot be loaded.'})}}
export async function POST(request:Request){let returnPath:string|undefined;try{
 const user=await userRequest(request),form=await readForm(request),id=textValue(form,'title_id',80),action=textValue(form,'action');
 returnPath=(form.getAll('return_to').length<=1?libraryReturnPath(String(form.get('return_to')||'')):undefined)||`/title/${encodeURIComponent(id)}`;
 if(!['add','remove'].includes(action))throw new HttpError('Choose add or remove.');
 if(action==='add'){if(!await getTitleSummary(id))throw new HttpError('Title not available.',404);await database().prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?) ON CONFLICT(user_id,title_id) DO NOTHING').bind(user.userId,id,now()).run();}
 else await database().prepare('DELETE FROM library_items WHERE user_id=? AND title_id=?').bind(user.userId,id).run();
 return formSuccess(request,returnPath);
}catch(e){return formError(request,e,returnPath)}}
