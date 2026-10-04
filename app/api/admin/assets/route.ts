import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { removeUnusedMedia } from '@/lib/server/media-removal';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{
 const user=await adminRequest(request),form=await readForm(request),id=textValue(form,'id',80);
 if(form.get('confirm')!=='yes')throw new HttpError('Confirm that you want to remove this file.');
 await removeUnusedMedia(user,id);
 return formSuccess(request,'/admin/media?notice=removed');
}catch(error){return formError(request,error)}}
