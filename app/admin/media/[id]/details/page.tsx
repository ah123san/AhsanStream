import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { getAccess } from '@/lib/server/access';
import { row } from '@/lib/server/storage';
import type { AssetRow } from '@/lib/server/upload';
import { mediaIntegrityLabel } from '@/lib/server/media-integrity';
import { mediaReferences } from '@/lib/server/media-details';
import { mediaSize,mediaSelectionUrl,type MediaPickField } from '@/lib/media-picker';
import { episodeAdminUrl } from '@/lib/episode-admin';
import { Input } from '@/components/ui/input';
import type { Query } from '@/lib/browse';

export default async function MediaDetails({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}) {
 const id=(await params).id,user=await adminPage(`/admin/media/${encodeURIComponent(id)}/details`),query=await searchParams;
 const raw=typeof query.page==='string'?Number(query.page):1,requested=Number.isFinite(raw)?Math.max(1,Math.min(10000,Math.floor(raw)||1)):1;
 const [file,access,usage]=await Promise.all([row<AssetRow>('SELECT * FROM assets WHERE id=?',id),getAccess(user),mediaReferences(id,requested)]);
 if(!file)notFound();
 const base=`/admin/media/${encodeURIComponent(id)}/details`,ready=file.status==='ready',field=`title_${file.kind}_asset` as MediaPickField;
 return <><div className="admin-heading"><div><a className="back-link" href="/admin/media">Back to media library</a><h1>{file.name}</h1><p>File details &amp; linked titles</p></div><div className="form-actions">{file.status==='uploading'&&file.owner_id===user.userId&&<a className="button secondary" href={`/admin/media?resume=${encodeURIComponent(id)}#upload-panel`}>Resume upload</a>}{ready&&<><a className="button secondary" href={`/assets/${encodeURIComponent(id)}`} target="_blank" rel="noreferrer">Open file</a>{access.owner&&<a className="button secondary" href={`/assets/${encodeURIComponent(id)}?download=1`}>Download</a>}<a className="text-button" href={mediaSelectionUrl(field,id,'/admin/new?type=movie')}>Use on a new title</a></>}{!usage.total&&(ready||file.status==='deleting'||file.owner_id===user.userId)&&<a className="text-button danger-text" href={`/admin/media/${encodeURIComponent(id)}`}>{file.status==='deleting'?'Finish removal':'Remove file'}</a>}</div></div>
  <section className="admin-panel media-details"><h2>Uploaded file</h2><dl><div><dt>File type</dt><dd>{file.kind==='video'?'MP4 video':file.kind==='poster'?'Poster image':'WebVTT subtitles'}</dd></div><div><dt>Recorded size</dt><dd>{mediaSize(file.size)} · {file.size.toLocaleString('en')} bytes</dd></div><div><dt>Content type</dt><dd>{file.content_type}</dd></div><div><dt>Status</dt><dd>{ready?'Ready':file.status==='deleting'?'Removal pending':'Incomplete upload'}</dd></div><div><dt>Byte integrity</dt><dd>{ready?mediaIntegrityLabel(file.integrity,file.size):'Available after completion'}</dd></div><div><dt>Uploaded</dt><dd><time dateTime={new Date(file.created_at*1000).toISOString()}>{new Date(file.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time></dd></div></dl><label className="admin-field">File ID<Input readOnly value={id} aria-label="File ID"/></label><p className="admin-hint">These details are the saved upload record. Use Review before publishing to check current storage presence and size; test decoding on a real device.</p>
   {file.status==='deleting'&&<p className="notice" role="status">Storage cleanup needs confirmation. Finish removal before this file can be selected again.</p>}
  </section>
  <section className="admin-panel media-references"><h2>Where this file is used</h2><p>{usage.titles} title records · {usage.episodes} episodes. A file can be shared by several titles; removing one link keeps the others.</p>
   {usage.items.length?<ul className="media-picker-results">{usage.items.map(item=><li key={`${item.record_kind}-${item.record_id}`}><div><strong>{item.title}</strong>{item.record_kind===1&&<span>S{item.season} · E{item.number} — {item.episode_title}</span>}<small>{item.status==='published'?'Published':'Draft'} · {[item.poster?'Poster':null,item.video?'Video':null,item.subtitle?'Subtitles':null].filter(Boolean).join(', ')}</small></div><a className="button secondary" href={item.record_kind===1?episodeAdminUrl(item.title_id,{season:item.season,page:1},item.record_id)+'#episode-form':`/admin/${encodeURIComponent(item.title_id)}#title-form`}>Open editor<span className="sr-only"> for {item.record_kind===1?item.episode_title:item.title}</span></a></li>)}</ul>:<p className="muted">No current title or episode uses this file. Choosing it on a form creates a link only after you save.</p>}
   <nav className="pagination" aria-label="Linked title and episode pages">{usage.page>1&&<a className="button secondary" href={`${base}?page=${usage.page-1}`}>Previous</a>}<span>Page {usage.page} of {usage.pages}</span>{usage.page<usage.pages&&<a className="button secondary" href={`${base}?page=${usage.page+1}`}>Next</a>}</nav>
   {!!usage.total&&<p className="admin-hint">This file cannot be removed while these links exist. Change or clear its selection on each listed title or episode first. Legacy uploaded-file links are included.</p>}
  </section>
 </>;
}
