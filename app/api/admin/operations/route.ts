import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database } from '@/lib/server/storage';
import { auditStatement } from '@/lib/server/audit';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{
 const actor=await adminRequest(request,'owner'),form=await readForm(request),notice=textValue(form,'site_notice',300),paused=form.get('playback_paused')==='yes';
 if(paused&&form.get('confirm_pause')!=='yes')throw new HttpError('Confirm that viewers should temporarily stop playing videos.');
 await database().batch([
  database().prepare("INSERT INTO settings (key,value) VALUES ('site_notice',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(notice),
  database().prepare("INSERT INTO settings (key,value) VALUES ('playback_paused',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(paused?'1':'0'),
  auditStatement(actor,'website.settings','',{playbackPaused:paused,notice})
 ]);return formSuccess(request,'/admin/operations?notice=saved');
}catch(error){return formError(request,error)}}
