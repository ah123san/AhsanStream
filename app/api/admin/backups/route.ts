import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { formSuccess,formError } from '@/lib/server/forms';
import { createSavedBackup,readSavedBackup,removeSavedBackup,backupId } from '@/lib/server/catalog-backups';
import { parseRecoveryBackup,stageRecovery } from '@/lib/server/recovery';
import { requireWriteAccess } from '@/lib/server/write-access';

export async function GET(request:Request){try{
 const user=await adminRequest(request,'owner'),id=backupId(new URL(request.url).searchParams.get('id')||''),{backup,content}=await readSavedBackup(user,id);
 return new Response(content,{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="${backup.filename}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return formError(request,error,'/admin/backups',{heading:'Could not download this saved copy',guidance:'Return to Saved backups. If this copy is unavailable or damaged, use another verified copy.'})}}
export async function POST(request:Request){try{
 const user=await adminRequest(request,'owner'),form=await readForm(request),action=textValue(form,'action',20),id=backupId(textValue(form,action==='create'?'request_id':'id',80));
 await requireWriteAccess(user,'owner');
 if(action==='create'){const backup=await createSavedBackup(user,id);return formSuccess(request,'/admin/backups?notice=saved',{backup:{id:backup.id,status:backup.status}});}
 if(action==='preview'){const {backup,content}=await readSavedBackup(user,id),staged=await stageRecovery(user,backup.filename,parseRecoveryBackup(content));return formSuccess(request,`/admin/recovery/${staged.id}`);}
 if(action==='remove'){if(form.get('confirm')!=='yes')throw new HttpError('Confirm before removing this stored backup.');await removeSavedBackup(user,id);return formSuccess(request,'/admin/backups?notice=removed');}
 throw new HttpError('Choose a valid backup action.');
}catch(error){return formError(request,error)}}
