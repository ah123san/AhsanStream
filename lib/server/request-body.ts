import { HttpError } from './authorization';

// Byte limits apply while consuming the stream, including chunked requests
// without Content-Length. Media part PUTs keep their separate 8 MiB reader.
export const FORM_BODY_LIMIT=128*1024;
export const JSON_BODY_LIMIT=16*1024;
export async function boundedBytes(request:Pick<Request,'headers'|'body'>,max:number){
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||!Number.isSafeInteger(Number(length))))throw new HttpError('The request size is invalid.');
 if(length!==null&&Number(length)>max)throw new HttpError('This request is too large. Reduce its size and try again.',413);
 if(!request.body)return new ArrayBuffer(0);
 const reader=request.body.getReader(),buffer=new Uint8Array(max);let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   if(size+value.byteLength>max){void reader.cancel().catch(()=>{});throw new HttpError('This request is too large. Reduce its size and try again.',413);}
   buffer.set(value,size);size+=value.byteLength;
  }
 }catch(error){
  if(error instanceof HttpError)throw error;
  throw new HttpError('The request could not be read. Check your connection and try again.');
 }finally{reader.releaseLock();}
 return buffer.buffer.slice(0,size);
}
function mediaType(request:Request){return (request.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();}
export async function readForm(request:Request,{max=FORM_BODY_LIMIT,allowFiles=false}:{max?:number;allowFiles?:boolean}={}){
 const type=mediaType(request);
 if(type!=='multipart/form-data'&&type!=='application/x-www-form-urlencoded')throw new HttpError('Submit this action through the website form.',415);
 const bytes=await boundedBytes(request,max);let form:FormData;
 try{form=await new Response(bytes,{headers:{'Content-Type':request.headers.get('content-type')!}}).formData();}
 catch{throw new HttpError('This form could not be read. Keep a copy of your changes, then reload the form.');}
 let fields=0;
 for(const [,value] of form){
  if(++fields>128)throw new HttpError('This form has too many fields.',413);
  if(!allowFiles&&typeof value!=='string')throw new HttpError('This form accepts text fields. Upload media through the media library.');
 }
 return form;
}
export async function readJson(request:Request):Promise<Record<string,unknown>>{
 if(mediaType(request)!=='application/json')throw new HttpError('Send this action as JSON.',415);
 const bytes=await boundedBytes(request,JSON_BODY_LIMIT);let value:unknown;
 try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
 catch{throw new HttpError('Send a valid JSON object.');}
 if(value===null||typeof value!=='object'||Array.isArray(value))throw new HttpError('Send a JSON object for this action.');
 return value as Record<string,unknown>;
}
