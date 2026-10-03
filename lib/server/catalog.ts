import { cache } from 'react';
import { films as samples, Film, Episode } from '@/lib/catalog';
import { database, rows, row } from './storage';
export type TitleRow={id:string;title:string;type:'movie'|'series';year:number;duration:string;description:string;genres:string;language:string;status:string;poster_asset:string|null;poster_url:string|null;video_asset:string|null;video_url:string|null;subtitle_asset:string|null;subtitle_language:string;creator:string;age_rating:string;rights_notes:string;created_at:number;updated_at:number};
export type EpisodeRow={id:string;title_id:string;season:number;number:number;title:string;duration:string;description:string;video_asset:string|null;video_url:string|null;subtitle_asset:string|null;subtitle_language:string};
export function media(asset:string|null,url:string|null){return asset?`/assets/${asset}`:url||undefined;}
export const loadCatalog=cache(async(includeDrafts=false):Promise<Film[]>=>{
 // Read the catalog in one round trip and one consistent database snapshot.
 const db=database(),results=await db.batch([
  db.prepare(includeDrafts?'SELECT * FROM titles ORDER BY updated_at DESC':"SELECT * FROM titles WHERE status='published' ORDER BY updated_at DESC"),
  db.prepare(includeDrafts?'SELECT * FROM episodes ORDER BY season,number':"SELECT e.* FROM episodes e JOIN titles t ON t.id=e.title_id WHERE t.status='published' ORDER BY e.season,e.number"),
  db.prepare("SELECT value FROM settings WHERE key='show_samples'")
 ]);
 const titles=results[0].results as TitleRow[],allEpisodes=results[1].results as EpisodeRow[];
 const episodeGroups=new Map<string,EpisodeRow[]>();for(const episode of allEpisodes){const group=episodeGroups.get(episode.title_id)||[];group.push(episode);episodeGroups.set(episode.title_id,group);}const result=titles.map(t=>toFilm(t,episodeGroups.get(t.id)||[]));
 const setting=(results[2].results as {value:string}[])[0];
 return setting?.value==='0'?result:[...result,...samples];
});
export function toFilm(t:TitleRow,ep:EpisodeRow[]):Film{
 const episodes=ep.map(toEpisode);
 return {id:t.id,title:t.title,year:t.year,duration:t.type==='series'?`${episodes.length} episodes`:t.duration,type:t.type,genres:JSON.parse(t.genres),image:media(t.poster_asset,t.poster_url)||'/images/empty-poster.svg',description:t.description,creator:t.creator||'Uploaded by Ahsan Stream',source:'',license:'',language:t.language,ageRating:t.age_rating,video:media(t.video_asset,t.video_url),subtitle:media(t.subtitle_asset,null),subtitleLanguage:t.subtitle_language,playbackLabel:t.type==='series'?'Series':'Movie',sample:false,episodes:t.type==='series'?episodes:undefined,status:t.status};
}
export function toEpisode(e:EpisodeRow):Episode {return {id:e.id,season:e.season,number:e.number,title:e.title,duration:e.duration,description:e.description,video:media(e.video_asset,e.video_url),subtitle:media(e.subtitle_asset,null),subtitleLanguage:e.subtitle_language};}
export type CardRow = TitleRow & { episode_count: number };
export function toCardFilm(record: CardRow): Film {
 const film = toFilm(record, []);
 return { ...film, duration: record.type === 'series' ? `${record.episode_count} episodes` : record.duration, episodes: undefined };
}
export const getTitle=cache(async(id:string,includeDrafts=false)=>{const record=await row<TitleRow>(includeDrafts?'SELECT * FROM titles WHERE id=?':"SELECT * FROM titles WHERE id=? AND status='published'",id);if(record)return toFilm(record,record.type==='series'?await getEpisodeRows(id):[]);const setting=await row<{value:string}>("SELECT value FROM settings WHERE key='show_samples'");return setting?.value==='0'?undefined:samples.find(film=>film.id===id);});
// Viewer metadata and membership checks do not need every episode's media/description.
export const getTitleSummary=cache(async(id:string,includeDrafts=false):Promise<Film|undefined>=>{
 const record=await row<CardRow>(`SELECT t.*,(SELECT COUNT(*) FROM episodes e WHERE e.title_id=t.id AND t.type='series') AS episode_count FROM titles t WHERE t.id=?${includeDrafts?'':" AND t.status='published'"}`,id);
 if(record)return toCardFilm(record);
 const setting=await row<{value:string}>("SELECT value FROM settings WHERE key='show_samples'");return setting?.value==='0'?undefined:samples.find(film=>film.id===id);
});
export async function titleEpisode(film:Film,id:string):Promise<Episode|undefined> {
 if(film.type!=='series'||!id)return undefined;
 if(film.sample)return film.episodes?.find(episode=>episode.id===id);
 const record=await row<EpisodeRow>('SELECT * FROM episodes WHERE title_id=? AND id=?',film.id,id);
 return record?toEpisode(record):undefined;
}
export const getTitleRow=(id:string)=>row<TitleRow>('SELECT * FROM titles WHERE id=?',id);
export const getEpisodeRows=(id:string)=>rows<EpisodeRow>('SELECT * FROM episodes WHERE title_id=? ORDER BY season,number',id);
