import { episodeAdminUrl,adminEpisodePageSize,type EpisodeAdminState } from '@/lib/episode-admin';
import { Field } from './forms';
import { NativeSelect } from '@/components/ui/native-select';
type EpisodePage = EpisodeAdminState & {total:number;matched:number;seasons:{season:number;n:number}[]};
export function EpisodeAdminTools({id,data,review=false}:{id:string;data:EpisodePage;review?:boolean}) {
 const base=`/admin/${encodeURIComponent(id)}${review?'/review':''}`;
 return <form className="episode-toolbar" action={base}><Field label="Season"><NativeSelect name="season" defaultValue={data.season||''}><option value="">All seasons · {data.total} episodes</option>{data.seasons.map(season=><option key={season.season} value={season.season}>Season {season.season} · {season.n} episodes</option>)}{data.season!==null&&!data.seasons.some(season=>season.season===data.season)&&<option value={data.season}>Season {data.season} · 0 episodes</option>}</NativeSelect></Field><button className="button secondary" type="submit">Show episodes</button><a className="text-button" href={base}>All seasons</a></form>;
}
export function EpisodeAdminPager({id,data,review=false}:{id:string;data:EpisodePage;review?:boolean}) {
 const pages=Math.max(1,Math.ceil(data.matched/adminEpisodePageSize));
 const link=(page:number)=>episodeAdminUrl(id,{season:data.season,page}).replace(`/admin/${encodeURIComponent(id)}`,`/admin/${encodeURIComponent(id)}${review?'/review':''}`)+'#episode-list';
 return <nav className="pagination" aria-label="Episode pages">{data.page>1&&<a className="button secondary" href={link(data.page-1)}>Previous</a>}<span>{data.matched?`${(data.page-1)*adminEpisodePageSize+1}–${Math.min(data.page*adminEpisodePageSize,data.matched)} / ${data.matched} episodes`:'0 episodes'} · Page {data.page} / {pages}</span>{data.page<pages&&<a className="button secondary" href={link(data.page+1)}>Next</a>}</nav>;
}
