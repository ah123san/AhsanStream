import { readJson } from '@/lib/server/request-body';
import { adminRequest, HttpError, responseError } from '@/lib/server/authorization';
import { database, bucket, row, rows, now } from '@/lib/server/storage';
import { CHUNK_SIZE, validateUpload, readLimited, checkSignature, AssetRow } from '@/lib/server/upload';
import { publicationAudit } from '@/lib/server/publication';
import { removeUnusedMedia } from '@/lib/server/media-removal';
import { completedMediaIntegrity } from '@/lib/server/media-integrity';
import { requireWriteAccess,writePermission } from '@/lib/server/write-access';
export async function GET(request:Request){try{
 const user=await adminRequest(request),id=new URL(request.url).searchParams.get('id');
 if(id){const asset=await row<AssetRow>('SELECT * FROM assets WHERE id=? AND owner_id=?',id,user.userId);if(!asset)throw new HttpError('Upload not found.',404);const parts=Object.values(JSON.parse(asset.parts) as Record<string,R2UploadedPart&{sha256?:string}>);return Response.json({id:asset.id,name:asset.name,kind:asset.kind,size:asset.size,contentType:asset.content_type,status:asset.status,completionStarted:asset.status==='uploading'&&asset.integrity!=='{}',chunkSize:CHUNK_SIZE,uploadedParts:parts.map(part=>({part:part.partNumber,sha256:part.sha256||null}))},{headers:{'Cache-Control':'no-store'}});}
 const files=await rows<AssetRow>('SELECT * FROM assets WHERE owner_id=? ORDER BY created_at DESC LIMIT 100',user.userId);return Response.json({files:files.map(({id,name,kind,size,status})=>({id,name,kind,size,status,url:`/assets/${id}`}))},{headers:{'Cache-Control':'no-store'}});
}catch(e){return responseError(e)}}
export async function POST(request:Request){try{
 const user=await adminRequest(request);const payload=await readJson(request) as Record<string,unknown>;const action=payload.action;
 await requireWriteAccess(user);const access=writePermission(user);
 if(action==='start'){
  const name=String(payload.name||'').slice(0,180),kind=String(payload.kind||''),size=Number(payload.size),type=validateUpload(name,kind,size,String(payload.contentType||''));
  const id=crypto.randomUUID(),key=`${kind}/${id}`;const multi=await bucket().createMultipartUpload(key,{httpMetadata:{contentType:type}});
  try{const saved=await database().prepare(`INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,upload_id,parts,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ${access.clause}`).bind(id,user.userId,key,name,kind,type,size,'uploading',multi.uploadId,'{}',now(),...access.values).run();if(saved.meta.changes!==1){await requireWriteAccess(user);throw new HttpError('Upload creation changed. Refresh and retry.',409);}}catch(e){await multi.abort();throw e;}
  return Response.json({id,chunkSize:CHUNK_SIZE},{status:201});
 }
 const id=String(payload.id||'');const asset=await row<AssetRow>('SELECT * FROM assets WHERE id=? AND owner_id=?',id,user.userId);if(!asset)throw new HttpError('Upload not found.',404);
 if(action==='complete'){
  if(asset.status==='ready')return Response.json({id,url:`/assets/${id}`});
  if(asset.status!=='uploading')throw new HttpError('This file is being removed. Refresh the media library.',409);
  const savedParts=JSON.parse(asset.parts) as Record<string,R2UploadedPart>,integrity=completedMediaIntegrity(savedParts,asset.size);
  const parts=Object.values(savedParts).sort((a,b)=>a.partNumber-b.partNumber).map(({partNumber,etag})=>({partNumber,etag})),expected=Math.ceil(asset.size/CHUNK_SIZE);
  if(parts.length!==expected||parts.some((p,i)=>p.partNumber!==i+1))throw new HttpError('Some video parts are missing. Resume the upload.');
  // Freeze the exact accepted part set before completing R2. Concurrent or
  // interrupted completions can share this snapshot; late part saves cannot
  // change the proof associated with the assembled file. It stays temporary
  // while status is uploading and is excluded from every backup.
  const staged=JSON.stringify({version:1,state:'completing',integrity:JSON.parse(integrity)});
  const claimed=await database().prepare(`UPDATE assets SET integrity=? WHERE id=? AND owner_id=? AND status='uploading' AND upload_id=? AND parts=? AND integrity='{}' AND ${access.clause}`).bind(staged,id,user.userId,asset.upload_id,asset.parts,...access.values).run();
  if(claimed.meta.changes!==1){
   await requireWriteAccess(user);
   const current=await row<AssetRow>('SELECT * FROM assets WHERE id=? AND owner_id=?',id,user.userId);
   if(current?.status==='ready'&&current.object_key===asset.object_key&&current.size===asset.size)return Response.json({id,url:`/assets/${id}`});
   if(current?.status!=='uploading'||current.upload_id!==asset.upload_id||current.parts!==asset.parts||current.integrity!==staged)throw new HttpError('This upload changed. Refresh and review its completion before continuing.',409);
  }
  asset.integrity=staged;
  let object=await bucket().head(asset.object_key);
  if(!object){try{object=await bucket().resumeMultipartUpload(asset.object_key,asset.upload_id!).complete(parts);}catch(error){if(!/\(10024\)\s*$/.test(String(error)))throw error;object=await bucket().head(asset.object_key);if(!object)throw error;}}
  if(object.size!==asset.size)throw new HttpError('Uploaded file size does not match. Please start again.');
  const event=publicationAudit(user,'media.upload',id,{name:asset.name,size:asset.size,kind:asset.kind},{review:{items:[],assets:[asset]},uploadState:asset});
  const results=await database().batch([event.statement,database().prepare(`UPDATE assets SET status='ready',upload_id=NULL,parts='{}',integrity=? WHERE id=? AND ${event.guard}`).bind(integrity,id,event.eventId)]);
  if(results[1].meta.changes!==1){await requireWriteAccess(user);const current=await row<AssetRow>('SELECT * FROM assets WHERE id=?',id);if(current?.status!=='ready'||current.object_key!==asset.object_key||current.size!==asset.size)throw new HttpError('This upload changed or is being removed. Refresh the media library.',409);}
  return Response.json({id,url:`/assets/${id}`});
 }
 if(action==='cancel'){if(asset.status!=='uploading'||!asset.upload_id)throw new HttpError('Use the media library to remove finished uploads.');await removeUnusedMedia(user,id,'uploading','media.cancel');return Response.json({cancelled:true});}
 throw new HttpError('Unsupported upload action.');
}catch(e){return responseError(e)}}
export async function PUT(request:Request){try{
 const user=await adminRequest(request),url=new URL(request.url),id=url.searchParams.get('id')||'',part=Number(url.searchParams.get('part'));
 const asset=await row<AssetRow>("SELECT * FROM assets WHERE id=? AND owner_id=? AND status='uploading'",id,user.userId);if(!asset)throw new HttpError('Upload expired or completed. Start a new upload.',404);
 if(asset.integrity!=='{}')throw new HttpError('Upload completion has started. Retry completion, or cancel this upload before starting again.',409);
 const total=Math.ceil(asset.size/CHUNK_SIZE);if(!Number.isInteger(part)||part<1||part>total)throw new HttpError('Invalid upload part.');
 const expected=part===total?asset.size-CHUNK_SIZE*(part-1):CHUNK_SIZE,body=await readLimited(request,expected);if(body.length!==expected)throw new HttpError('This part was incomplete. Retry.');
 if(part===1)checkSignature(asset.kind,asset.content_type,body);
 await requireWriteAccess(user);const access=writePermission(user);
 const result=await bucket().resumeMultipartUpload(asset.object_key,asset.upload_id!).uploadPart(part,body);
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body.buffer))).map(n=>n.toString(16).padStart(2,'0')).join('');
 const saved=await database().prepare(`UPDATE assets SET parts=json_set(parts,?,json(?)) WHERE id=? AND owner_id=? AND status='uploading' AND upload_id=? AND integrity='{}' AND ${access.clause}`).bind(`$."${part}"`,JSON.stringify({...result,sha256}),id,user.userId,asset.upload_id,...access.values).run();
 if(saved.meta.changes!==1){await requireWriteAccess(user);throw new HttpError('This upload changed or is being removed. Refresh the media library.',409);}
 return Response.json({part:result.partNumber,sha256});
}catch(e){return responseError(e)}}
