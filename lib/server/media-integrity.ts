import { HttpError } from './authorization';
import { CHUNK_SIZE, MAX_VIDEO_SIZE } from './upload';

export type MediaIntegrity={version:1;algorithm:'sha256-chunks';chunkSize:number;size:number;chunks:string[]};
const digestPattern=/^[0-9a-f]{64}$/;

// Persist only server-computed byte hashes, never R2 etags or upload credentials.
// Older resumable uploads without every hash remain explicitly unverified.
export function completedMediaIntegrity(parts:unknown,size:number):string{
 if(!Number.isSafeInteger(size)||size<=0||size>MAX_VIDEO_SIZE)throw new HttpError('This upload has invalid size metadata.',409);
 if(!parts||typeof parts!=='object'||Array.isArray(parts))throw new HttpError('This upload has invalid part metadata.',409);
 const entries=Object.entries(parts as Record<string,unknown>),expected=Math.ceil(size/CHUNK_SIZE);
 if(entries.length!==expected)throw new HttpError('Some file parts are missing. Resume the upload.');
 const hashes:(string|null)[]=Array(expected).fill(null);
 for(const [key,value] of entries){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new HttpError('This upload has invalid part metadata.',409);
  const part=value as {partNumber?:unknown;sha256?:unknown},number=part.partNumber;
  if(!Number.isInteger(number)||Number(number)<1||Number(number)>expected||key!==String(number))throw new HttpError('This upload has invalid part metadata.',409);
  if(part.sha256===undefined||part.sha256===null)continue;
  if(typeof part.sha256!=='string'||!digestPattern.test(part.sha256))throw new HttpError('This upload has invalid saved byte hashes. Resume the upload.',409);
  hashes[Number(number)-1]=part.sha256;
 }
 if(hashes.some(hash=>hash===null))return '{}';
 return JSON.stringify({version:1,algorithm:'sha256-chunks',chunkSize:CHUNK_SIZE,size,chunks:hashes as string[]} satisfies MediaIntegrity);
}

export function parseMediaIntegrity(value:string|undefined,size:number):MediaIntegrity|null{
 if(value===undefined||value==='{}')return null;
 try{
  if(value.length>10000)throw new Error();
  const item=JSON.parse(value) as MediaIntegrity;
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).sort().join(',')!=='algorithm,chunkSize,chunks,size,version'||item.version!==1||item.algorithm!=='sha256-chunks'||item.chunkSize!==CHUNK_SIZE||!Number.isSafeInteger(size)||size<=0||size>MAX_VIDEO_SIZE||item.size!==size||!Array.isArray(item.chunks)||item.chunks.length!==Math.ceil(size/CHUNK_SIZE)||!item.chunks.every(hash=>typeof hash==='string'&&digestPattern.test(hash)))throw new Error();
  return item;
 }catch{throw new HttpError('This file has invalid integrity metadata. Review a trusted source copy.',409);}
}

export function mediaIntegrityLabel(value:string|undefined,size:number):string{
 try{return parseMediaIntegrity(value,size)?'Upload fingerprints recorded':'Original bytes unverified';}
 catch{return 'Integrity record needs review';}
}
