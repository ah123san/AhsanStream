import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Field } from './forms';
import { mediaSize } from '@/lib/media-picker';
import type { UploadChoices } from '@/lib/server/upload-library';

export function UploadPanel({choices}:{choices:UploadChoices}) {
 const selected=choices.selected,kind=selected?.kind||'video',accept={video:'video/mp4,.mp4',poster:'image/jpeg,image/png,image/webp',subtitle:'.vtt,text/vtt'};
 const files=selected&&!choices.recent.some(file=>file.id===selected.id)?[selected,...choices.recent]:choices.recent;
 return <section className="admin-panel upload-panel" id="upload-panel"><h2>{selected?'Resume an upload':'Upload a file'}</h2>
  {choices.warning&&<p className="notice" role="status">That upload is unavailable, finished or belongs to another uploader. Select one of your incomplete uploads, or start a new one.</p>}
  {selected&&<p className="notice" role="status">Continue <strong>{selected.name}</strong>. Select the same original file; confirmed parts are checked before continuing.</p>}
  <form id="upload-form">
   <Field label="Previous upload" hint="The latest 50 incomplete uploads for your account, plus any older upload you opened. For an older file, use Media library → Details & usage → Resume upload.">
    <NativeSelect id="resume-upload" defaultValue={selected?.id||''}><option value="">Start a new upload</option>{files.map(file=><option key={file.id} value={file.id} data-kind={file.kind}>{file.name} · {mediaSize(file.size)}</option>)}</NativeSelect>
   </Field>
   <div className="form-grid"><Field label="File type"><NativeSelect id="upload-kind" name="kind" defaultValue={kind}><option value="video">MP4 video</option><option value="poster">Poster image</option><option value="subtitle">WebVTT subtitles</option></NativeSelect></Field><Field label="Choose file"><Input id="upload-file" type="file" required accept={accept[kind]}/></Field></div>
   <p className="admin-hint">Videos: MP4 up to 1 GB, with H.264 video and AAC audio. Posters: JPG, PNG or WebP up to 8 MB. Subtitles: .vtt up to 1 MB.</p>
   <p className="admin-hint">Pause and resume on this page. Temporary network failures retry up to three times; an offline upload resumes when your connection returns. After a refresh, choose the previous upload and select the original file again.</p>
   <div id="upload-progress" hidden><progress max={100} value={0} aria-label="Confirmed upload progress"/><p id="upload-status" role="status" aria-live="polite"/><p id="upload-details" className="admin-hint"/></div>
   <div id="upload-error" className="form-feedback" role="alert" hidden/>
   <div className="form-actions"><button id="start-upload" type="submit" className="button primary">Upload file</button><button id="pause-upload" type="button" className="button secondary" hidden>Pause upload</button><button id="retry-upload" type="button" className="button secondary" hidden>Resume upload</button><button id="cancel-upload" type="button" className="text-button danger-text" hidden>Cancel upload</button></div>
   <noscript><p className="form-feedback">Enable JavaScript to upload files. You can still add a title with a hosted MP4 link.</p></noscript>
  </form>
 </section>;
}
