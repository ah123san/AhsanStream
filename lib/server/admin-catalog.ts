import { rows,row } from './storage';
import type { TitleRow } from './catalog';
import type { Query } from '@/lib/browse';
export async function adminCatalog(query:Query){
 const q=typeof query.q==='string'?query.q.trim().slice(0,200):'',status=['draft','published'].includes(String(query.status))?String(query.status):'',type=['movie','series'].includes(String(query.type))?String(query.type):'',page=Math.max(1,Math.min(10000,Math.floor(Number(query.page)||1)));
 const clauses:string[]=[],values:(string|number)[]=[];
 if(q){clauses.push("title LIKE ? ESCAPE '\\'");values.push('%'+q.replace(/[\\%_]/g,'\\$&')+'%');}if(status){clauses.push('status=?');values.push(status);}if(type){clauses.push('type=?');values.push(type);}const where=clauses.length?'WHERE '+clauses.join(' AND '):'';
 const [titles,counts,matched]=await Promise.all([rows<TitleRow>(`SELECT * FROM titles ${where} ORDER BY updated_at DESC,id LIMIT 25 OFFSET ?`,...values,(page-1)*25),row<{total:number;published:number}>("SELECT COUNT(*) AS total,SUM(status='published') AS published FROM titles"),row<{n:number}>(`SELECT COUNT(*) AS n FROM titles ${where}`,...values)]);
 return {titles,counts:{total:counts?.total||0,published:counts?.published||0},total:matched?.n||0,q,status,type,page};
}
