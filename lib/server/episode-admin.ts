import { row,rows } from './storage';
import type { EpisodeRow } from './catalog';
import { adminEpisodePageSize,type EpisodeAdminState } from '@/lib/episode-admin';
export async function episodeAdminPage(id:string,state:EpisodeAdminState) {
 const seasons=await rows<{season:number;n:number}>('SELECT season,COUNT(*) AS n FROM episodes WHERE title_id=? GROUP BY season ORDER BY season',id);
 const total=seasons.reduce((sum,season)=>sum+season.n,0),matched=state.season===null?total:seasons.find(season=>season.season===state.season)?.n||0;
 const page=Math.min(state.page,Math.max(1,Math.ceil(matched/adminEpisodePageSize)));
 const values:(string|number)[]=[id];if(state.season!==null)values.push(state.season);
 const [episodes,first,next]=await Promise.all([
  rows<EpisodeRow>(`SELECT * FROM episodes WHERE title_id=? ${state.season===null?'':'AND season=?'} ORDER BY season,number,id LIMIT ? OFFSET ?`,...values,adminEpisodePageSize,(page-1)*adminEpisodePageSize),
  row<EpisodeRow>("SELECT * FROM episodes WHERE title_id=? AND (video_asset IS NOT NULL OR COALESCE(video_url,'')!='') ORDER BY season,number,id LIMIT 1",id),
  row<{n:number}>('SELECT COALESCE(MAX(number),0)+1 AS n FROM episodes WHERE title_id=? AND season=?',id,state.season||1)
 ]);
 return {episodes,seasons,total,matched,page,season:state.season,first,nextNumber:Math.min(next?.n||1,9999)};
}
export const selectedAdminEpisode=(id:string,titleId:string)=>row<EpisodeRow>('SELECT * FROM episodes WHERE id=? AND title_id=?',id,titleId);
