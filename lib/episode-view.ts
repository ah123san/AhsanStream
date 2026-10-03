import type { Episode } from './catalog';
import type { Query } from './browse';
export const viewerEpisodePageSize=20;
export type EpisodeView={seasons:number[];season:number;page:number;pages:number;total:number;items:Episode[];containsCurrent:boolean};
export function episodeView(episodes:Episode[],query:Query,current?:Episode):EpisodeView {
 const seasons=[...new Set(episodes.map(episode=>episode.season||1))].sort((a,b)=>a-b),requested=typeof query.season==='string'?Number(query.season):NaN;
 const season=seasons.includes(requested)?requested:current?.season||seasons[0]||1;
 const matching=episodes.filter(episode=>(episode.season||1)===season),pages=Math.max(1,Math.ceil(matching.length/viewerEpisodePageSize));
 const currentIndex=matching.findIndex(episode=>episode.id===current?.id),defaultPage=currentIndex>=0?Math.floor(currentIndex/viewerEpisodePageSize)+1:1;
 const rawPage=typeof query.ep_page==='string'?Number(query.ep_page):NaN;
 const requestedPage=Number.isFinite(rawPage)?Math.max(1,Math.min(10000,Math.floor(rawPage)||1)):defaultPage;
 const page=Math.min(requestedPage,pages),items=matching.slice((page-1)*viewerEpisodePageSize,page*viewerEpisodePageSize);
 return {seasons,season,page,pages,total:matching.length,items,containsCurrent:items.some(episode=>episode.id===current?.id)};
}
export function episodeViewUrl(path:string,view:Pick<EpisodeView,'season'|'page'>,current?:Episode) {
 const query=new URLSearchParams();if(current)query.set('episode',current.id);query.set('season',String(view.season));if(view.page>1)query.set('ep_page',String(view.page));
 return `${path}?${query}#${current?'watch-episodes':'episodes'}`;
}
