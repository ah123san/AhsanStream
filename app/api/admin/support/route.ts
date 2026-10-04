import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { formSuccess,formError } from '@/lib/server/forms';
import { supportRequestId,saveSupportResponse } from '@/lib/server/support-writes';
import { required } from '@/lib/server/validation';
export async function POST(request:Request){try{
 const user=await adminRequest(request,'support'),form=await readForm(request),id=required(form,'ticket_id',80),status=textValue(form,'status'),message=textValue(form,'message',2000);
 if(!['open','in_progress','resolved'].includes(status))throw new HttpError('Choose a valid request status.');
 if(message&&message.length<5)throw new HttpError('Please write a complete reply.');
 await saveSupportResponse(user,id,status,message,supportRequestId(form),form.get('ticket_version'));
 return formSuccess(request,'/admin/support/'+id+'?notice=saved');
}catch(error){return formError(request,error)}}
