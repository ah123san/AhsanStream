import { adminRequest,responseError } from '@/lib/server/authorization';
import { recoveryKitBase64,recoveryKitSha256,recoveryKitBytes } from '@/lib/server/recovery-kit.generated';

export async function GET(request:Request){return download(request,false)}
export async function HEAD(request:Request){return download(request,true)}
async function download(request:Request,head:boolean){try{
 await adminRequest(request,'owner');
 const headers={'Content-Type':'application/zip','Content-Disposition':'attachment; filename="ahsan-stream-recovery-kit-v1.zip"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Recovery-Kit-SHA256':recoveryKitSha256,'X-Recovery-Kit-Bytes':String(recoveryKitBytes)};
 if(head)return new Response(null,{headers});
 const encoded=atob(recoveryKitBase64),bytes=new Uint8Array(encoded.length);
 for(let index=0;index<encoded.length;index++)bytes[index]=encoded.charCodeAt(index);
 return new Response(bytes,{headers});
}catch(error){return responseError(error)}}
