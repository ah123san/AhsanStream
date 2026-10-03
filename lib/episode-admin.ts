import type { Query } from './browse';
export const adminEpisodePageSize = 25;
export type EpisodeAdminState = {season:number|null;page:number};
export function readEpisodeAdmin(query: Query): EpisodeAdminState {
 const rawSeason = typeof query.season === 'string' ? Number(query.season) : 0;
 const rawPage = typeof query.ep_page === 'string' ? Number(query.ep_page) : 1;
 return {season:Number.isInteger(rawSeason)&&rawSeason>=1&&rawSeason<=999?rawSeason:null,
  page:Number.isFinite(rawPage)?Math.max(1,Math.min(10000,Math.floor(rawPage)||1)):1};
}
export function episodeAdminUrl(id:string,state:EpisodeAdminState,episode?:string) {
 const query = new URLSearchParams();
 if(state.season!==null)query.set('season',String(state.season));
 if(state.page>1)query.set('ep_page',String(state.page));
 if(episode)query.set('episode',episode);
 return `/admin/${encodeURIComponent(id)}${query.size?'?'+query:''}`;
}
export function episodeAdminReturnPath(raw:unknown,id:string) {
 const fallback = episodeAdminUrl(id,{season:null,page:1});
 if(typeof raw!=='string'||!raw.startsWith('/')||raw.startsWith('//'))return fallback;
 try {
  const url=new URL(raw,'https://return.invalid');
  if(url.origin!=='https://return.invalid'||url.pathname!==fallback||url.hash)return fallback;
  for(const key of url.searchParams.keys())if(!['season','ep_page'].includes(key)||url.searchParams.getAll(key).length!==1)return fallback;
  const season=url.searchParams.get('season'),page=url.searchParams.get('ep_page');
  if(season!==null&&(!/^\d+$/.test(season)||Number(season)<1||Number(season)>999))return fallback;
  if(page!==null&&(!/^\d+$/.test(page)||Number(page)<1||Number(page)>10000))return fallback;
  return episodeAdminUrl(id,readEpisodeAdmin(Object.fromEntries(url.searchParams)));
 }catch{return fallback;}
}
