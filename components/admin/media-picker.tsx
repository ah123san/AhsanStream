import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { mediaPickerUrl,mediaPickerPageSize,mediaSize,type MediaKind,type MediaPickField } from '@/lib/media-picker';
import type { MediaChoices } from '@/lib/server/media-picker';

export function MediaPicker({kind,selected,choices,field,returnTo}:{kind:MediaKind;selected:string;choices:MediaChoices;field:MediaPickField;returnTo:string}) {
 const label=kind==='video'?'Video upload':kind==='poster'?'Poster upload':'Subtitles (optional)',id=`${field}-select`,searchId=`${field}-search`,hintId=`${field}-hint`;
 const current=choices.selected.find(file=>file.id===selected&&file.kind===kind),recent=choices.recent[kind];
 const files=current&&!recent.some(file=>file.id===selected)?[current,...recent]:recent;
 const fallback=kind==='video'?'Use a hosted MP4 or HLS link':kind==='poster'?'Use image link or default poster':'No subtitles';
 return <div className="admin-field media-picker" data-media-picker data-kind={kind}>
  <label htmlFor={id}>{label}</label>
  <NativeSelect id={id} name={`${kind}_asset`} defaultValue={selected} aria-describedby={hintId} data-media-value>
   <option value="">{fallback}</option>
   {selected&&!files.some(file=>file.id===selected)&&<option value={selected}>Unavailable selected {kind==='subtitle'?'subtitles':kind} — choose another upload</option>}
   {files.map(file=><option key={file.id} value={file.id} data-picker-extra={!recent.some(item=>item.id===file.id)?'yes':undefined}>{file.name} · {mediaSize(file.size)} · {file.id.slice(-8)}</option>)}
  </NativeSelect>
  <small id={hintId}>Latest {Math.min(mediaPickerPageSize,choices.totals[kind])} of {choices.totals[kind]} completed uploads{current&&!recent.some(file=>file.id===selected)?', plus your selected file':''}. {kind==='video'?'Use H.264 video and AAC audio.':kind==='subtitle'?'WebVTT (.vtt) files.':'JPG, PNG or WebP images.'}</small>
  <details className="media-picker-search" data-media-search hidden>
   <summary>Search all {kind==='video'?'videos':kind==='poster'?'posters':'subtitles'}</summary>
   <div className="media-picker-toolbar"><label htmlFor={searchId}>Filename<Input id={searchId} type="search" maxLength={200} placeholder="Search uploaded filenames" data-picker-query/></label><button type="button" className="button secondary" data-picker-search>Search</button></div>
   <p className="admin-hint" role="status" tabIndex={-1} data-picker-status/>
   <ul className="media-picker-results" data-picker-results/>
   <nav className="pagination" aria-label={`${label} search pages`} data-picker-pages hidden><button className="button secondary" type="button" data-picker-prev>Previous</button><span data-picker-page/><button className="button secondary" type="button" data-picker-next>Next</button></nav>
  </details>
  <noscript><small><a href={mediaPickerUrl(field,returnTo)}>Browse all {kind==='video'?'videos':kind==='poster'?'posters':'subtitles'}</a>. Save other edits before opening the full library. Choosing a file returns to this form; it is saved only when you submit.</small></noscript>
 </div>;
}
