import { database,row,rows } from './storage';
import { historyPageSize,type HistoryState } from '@/lib/history';
export type ProgressRow={title_id:string;episode_id:string;position:number;duration:number;updated_at:number};
export async function isSaved(userId:string,titleId:string){return !!await row<{title_id:string}>('SELECT title_id FROM library_items WHERE user_id=? AND title_id=?',userId,titleId)}
export async function titleProgress(userId:string,titleId:string,episodeId=''){return await row<ProgressRow>('SELECT * FROM watch_progress WHERE user_id=? AND title_id=? AND episode_id=?',userId,titleId,episodeId)}
export const recentProgress=(userId:string)=>rows<ProgressRow>('SELECT * FROM watch_progress WHERE user_id=? ORDER BY updated_at DESC LIMIT 30',userId);
export async function historyPage(userId:string,state:HistoryState){
 const db=database(),condition=state.filter==='ongoing'?' AND position<duration-10':state.filter==='finished'?' AND position>=duration-10':'',results=await db.batch([
 db.prepare(`SELECT COUNT(*) AS total,
  COALESCE(SUM(CASE WHEN position<duration-10 THEN 1 ELSE 0 END),0) AS ongoing,
  COALESCE(SUM(CASE WHEN position>=duration-10 THEN 1 ELSE 0 END),0) AS finished
  FROM watch_progress WHERE user_id=? AND position>0`).bind(userId),
 db.prepare(`SELECT title_id,episode_id,position,duration,updated_at FROM watch_progress
  WHERE user_id=? AND position>0${condition} ORDER BY updated_at DESC,title_id ASC,episode_id ASC LIMIT ${historyPageSize} OFFSET (SELECT (MIN(?,MAX(1,(COUNT(*)+${historyPageSize-1})/${historyPageSize}))-1)*${historyPageSize} FROM watch_progress WHERE user_id=? AND position>0${condition})`).bind(userId,state.page,userId)
 ]);
 const counts=results[0].results[0] as {total:number;ongoing:number;finished:number},total=counts[state.filter==='all'?'total':state.filter],pages=Math.max(1,Math.ceil(total/historyPageSize)),page=Math.min(state.page,pages),progress=results[1].results as ProgressRow[];
 return {progress,counts,total,pages,page};
}
export function timeLabel(seconds:number){const n=Math.floor(seconds);return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;}
