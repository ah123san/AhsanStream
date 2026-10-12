import type { Preferences } from '../../lib/preferences';
export type { Preferences };
export const backend = 'https://ahsan-stream.ahsan-123.chatgpt.site';
export type Account = { userId:string; email:string; name:string; avatarColor:string; avatarStyle:string; preferences:Preferences };
export type Card = { id:string; title:string; type:'movie'|'series'; year:number; duration:string; genres:string[]; image:string; sample:boolean; language:string };
export type Page<T> = { items:T[]; total:number; page:number; pages:number; genres?:string[] };
export type Episode = { id:string; number:number; season:number; title:string; duration:string };
export type Detail = Card & { description:string; creator:string; ageRating?:string; series:null|{ items:Episode[]; seasons:number[]; season:number; page:number; pages:number; total:number; seriesTotal:number } };
export type HistoryTitle = Pick<Card,'id'|'title'|'image'> & { episodes?:Pick<Episode,'id'|'season'|'number'|'title'>[] };
export type History = { title_id:string; episode_id:string; position:number; duration:number; updated_at:number; title:HistoryTitle|null };
export type Playback = { titleId:string; episodeId:string; title:string; video:string; subtitle:string|null; subtitleLanguage:string; position:number; duration:number; nextEpisodeId:string|null; preferences:Preferences };
export type Progress = Pick<Playback,'titleId'|'episodeId'> & { position:number; duration:number };
export function titleRoute(kind:'title'|'playback', id:string, query:Record<string,string>={}) {
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(id) || id.includes('..')) throw new Error('Invalid title.');
    const params = new URLSearchParams(query); return `${kind}/${id}${params.size?'?'+params:''}`;
}
