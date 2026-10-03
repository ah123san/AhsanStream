import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { getTitleRow } from '@/lib/server/catalog';
import { row } from '@/lib/server/storage';
import { episodeAdminPage } from '@/lib/server/episode-admin';
import { readEpisodeAdmin,episodeAdminUrl } from '@/lib/episode-admin';
import { reviewSources,episodeSource,mediaMessage,mediaReady,type MediaReview,type MediaSource } from '@/lib/server/publication';
import { EpisodeAdminTools,EpisodeAdminPager } from '@/components/admin/episode-tools';
import type { Query } from '@/lib/browse';

function SourceResult({item,optional=false}:{item:MediaReview;optional?:boolean}) {
 return <div className="publication-source"><span className="status-badge">{item.source.kind}{optional?' · optional':''}</span><p className={mediaReady(item.state)?'muted':'recovery-warning'}>{mediaMessage(item.state,item.source.kind)}</p>{item.file&&<small>{item.file.name} · {(item.file.size/1048576).toFixed(1)} MB</small>}{item.source.url&&item.state==='hosted'&&<small className="publication-url">{item.source.url}</small>}</div>;
}
export default async function PublicationReview({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}) {
 const id=(await params).id;await adminPage(`/admin/${id}/review`);
 const title=await getTitleRow(id);if(!title)notFound();
 const query=await searchParams;
 const [data,summary]=await Promise.all([
  title.type==='series'?episodeAdminPage(id,readEpisodeAdmin(query)):null,
  title.type==='series'?row<{n:number}>(`SELECT COUNT(*) AS n FROM episodes e LEFT JOIN assets a ON a.id=COALESCE(e.video_asset,CASE WHEN e.video_url LIKE '/assets/%' THEN substr(e.video_url,9) END) WHERE e.title_id=? AND ((e.video_asset IS NULL AND COALESCE(e.video_url,'')='') OR ((e.video_asset IS NOT NULL OR e.video_url LIKE '/assets/%') AND (a.id IS NULL OR a.status!='ready' OR a.kind!='video' OR a.content_type!='video/mp4' OR a.size<=0)))`,id):null
 ]);
 const main:MediaSource[]=[];
 if(title.type==='movie')main.push({label:'Movie video',kind:'video',asset:title.video_asset,url:title.video_url});
 if(title.poster_asset||title.poster_url)main.push({label:'Poster',kind:'poster',asset:title.poster_asset,url:title.poster_url});
 if(title.type==='movie'&&title.subtitle_asset)main.push({label:'Movie subtitles',kind:'subtitle',asset:title.subtitle_asset,url:null});
 const sources=[...main,...(data?.episodes.flatMap(episode=>[episodeSource(episode),...(episode.subtitle_asset?[{label:`Subtitles ${episode.id}`,kind:'subtitle' as const,asset:episode.subtitle_asset,url:null}]:[])])||[])];
 const review=await reviewSources(sources),items=new Map(review.items.map(item=>[item.source.label,item]));
 const videos=review.items.filter(item=>item.source.kind==='video'),blockers=videos.filter(item=>!mediaReady(item.state)).length;
 return <><div className="admin-heading"><div><a className="back-link" href={`/admin/${id}`}>Back to title editor</a><span className="section-kicker">REVIEW BEFORE PUBLISHING</span><h1>{title.title}</h1><p>{title.type} · {title.status}</p></div><a className="button primary" href={`/admin/${id}`}>Edit title &amp; visibility</a></div>
 <section className="admin-panel publication-summary"><h2>Publication review</h2><p>Publishing checks every movie or episode video. Uploaded videos must be complete, have the correct file type, and be present in storage with their recorded size. Hosted links still need a playback test.</p>
 {data&&<p><strong>{data.total} episodes</strong> · {summary?.n||0} have missing or incomplete video records across all seasons.</p>}
 {data&&!data.total&&<p className="recovery-warning">Add at least one episode before publishing this series.</p>}
 <p className={blockers?'recovery-warning':'muted'}>{blockers?`${blockers} videos on this page need attention.`:videos.length?'No video file issues found on this page.':'No episode videos in this selection.'}{data&&data.matched>25?' Review the remaining pages too.':''}</p>
 <p className="admin-hint">File results are checked when this page opens; they can change later. These checks do not decode videos, verify external URLs or establish viewing permissions. Poster and subtitle issues are optional and do not block publication.</p>
 {!title.poster_asset&&!title.poster_url&&<p className="muted">Add a poster to make this title easier to find in the collection.</p>}
 {!title.rights_notes.trim()&&<p className="muted">Source / permissions notes have not been recorded.</p>}
 <div className="form-actions"><a className="button secondary" href={`/admin/${id}/review`}>Check again</a><a className="text-button" href="/admin/checks?mode=files">Check media library</a></div></section>
 {!!main.length&&<section className="admin-panel"><h2>Title media</h2><div className="readiness-list">{main.map(source=><article key={source.label}><div><h3>{source.label}</h3>{source.kind==='video'&&(source.asset||source.url)&&<a className="text-button" href={`/watch/${id}`}>Preview movie</a>}</div><SourceResult item={items.get(source.label)!} optional={source.kind!=='video'}/></article>)}</div></section>}
 {data&&<section className="admin-panel" id="episode-list"><h2>Episodes · {data.total}</h2><EpisodeAdminTools id={id} data={data} review/><div className="readiness-list publication-episodes">{data.episodes.map(episode=><article key={episode.id}><div><span className="episode-label">S{episode.season} · E{episode.number}</span><h3>{episode.title}</h3><p className="muted">{episode.duration}</p><div className="form-actions"><a className="text-button" href={`${episodeAdminUrl(id,{season:data.season,page:data.page},episode.id)}#episode-form`}>Edit episode</a>{(episode.video_asset||episode.video_url)&&<a className="text-button" href={`/watch/${id}?episode=${episode.id}`}>Preview episode</a>}</div></div><div><SourceResult item={items.get(episodeSource(episode).label)!}/>{episode.subtitle_asset&&<SourceResult item={items.get(`Subtitles ${episode.id}`)!} optional/>}</div></article>)}</div>{!data.matched&&<p>No episodes in this selection.</p>}<EpisodeAdminPager id={id} data={data} review/></section>}</>;
}
