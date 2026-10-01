import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { formSuccess,formError } from '@/lib/server/forms';
import { BACKUP_LIMIT,parseRecoveryBackup,stageRecovery,applyRecovery } from '@/lib/server/recovery';
import { database } from '@/lib/server/storage';
export async function POST(request:Request){try{
 const user=await adminRequest(request,'owner');if(Number(request.headers.get('content-length')||0)>BACKUP_LIMIT+1048576)throw new HttpError('Choose a backup smaller than 5 MB.',413);
 const type=request.headers.get('content-type')||'';if(!type.startsWith('multipart/form-data')&&!type.startsWith('application/x-www-form-urlencoded'))throw new HttpError('Submit a backup through the recovery form.');
 const form=await request.formData(),action=textValue(form,'action',20);
 if(action==='preview'){
  const file=form.get('backup');if(!(file instanceof File)||!file.size||!file.name.toLowerCase().endsWith('.json'))throw new HttpError('Choose an Ahsan Stream .json backup.');if(file.size>BACKUP_LIMIT)throw new HttpError('Choose a backup smaller than 5 MB.',413);
  const staged=await stageRecovery(user,file.name,parseRecoveryBackup(await file.text()));return formSuccess(request,`/admin/recovery/${staged.id}`,{preview:{titles:staged.plan.titles.length,episodes:staged.plan.episodes.length,kept:staged.plan.kept,existingSeries:staged.plan.existingSeries.length,keptEpisodes:staged.plan.keptEpisodes,skippedEpisodes:staged.plan.skippedEpisodes,warnings:staged.plan.warnings}});
 }
 const key=textValue(form,'id',80);if(!/^[0-9a-f-]{36}$/.test(key))throw new HttpError('Choose your backup again.');
 if(action==='discard'){await database().prepare('DELETE FROM catalog_recoveries WHERE id=? AND owner_id=? AND applied_at=0').bind(key,user.userId).run();return formSuccess(request,'/admin/recovery');}
 if(action!=='apply')throw new HttpError('Choose a valid recovery action.');if(form.get('confirm')!=='yes')throw new HttpError('Confirm the preview before recovering its missing records.');
 const result=await applyRecovery(user,key);return formSuccess(request,`/admin/recovery/${key}?notice=recovered`,{recovered:result});
}catch(error){return formError(request,error)}}
