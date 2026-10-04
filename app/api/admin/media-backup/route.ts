import { adminRequest } from '@/lib/server/authorization';
import { formError } from '@/lib/server/forms';
import { mediaBackupManifest } from '@/lib/server/media-backup';
import { audit } from '@/lib/server/audit';
export async function GET(request:Request){try{
 const owner=await adminRequest(request,'owner'),{payload,content}=await mediaBackupManifest();
 await audit(owner,'media.manifest_export','',{files:payload.totalFiles,bytes:payload.totalBytes});
 return new Response(content,{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="ahsan-stream-media-list-${payload.generatedAt.slice(0,10)}.json"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return formError(request,error,'/admin/media-backup',{heading:'Could not download the file list',guidance:'Return to the complete backup list and review the message before trying again.'})}}
