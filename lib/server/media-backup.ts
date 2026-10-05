import { database } from './storage';
import { HttpError } from './authorization';
import type { MediaFilters } from './media-library';
import { parseMediaIntegrity } from './media-integrity';
export type BackupFile={id:string;object_key:string;name:string;kind:string;content_type:string;size:number;integrity:string;created_at:number};
export async function mediaBackupPage(filters:MediaFilters){
 const db=database(),conditions=["status='ready'"],values:string[]=[];
 if(filters.q){conditions.push('instr(lower(name),lower(?))>0');values.push(filters.q);}
 if(filters.kind){conditions.push('kind=?');values.push(filters.kind);}
 const where=conditions.join(' AND '),stats=await db.prepare(`SELECT COUNT(*) AS files,COALESCE(SUM(size),0) AS bytes FROM assets WHERE ${where}`).bind(...values).first<{files:number;bytes:number}>(),total=stats?.files||0,page=Math.min(filters.page,Math.max(1,Math.ceil(total/25)));
 const result=await db.prepare(`SELECT id,object_key,name,kind,content_type,size,integrity,created_at FROM assets WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET ?`).bind(...values,(page-1)*25).all<BackupFile>();
 return {files:result.results,total,bytes:stats?.bytes||0,page};
}
export async function mediaBackupManifest(){
 // Integrity records can approach 9 KiB per large upload. Decide the complete
 // row/byte budget in D1 before returning their payloads to the Worker.
 const fields='id,object_key,name,kind,content_type,size,integrity,created_at',maximum=25*1024*1024;
 const prefix=`WITH inventory AS (SELECT ${fields} FROM assets WHERE status='ready' LIMIT 10001),budget AS (SELECT COUNT(*) AS files,COALESCE(SUM(length(CAST(json_array(${fields}) AS BLOB))+6*length(CAST(id AS BLOB))+512),0)+8192 AS bytes FROM inventory) `;
 const db=database(),[counts,result]=await db.batch([
  db.prepare(prefix+'SELECT files,bytes FROM budget'),
  db.prepare(prefix+`SELECT ${fields} FROM assets WHERE status='ready' AND EXISTS (SELECT 1 FROM budget WHERE files<=10000 AND bytes<=?1) ORDER BY created_at DESC,id DESC LIMIT 10000`).bind(maximum)
 ]),budget=counts.results[0] as {files:number;bytes:number};
 if(budget.files>10000)throw new HttpError('This media list exceeds 10,000 files. Use a provider-level inventory; no files have been omitted from a downloaded list.',413);
 if(budget.bytes>maximum)throw new HttpError('This media list exceeds 25 MB. Use a provider-level inventory.',413);
 if(result.results.length!==budget.files)throw new Error('Media inventory snapshot was incomplete.');
 const files=(result.results as BackupFile[]).map(file=>({...file,download_path:`/assets/${encodeURIComponent(file.id)}?download=1`})),fingerprintedFiles=files.filter(file=>parseMediaIntegrity(file.integrity,file.size)!==null).length,generatedAt=new Date().toISOString(),payload={format:'ahsan-stream-media-manifest',version:2,generatedAt,totalFiles:files.length,totalBytes:files.reduce((sum,file)=>sum+file.size,0),fingerprintedFiles,unverifiedFiles:files.length-fingerprintedFiles,mediaIncluded:false,storageVerified:false,scope:'All ready uploaded media records; samples and incomplete uploads are excluded.',notes:['This list is not a copy of the video, poster or subtitle bytes. Download each file separately.','Keep source, database exports and media copies outside this website’s storage.','Saved fingerprints compare downloaded bytes with server-accepted upload parts; they are not a current storage or playback check. Older files with empty integrity records remain unverified.','The download paths are relative to the source website and require Owner sign-in. Current storage availability and completed downloads are not established by this list.'],files};
 const content=JSON.stringify(payload,null,2);if(new TextEncoder().encode(content).length>25*1024*1024)throw new HttpError('This media list exceeds 25 MB. Use a provider-level inventory.',413);
 return {payload,content};
}
