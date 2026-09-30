import { row,rows } from './storage';
export type ProgressRow={title_id:string;episode_id:string;position:number;duration:number;updated_at:number};
export async function isSaved(userId:string,titleId:string){return !!await row<{title_id:string}>('SELECT title_id FROM library_items WHERE user_id=? AND title_id=?',userId,titleId)}
export async function titleProgress(userId:string,titleId:string,episodeId=''){return await row<ProgressRow>('SELECT * FROM watch_progress WHERE user_id=? AND title_id=? AND episode_id=?',userId,titleId,episodeId)}
export const recentProgress=(userId:string)=>rows<ProgressRow>('SELECT * FROM watch_progress WHERE user_id=? ORDER BY updated_at DESC LIMIT 30',userId);
export function timeLabel(seconds:number){const n=Math.floor(seconds);return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;}
