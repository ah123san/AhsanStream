import type { Query } from '@/lib/browse';
import type { AssetRow } from './upload';
import { row,rows } from './storage';
export type MediaFile=AssetRow&{in_use:number};
export type MediaFilters={q:string;kind:string;status:string;page:number};
export function mediaFilters(query:Query):MediaFilters{const first=(key:string)=>Array.isArray(query[key])?query[key][0]:query[key]||'';const q=String(first('q')).trim().slice(0,200),kind=['video','poster','subtitle'].includes(String(first('kind')))?String(first('kind')):'',status=['ready','uploading'].includes(String(first('status')))?String(first('status')):'',raw=Number(first('page'));return {q,kind,status,page:Number.isInteger(raw)&&raw>0?Math.min(raw,10000):1};}
export function mediaUrl(filters:MediaFilters,page=filters.page){return '/admin/media?'+new URLSearchParams({q:filters.q,kind:filters.kind,status:filters.status,page:String(page)}).toString();}
export async function mediaLibrary(filters:MediaFilters){
 const conditions=['1=1'],values:(string|number)[]=[];if(filters.q){conditions.push('instr(lower(a.name),lower(?))>0');values.push(filters.q);}if(filters.kind){conditions.push('a.kind=?');values.push(filters.kind);}if(filters.status){conditions.push('a.status=?');values.push(filters.status);}const where=conditions.join(' AND '),count=await row<{n:number}>(`SELECT COUNT(*) AS n FROM assets a WHERE ${where}`,...values),total=count?.n||0,page=Math.min(filters.page,Math.max(1,Math.ceil(total/25)));
 const files=await rows<MediaFile>(`SELECT a.*, (EXISTS(SELECT 1 FROM titles t WHERE a.id IN (t.poster_asset,t.video_asset,t.subtitle_asset)) OR EXISTS(SELECT 1 FROM episodes e WHERE a.id IN (e.video_asset,e.subtitle_asset))) AS in_use FROM assets a WHERE ${where} ORDER BY a.created_at DESC,a.rowid DESC LIMIT 25 OFFSET ?`,...values,(page-1)*25);
 return {files,total,page};
}
