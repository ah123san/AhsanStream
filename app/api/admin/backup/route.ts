import { adminRequest,HttpError,responseError } from '@/lib/server/authorization';
import { audit } from '@/lib/server/audit';
import { exportBackup } from '@/lib/server/backup-export';
export async function GET(request:Request){try{
 const owner=await adminRequest(request,'owner'),url=new URL(request.url),full=url.searchParams.get('scope')==='full';
 if(full&&url.searchParams.get('confirm')!=='yes')throw new HttpError('Confirm that this export contains private account data.');
 const {content,payload}=await exportBackup(full),exportedAt=payload.exportedAt;
 await audit(owner,'backup.export','',{scope:payload.scope});
 return new Response(content,{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="ahsan-stream-${payload.scope}-${exportedAt.slice(0,10)}.json"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return responseError(error)}}
