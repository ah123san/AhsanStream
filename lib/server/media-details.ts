import { database } from './storage';

export type MediaReference = {record_kind:number;record_id:string;title_id:string;title:string;status:string;episode_title:string;season:number;number:number;poster:number;video:number;subtitle:number};
const references=`SELECT 0 AS record_kind,t.id AS record_id,t.id AS title_id,t.title,t.status,'' AS episode_title,0 AS season,0 AS number,
 (t.poster_asset=?1 OR t.poster_url='/assets/'||?1) AS poster,
 (t.video_asset=?1 OR t.video_url='/assets/'||?1) AS video,(t.subtitle_asset=?1) AS subtitle
 FROM titles t WHERE t.poster_asset=?1 OR t.video_asset=?1 OR t.subtitle_asset=?1 OR t.poster_url='/assets/'||?1 OR t.video_url='/assets/'||?1
 UNION ALL SELECT 1 AS record_kind,e.id AS record_id,t.id AS title_id,t.title,t.status,e.title AS episode_title,e.season,e.number,0 AS poster,
 (e.video_asset=?1 OR e.video_url='/assets/'||?1) AS video,(e.subtitle_asset=?1) AS subtitle
 FROM episodes e JOIN titles t ON t.id=e.title_id WHERE e.video_asset=?1 OR e.subtitle_asset=?1 OR e.video_url='/assets/'||?1`;
export async function mediaReferences(id:string,requestedPage:number) {
 const db=database(),result=await db.batch([
  db.prepare(`WITH refs AS (${references}) SELECT COUNT(*) AS n,SUM(record_kind=0) AS titles,SUM(record_kind=1) AS episodes FROM refs`).bind(id),
  db.prepare(`WITH refs AS (${references}) SELECT * FROM refs ORDER BY title COLLATE NOCASE,title_id,record_kind,season,number,record_id LIMIT 25 OFFSET min(?2,max(0,CAST(((SELECT COUNT(*) FROM refs)-1)/25 AS INTEGER)))*25`).bind(id,requestedPage-1)
 ]);
 const count=result[0].results[0] as {n:number;titles:number|null;episodes:number|null},pages=Math.max(1,Math.ceil(count.n/25));
 return {items:result[1].results as MediaReference[],total:count.n,titles:count.titles||0,episodes:count.episodes||0,page:Math.min(requestedPage,pages),pages};
}
