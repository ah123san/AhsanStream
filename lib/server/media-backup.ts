import { database } from './storage';
import { HttpError } from './authorization';
import type { MediaFilters } from './media-library';
export type BackupFile={id:string;object_key:string;name:string;kind:string;content_type:string;size:number;created_at:number};
export async function mediaBackupPage(filters:MediaFilters){
 const db=database(),conditions=["status='ready'"],values:string[]=[];
 if(filters.q){conditions.push('instr(lower(name),lower(?))>0');values.push(filters.q);}
 if(filters.kind){conditions.push('kind=?');values.push(filters.kind);}
 const where=conditions.join(' AND '),stats=await db.prepare(`SELECT COUNT(*) AS files,COALESCE(SUM(size),0) AS bytes FROM assets WHERE ${where}`).bind(...values).first<{files:number;bytes:number}>(),total=stats?.files||0,page=Math.min(filters.page,Math.max(1,Math.ceil(total/25)));
 const result=await db.prepare(`SELECT id,object_key,name,kind,content_type,size,created_at FROM assets WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET ?`).bind(...values,(page-1)*25).all<BackupFile>();
 return {files:result.results,total,bytes:stats?.bytes||0,page};
}
export async function mediaBackupManifest(){
 const result=await database().prepare("SELECT id,object_key,name,kind,content_type,size,created_at FROM assets WHERE status='ready' ORDER BY created_at DESC,id DESC LIMIT 10001").all<BackupFile>();
 if(result.results.length>10000)throw new HttpError('This media list exceeds 10,000 files. Use a provider-level inventory; no files have been omitted from a downloaded list.',413);
 const files=result.results.map(file=>({...file,download_path:`/assets/${encodeURIComponent(file.id)}?download=1`})),generatedAt=new Date().toISOString(),payload={format:'ahsan-stream-media-manifest',version:1,generatedAt,totalFiles:files.length,totalBytes:files.reduce((sum,file)=>sum+file.size,0),mediaIncluded:false,storageVerified:false,scope:'All ready uploaded media records; samples and incomplete uploads are excluded.',notes:['This list is not a copy of the video, poster or subtitle bytes. Download each file separately.','Keep source, database exports and media copies outside this website’s storage.','The download paths are relative to the source website and require Owner sign-in. Current storage availability and completed downloads are not established by this list.'],files};
 const content=JSON.stringify(payload,null,2);if(new TextEncoder().encode(content).length>25*1024*1024)throw new HttpError('This media list exceeds 25 MB. Use a provider-level inventory.',413);
 return {payload,content};
}
