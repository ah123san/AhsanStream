import { adminRequest,HttpError } from '@/lib/server/authorization';
import { formError } from '@/lib/server/forms';
import { ownerAudit } from '@/lib/server/audit';
import { exportBackup } from '@/lib/server/backup-export';
import { requireWriteAccess } from '@/lib/server/write-access';
export async function GET(request:Request){try{
 const owner=await adminRequest(request,'owner'),url=new URL(request.url),full=url.searchParams.get('scope')==='full';
 if(full&&url.searchParams.get('confirm')!=='yes')throw new HttpError('Confirm that this export contains private account data.');
 const {content,payload}=await exportBackup(full),exportedAt=payload.exportedAt;
 const event=ownerAudit(owner,'backup.export','',{scope:payload.scope}),result=await event.statement.run();
 if(result.meta.changes!==1){await requireWriteAccess(owner,'owner');throw new HttpError('Backup permissions changed. Refresh before exporting again.',409);}
 return new Response(content,{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="ahsan-stream-${payload.scope}-${exportedAt.slice(0,10)}.json"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return formError(request,error,'/admin',{heading:'Could not download this backup',guidance:'Return to Website & backups and review the message before trying again.'})}}
