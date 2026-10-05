import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database } from '@/lib/server/storage';
import { ownerAudit } from '@/lib/server/audit';
import { formSuccess,formError } from '@/lib/server/forms';
import { requireWriteAccess } from '@/lib/server/write-access';
export async function POST(request:Request){try{
 const actor=await adminRequest(request,'owner'),form=await readForm(request),notice=textValue(form,'site_notice',300),paused=form.get('playback_paused')==='yes';
 await requireWriteAccess(actor,'owner');
 for(const key of form.keys())if(!['site_notice','playback_paused','confirm_pause'].includes(key)||form.getAll(key).length!==1)throw new HttpError('Refresh the website controls before saving.');
 if(paused&&form.get('confirm_pause')!=='yes')throw new HttpError('Confirm that viewers should temporarily stop playing videos.');
 const event=ownerAudit(actor,'website.settings','',{playbackPaused:paused,notice});
 const result=await database().batch([
  event.statement,
  database().prepare(`INSERT INTO settings (key,value) SELECT 'site_notice',? WHERE ${event.guard} ON CONFLICT(key) DO UPDATE SET value=excluded.value`).bind(notice,event.eventId),
  database().prepare(`INSERT INTO settings (key,value) SELECT 'playback_paused',? WHERE ${event.guard} ON CONFLICT(key) DO UPDATE SET value=excluded.value`).bind(paused?'1':'0',event.eventId)
 ]);
 if(result[1].meta.changes!==1||result[2].meta.changes!==1){await requireWriteAccess(actor,'owner');throw new HttpError('The website controls changed. Refresh before saving again.',409);}
 return formSuccess(request,'/admin/operations?notice=saved');
}catch(error){return formError(request,error)}}
