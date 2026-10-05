import { HttpError } from './authorization';
export const CHUNK_SIZE=8*1024*1024;
export const MAX_VIDEO_SIZE=1024*1024*1024;
export async function readLimited(request:Request,max:number):Promise<Uint8Array>{
 const declared=Number(request.headers.get('content-length')||0);if(declared>max)throw new HttpError('File part is too large.',413);
 if(!request.body)throw new HttpError('Choose a file first.');const reader=request.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw new HttpError('File part is too large.',413);}chunks.push(value);}
 const result=new Uint8Array(size);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.length;}return result;
}
export type AssetRow={id:string;owner_id:string;object_key:string;name:string;kind:'video'|'poster'|'subtitle';content_type:string;size:number;status:string;upload_id:string|null;parts:string;integrity?:string;created_at:number};
export function validateUpload(name:string,kind:string,size:number,type:string){
 if(!Number.isSafeInteger(size)||size<=0)throw new HttpError('Choose a non-empty file.');
 if(kind==='video'){if(size>MAX_VIDEO_SIZE)throw new HttpError('This version accepts videos up to 1 GB. Use a hosted MP4 link for larger files.',413);if(!name.toLowerCase().endsWith('.mp4'))throw new HttpError('Upload an MP4 video.');return 'video/mp4';}
 if(kind==='poster'){if(size>8*1024*1024)throw new HttpError('Posters must be 8 MB or smaller.',413);if(!['image/jpeg','image/png','image/webp'].includes(type))throw new HttpError('Use a JPG, PNG or WebP poster.');return type;}
 if(kind==='subtitle'){if(size>1024*1024)throw new HttpError('Subtitles must be 1 MB or smaller.',413);if(!name.toLowerCase().endsWith('.vtt'))throw new HttpError('Use a WebVTT (.vtt) subtitle file.');return 'text/vtt';}
 throw new HttpError('Unsupported upload type.');
}
export function checkSignature(kind:string,type:string,bytes:Uint8Array){
 if(kind==='video'&&!new TextDecoder().decode(bytes.slice(0,32)).includes('ftyp'))throw new HttpError('This file does not appear to be an MP4 video.');
 if(kind==='subtitle'&&!new TextDecoder().decode(bytes.slice(0,64)).replace(/^\uFEFF/,'').startsWith('WEBVTT'))throw new HttpError('The subtitle file must begin with WEBVTT.');
 if(kind==='poster'){
  const ok=type==='image/jpeg'?bytes[0]===255&&bytes[1]===216:type==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78: new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
  if(!ok)throw new HttpError('The image contents do not match its file type.');
 }
}
