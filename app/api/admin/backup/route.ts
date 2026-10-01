import { adminRequest,HttpError,responseError } from '@/lib/server/authorization';
import { database } from '@/lib/server/storage';
import { audit } from '@/lib/server/audit';
export async function GET(request:Request){try{
 const owner=await adminRequest(request,'owner'),url=new URL(request.url),full=url.searchParams.get('scope')==='full';
 if(full&&url.searchParams.get('confirm')!=='yes')throw new HttpError('Confirm that this export contains private account data.');
 const tables=['titles','episodes','assets','settings',...(full?['members','profiles','library_items','watch_progress','support_tickets','support_messages','audit_events']:[])];
 const results=await database().batch(tables.map(table=>database().prepare(table==='assets'?"SELECT id,owner_id,object_key,name,kind,content_type,size,status,created_at FROM assets WHERE status='ready' LIMIT 10001":table==='settings'&&!full?"SELECT key,value FROM settings WHERE key IN ('show_samples','site_notice','playback_paused')":"SELECT * FROM "+table+' LIMIT 10001')));
 const data:Record<string,unknown[]>={};results.forEach((result,index)=>{if(result.results.length>10000)throw new HttpError('This database is too large for the browser export. Use a provider-level database backup.',413);data[tables[index]]=result.results;});
 const exportedAt=new Date().toISOString(),payload={format:'ahsan-stream-backup',version:1,exportedAt,scope:full?'full':'catalog',mediaIncluded:false,incompleteUploadsIncluded:false,notes:['This JSON includes database records and a media manifest, not video or image bytes.','Download each ready media file separately. A copy on different hosting needs new storage bindings and authentication mapping.'],tables:data};
 const content=JSON.stringify(payload,null,2);if(new TextEncoder().encode(content).length>25*1024*1024)throw new HttpError('This export is too large. Use a provider-level database backup.',413);
 await audit(owner,'backup.export','',{scope:payload.scope});
 return new Response(content,{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="ahsan-stream-${payload.scope}-${exportedAt.slice(0,10)}.json"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return responseError(error)}}
