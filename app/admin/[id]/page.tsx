import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { getTitleRow } from '@/lib/server/catalog';
import { episodeAdminPage,selectedAdminEpisode } from '@/lib/server/episode-admin';
import { readEpisodeAdmin,episodeAdminUrl } from '@/lib/episode-admin';
import { mediaFormChoices } from '@/lib/server/media-picker';
import { mediaPickerReturn,mediaPickFields } from '@/lib/media-picker';
import { TitleForm,EpisodeForm } from '@/components/admin/forms';
import { EpisodeAdminTools,EpisodeAdminPager } from '@/components/admin/episode-tools';
import type { Query } from '@/lib/browse';
export default async function EditTitle({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}) {
 const id=(await params).id;await adminPage(`/admin/${id}`);
 const title=await getTitleRow(id);if(!title)notFound();
 const query=await searchParams,requested=readEpisodeAdmin(query);
 const [data,selected]=await Promise.all([
  title.type==='series'?episodeAdminPage(id,requested):null,
  typeof query.episode==='string'?selectedAdminEpisode(query.episode,id):null
 ]);
 if(typeof query.episode==='string'&&!selected)notFound();
 const {choices,selections,warning}=await mediaFormChoices(query,[{prefix:'title',value:title},{prefix:'episode',value:selected}]);
 const state=data?{season:data.season,page:data.page}:requested,base=episodeAdminUrl(id,state);
 const pickerParams=new URLSearchParams();
 for(const field of mediaPickFields)if(typeof query[field]==='string')pickerParams.set(field,query[field] as string);
 const pickerBase=episodeAdminUrl(id,state,selected?.id),pickerReturn=mediaPickerReturn(pickerBase+(pickerParams.size?(pickerBase.includes('?')?'&':'?')+pickerParams:''));
 const preview=title.type==='movie'?(title.video_asset||title.video_url?`/watch/${id}`:null):data?.first?`/watch/${id}?episode=${data.first.id}`:null;
 return <><div className="admin-heading"><div><a className="back-link" href="/admin">Back to catalog</a><h1>{title.title}</h1><p className="status-badge">{title.status==='published'?'Published':'Draft'}</p></div><div className="form-actions"><a className="button secondary" href={`/admin/${id}/review`}>Review before publishing</a>{title.status==='published'&&<a className="text-button" href={`/title/${id}`}>View title</a>}{title.status==='draft'&&preview&&<a className="button secondary" href={preview}>Preview draft</a>}<a className="text-button danger-text" href={`/admin/${id}/delete`}>Delete title</a></div></div>
 {query.notice&&<p className="notice" role="status">{query.notice==='episode-deleted'?'Episode deleted.':query.notice==='episode-saved'?'Episode saved.':'Title saved.'}</p>}
 <>{warning&&<p className="notice" role="status">The requested upload is unavailable or has the wrong type. Your saved selection has been kept. Choose a completed file before saving.</p>}<TitleForm value={title} choices={choices} selection={selections[0]} returnTo={pickerReturn}/></>
 {data&&<section className="admin-episodes" id="episode-list"><div className="section-heading"><h2>Seasons &amp; episodes <span className="muted">{data.total}</span></h2><a className="text-button" href={`${base}#episode-form`}>Add episode</a></div><EpisodeAdminTools id={id} data={data}/>
 {data.episodes.length?<div className="admin-panel episode-admin-list">{data.episodes.map(episode=><article key={episode.id}><span className="episode-label">S{episode.season} · E{episode.number}</span><div><h3>{episode.title}</h3><p>{episode.duration} · {episode.video_asset||episode.video_url?'Video added':'Video missing'}</p></div><div className="episode-admin-actions">{(episode.video_asset||episode.video_url)&&<a className="text-button" href={`/watch/${id}?episode=${episode.id}`}>Preview</a>}<a className="text-button" href={`${episodeAdminUrl(id,state,episode.id)}#episode-form`}>Edit</a><a className="text-button danger-text" href={`${base.replace(`/admin/${encodeURIComponent(id)}`,`/admin/${encodeURIComponent(id)}/delete`)}${base.includes('?')?'&':'?'}episode=${encodeURIComponent(episode.id)}`}>Delete</a></div></article>)}</div>:<p className="admin-hint">{data.total?'No episodes in this season. Choose another season or add an episode.':'Add at least one episode with a video, then publish the series.'}</p>}
 <EpisodeAdminPager id={id} data={data}/><EpisodeForm titleId={id} choices={choices} selection={selections[1]} returnTo={pickerReturn} value={selected} state={state} nextNumber={data.nextNumber}/></section>}</>;
}
