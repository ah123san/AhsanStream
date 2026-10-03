import type { Episode } from '@/lib/catalog';
import { episodeViewUrl,viewerEpisodePageSize,type EpisodeView } from '@/lib/episode-view';
export function EpisodeControls({view,path,current,ur=false}:{view:EpisodeView;path:string;current?:Episode;ur?:boolean}) {
 if(!view.seasons.length)return <p className="muted">{ur?'Abhi episodes available nahi hain.':'No episodes available yet.'}</p>;
 return <><form className="episode-toolbar viewer-episode-toolbar" action={path}><label><span>{ur?'Season chunein':'Choose season'}</span><select name="season" defaultValue={view.season}>{view.seasons.map(season=><option key={season} value={season}>Season {season}</option>)}</select></label>{current&&<input type="hidden" name="episode" value={current.id}/>}<input type="hidden" name="ep_page" value="1"/><button className="button secondary" type="submit">{ur?'Season dekhein':'Show season'}</button></form>
 <p className="episode-range muted">Season {view.season} · {view.total?`${(view.page-1)*viewerEpisodePageSize+1}–${Math.min(view.page*viewerEpisodePageSize,view.total)} / ${view.total}`:'0'} episodes</p>
 {current&&!view.containsCurrent&&<p className="episode-current-hint">{ur?'Abhi chal raha hai':'Now watching'}: S{current.season||1} · E{current.number}. <a className="text-button" href={`${path}?episode=${encodeURIComponent(current.id)}#watch-episodes`}>{ur?'Ye episode list mein dekhein':'Show current episode'}</a></p>}</>;
}
export function EpisodePager({view,path,current,ur=false}:{view:EpisodeView;path:string;current?:Episode;ur?:boolean}) {
 if(view.pages<=1)return null;
 const link=(page:number)=>episodeViewUrl(path,{season:view.season,page},current);
 return <nav className="pagination viewer-episode-pages" aria-label={ur?'Episodes ke pages':'Episode pages'}>{view.page>1&&<a className="button secondary" href={link(view.page-1)}>{ur?'Pichhla page':'Previous page'}</a>}<span>Page {view.page} / {view.pages}</span>{view.page<view.pages&&<a className="button secondary" href={link(view.page+1)}>{ur?'Agla page':'Next page'}</a>}</nav>;
}
