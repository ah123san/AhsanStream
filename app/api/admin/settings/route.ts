import { readForm } from '@/lib/server/request-body';
import { adminRequest } from '@/lib/server/authorization';
import { auditStatement } from '@/lib/server/audit';
import { database } from '@/lib/server/storage';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{const actor=await adminRequest(request,'owner');const form=await readForm(request);await database().batch([database().prepare("INSERT INTO settings (key,value) VALUES ('show_samples',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(form.get('show_samples')==='yes'?'1':'0'),auditStatement(actor,'website.samples','',{visible:form.get('show_samples')==='yes'})]);return formSuccess(request,'/admin?notice=settings');}catch(e){return formError(request,e)}}
