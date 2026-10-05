import { readForm } from '@/lib/server/request-body';
import { adminRequest,HttpError } from '@/lib/server/authorization';
import { ownerAudit } from '@/lib/server/audit';
import { database } from '@/lib/server/storage';
import { formSuccess,formError } from '@/lib/server/forms';
import { requireWriteAccess } from '@/lib/server/write-access';
export async function POST(request:Request){try{
 const actor=await adminRequest(request,'owner'),form=await readForm(request);
 await requireWriteAccess(actor,'owner');
 for(const key of form.keys())if(key!=='show_samples'||form.getAll(key).length!==1)throw new HttpError('Refresh the catalog controls before saving.');
 const visible=form.get('show_samples')==='yes',event=ownerAudit(actor,'website.samples','',{visible});
 const result=await database().batch([event.statement,database().prepare(`INSERT INTO settings (key,value) SELECT 'show_samples',? WHERE ${event.guard} ON CONFLICT(key) DO UPDATE SET value=excluded.value`).bind(visible?'1':'0',event.eventId)]);
 if(result[1].meta.changes!==1){await requireWriteAccess(actor,'owner');throw new HttpError('The catalog controls changed. Refresh before saving again.',409);}
 return formSuccess(request,'/admin?notice=settings');
}catch(e){return formError(request,e)}}
