import type { Film,Episode } from '@/lib/catalog';
import type { Query } from '@/lib/browse';
import { episodeView,viewerEpisodePageSize,type EpisodeView } from '@/lib/episode-view';
import { database } from './storage';
import { toEpisode,type EpisodeRow } from './catalog';

export type SeriesWindow={view:EpisodeView;total:number;current?:Episode;previous?:Episode;next?:Episode};
type SeasonCount={season:number;n:number};
type SelectedEpisode=EpisodeRow&{season_index:number};

// A sample season is a small packaged list. Uploaded seasons select at most
// one current episode, 20 list rows and their two adjacent playback records.
export async function seriesWindow(film:Film,query:Query,episodeId?:string,playback=false):Promise<SeriesWindow|null> {
 if(film.type!=='series')return null;
 if(film.sample) {
  const episodes=film.episodes||[],current=playback?(episodeId?episodes.find(item=>item.id===episodeId):episodes[0]):undefined;
  if(episodeId&&!current)return null;
  const index=current?episodes.findIndex(item=>item.id===current.id):-1;
  return {view:episodeView(episodes,query,current),total:episodes.length,current,previous:index>0?episodes[index-1]:undefined,next:index>=0?episodes[index+1]:undefined};
 }
 const db=database(),initialQueries=[db.prepare('SELECT season,COUNT(*) AS n FROM episodes WHERE title_id=? GROUP BY season ORDER BY season').bind(film.id)];
 if(playback)initialQueries.push(db.prepare(`SELECT e.*,(SELECT COUNT(*) FROM episodes p WHERE p.title_id=e.title_id AND p.season=e.season AND p.number<e.number) AS season_index FROM episodes e WHERE e.title_id=?${episodeId?' AND e.id=?':''} ORDER BY e.season,e.number LIMIT 1`).bind(...(episodeId?[film.id,episodeId]:[film.id])));
 const initial=await db.batch(initialQueries);
 const counts=initial[0].results as SeasonCount[],selected=(initial[1]?.results as SelectedEpisode[]|undefined)?.[0];
 if(episodeId&&!selected)return null;
 const current=playback&&selected?toEpisode(selected):undefined,seasons=counts.map(item=>item.season),requestedSeason=typeof query.season==='string'?Number(query.season):NaN;
 const season=seasons.includes(requestedSeason)?requestedSeason:current?.season||seasons[0]||1,total=counts.reduce((sum,item)=>sum+item.n,0),matching=counts.find(item=>item.season===season)?.n||0,pages=Math.max(1,Math.ceil(matching/viewerEpisodePageSize));
 const defaultPage=current&&selected?.season===season?Math.floor(selected.season_index/viewerEpisodePageSize)+1:1,raw=typeof query.ep_page==='string'?Number(query.ep_page):NaN;
 const page=Math.min(Number.isFinite(raw)?Math.max(1,Math.min(10000,Math.floor(raw)||1)):defaultPage,pages);
 const statements=[db.prepare('SELECT * FROM episodes WHERE title_id=? AND season=? ORDER BY number LIMIT ? OFFSET ?').bind(film.id,season,viewerEpisodePageSize,(page-1)*viewerEpisodePageSize)];
 if(current) {
  statements.push(db.prepare('SELECT * FROM episodes WHERE title_id=? AND (season<? OR (season=? AND number<?)) ORDER BY season DESC,number DESC LIMIT 1').bind(film.id,selected!.season,selected!.season,selected!.number));
  statements.push(db.prepare('SELECT * FROM episodes WHERE title_id=? AND (season>? OR (season=? AND number>?)) ORDER BY season,number LIMIT 1').bind(film.id,selected!.season,selected!.season,selected!.number));
 }
 const result=await db.batch(statements),items=(result[0].results as EpisodeRow[]).map(toEpisode),previous=(result[1]?.results as EpisodeRow[]|undefined)?.[0],next=(result[2]?.results as EpisodeRow[]|undefined)?.[0];
 return {total,current,previous:previous?toEpisode(previous):undefined,next:next?toEpisode(next):undefined,view:{seasons,season,page,pages,total:matching,items,containsCurrent:items.some(item=>item.id===current?.id)}};
}
