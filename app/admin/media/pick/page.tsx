import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { searchMedia } from '@/lib/server/media-picker';
import { mediaPickFields,mediaPickerFilters,mediaPickerReturn,mediaPickerUrl,mediaSelectionUrl,mediaSize,type MediaPickField } from '@/lib/media-picker';
import { Input } from '@/components/ui/input';
import type { Query } from '@/lib/browse';
export default async function PickMedia({searchParams}:{searchParams:Promise<Query>}) {
 await adminPage('/admin/media/pick');
 const query=await searchParams,filters=mediaPickerFilters(query),field=query.field;
 if(!filters||typeof field!=='string'||!mediaPickFields.includes(field as MediaPickField)||field.split('_')[1]!==filters.kind)notFound();
 const returnTo=mediaPickerReturn(query.return_to),target=field as MediaPickField;
 if(returnTo.startsWith('/admin/new')&&target.startsWith('episode_'))notFound();
 const result=await searchMedia(filters),label=filters.kind==='video'?'video':filters.kind==='poster'?'poster':'subtitles';
 return <section className="admin-panel media-selection-page"><a className="back-link" href={returnTo}>Back to editor</a><h1>Choose {label}</h1><p>Choose a completed upload, then save the movie or episode form. Your catalog is unchanged until you save.</p>
  <form action="/admin/media/pick" className="media-picker-toolbar"><input type="hidden" name="kind" value={filters.kind}/><input type="hidden" name="field" value={target}/><input type="hidden" name="return_to" value={returnTo}/><label>Filename<Input name="q" maxLength={200} defaultValue={filters.q} placeholder="Search uploaded filenames"/></label><button className="button secondary" type="submit">Search files</button></form>
  <p className="admin-hint">{result.total} matching uploads · Page {result.page} of {result.pages}</p>
  <ul className="media-picker-results">{result.files.map(file=><li key={file.id}><div><strong>{file.name}</strong><small>{mediaSize(file.size)} · {file.id.slice(-8)}</small></div><a className="button secondary" href={mediaSelectionUrl(target,file.id,returnTo)}>Choose<span className="sr-only"> {file.name}</span></a></li>)}</ul>
  {!result.files.length&&<p>No matching uploads. Try another filename or clear the search.</p>}
  <nav className="pagination" aria-label="Upload selection pages">{result.page>1&&<a className="button secondary" href={mediaPickerUrl(target,returnTo,{...filters,page:result.page-1})}>Previous</a>}<span>Page {result.page}</span>{result.page<result.pages&&<a className="button secondary" href={mediaPickerUrl(target,returnTo,{...filters,page:result.page+1})}>Next</a>}</nav>
  <a className="text-button" href={mediaSelectionUrl(target,'',returnTo)}>{filters.kind==='subtitle'?'Use no subtitles':'Use a hosted link instead'}</a>
 </section>;
}
