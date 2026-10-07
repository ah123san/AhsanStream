import { byteRange } from './ranges';
import { mediaPrecondition,rangeVersionMatches } from './media-http';
import { prepareMediaRequest,MediaPreparationError,discardMediaBody } from './media-preparation';
import type { AssetRow } from './upload';

const contentTypes:Record<AssetRow['kind'],readonly string[]>={video:['video/mp4'],poster:['image/jpeg','image/png','image/webp'],subtitle:['text/vtt']};

export function mediaDownloadName(asset:Pick<AssetRow,'id'|'name'|'content_type'>){
 const extensions:Record<string,string>={'video/mp4':'.mp4','image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','text/vtt':'.vtt'};
 const name=asset.name.replace(/[^a-zA-Z0-9_. -]/g,'_'),dot=name.lastIndexOf('.'),extension=dot>=0?name.slice(dot).slice(0,12):extensions[asset.content_type]||'',stem=dot>=0?name.slice(0,dot):name,fileId=asset.id.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,80);
 return `${fileId}-${stem.slice(0,180-fileId.length-1-extension.length)}${extension}`;
}

export type MediaFailure='unavailable'|'restricted'|'paused'|'signed-out'|'membership'|'storage-mismatch'|'file-changed'|'invalid-request'|'stale-version'|'storage-unavailable'|'storage-timeout'|'request-aborted';
export function mediaFailure(message:string,status:number,head:boolean,code:MediaFailure,retryAfter?:string){
 return new Response(head?null:message,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Stream-Media-Error':code,...(retryAfter?{'Retry-After':retryAfter}:{})}});
}

/** Visibility/entitlement is the caller's responsibility. Never buffer a movie.
 * Pin the body read to the checked storage object before exposing its bytes. */
export async function deliverMedia(request:Request,asset:AssetRow,storage:R2Bucket,{head,visible,download,paid}:{head:boolean;visible:boolean;download:boolean;paid:boolean}){
 try{
 if(!contentTypes[asset.kind]?.includes(asset.content_type)||!Number.isSafeInteger(asset.size)||asset.size<=0)return mediaFailure('This file needs a catalog review before it can be served.',503,head,'storage-mismatch');
 const preparation=prepareMediaRequest(request.signal);
 const meta=await preparation.read(()=>storage.head(asset.object_key));
 if(!meta)return mediaFailure('File not found',404,head,'unavailable');
 if(meta.size!==asset.size||!meta.etag||meta.httpEtag!==`"${meta.etag}"`||!Number.isFinite(meta.uploaded.getTime()))return mediaFailure('The stored file does not match its recorded metadata. Contact support.',503,head,'storage-mismatch');
 const modifiedSeconds=Math.floor(meta.uploaded.getTime()/1000);
 // Recheck every newly requested video/caption, including in free mode.
 // Published posters retain their short private cache; downloads/previews do not.
 const cache=asset.kind==='poster'&&visible&&!download&&!paid?'private, max-age=300':'private, no-store';
 const headers=new Headers({'Content-Type':asset.content_type,'Accept-Ranges':'bytes','ETag':meta.httpEtag,'Last-Modified':new Date(modifiedSeconds*1000).toUTCString(),'Cache-Control':cache,'X-Content-Type-Options':'nosniff'});
 if(download)headers.set('Content-Disposition',`attachment; filename="${mediaDownloadName(asset)}"`);
 const condition=mediaPrecondition(request.headers,meta.httpEtag,modifiedSeconds);
 if(condition!==null){
  if(condition===304)return new Response(null,{status:304,headers});
  return mediaFailure(condition===400?'The media request has an invalid or oversized validator.':'The file version no longer matches this request. Refresh its details before retrying.',condition,head,condition===400?'invalid-request':'stale-version');
 }
 const range=head||!rangeVersionMatches(request.headers.get('if-range'),meta.httpEtag)?null:byteRange(request.headers.get('range'),meta.size);
 if(range==='invalid'){
  headers.set('Cache-Control','private, no-store');headers.set('Content-Range',`bytes */${meta.size}`);
  return new Response(null,{status:416,headers});
 }
 headers.set('Content-Length',String(range?range.length:meta.size));
 if(range)headers.set('Content-Range',`bytes ${range.offset}-${range.offset+range.length-1}/${meta.size}`);
 if(head)return new Response(null,{status:200,headers});
 const object=await preparation.read(()=>storage.get(asset.object_key,{onlyIf:{etagMatches:meta.etag},...(range?{range}:{})}));
 if(!object)return mediaFailure('File not found',404,false,'unavailable');
 if(!('body' in object)||!object.body)return mediaFailure('The file changed while preparing this request. Retry playback.',503,false,'file-changed','1');
 const returnedRange=object.range;
 const rangeMatches=range?!!returnedRange&&'offset' in returnedRange&&returnedRange.offset===range.offset&&'length' in returnedRange&&returnedRange.length===range.length:!returnedRange||'offset' in returnedRange&&returnedRange.offset===0&&'length' in returnedRange&&returnedRange.length===meta.size;
 if(object.size!==meta.size||object.etag!==meta.etag||object.version!==meta.version||!rangeMatches){
  discardMediaBody(object);
  return mediaFailure('The file changed while preparing this request. Retry playback.',503,false,'file-changed','1');
 }
 return new Response(object.body,{status:range?206:200,headers});
 }catch(error){
  if(error instanceof MediaPreparationError)return error.code==='request-aborted'
   ?mediaFailure('This video request was cancelled. Retry when ready.',408,head,'request-aborted')
   :mediaFailure('Video storage is taking too long. Retry in a moment.',503,head,'storage-timeout','3');
  throw error;
 }
}
