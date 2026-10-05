import { database, rows, bucket, now } from './storage';
import { HttpError, safeMediaUrl } from './authorization';
import type { AssetRow } from './upload';
import type { EpisodeRow,TitleRow } from './catalog';
import { editorSnapshot } from './editor-version';
import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { writePermission } from './write-access';

export type MediaSource = { label: string; kind: 'video'|'poster'|'subtitle'; asset: string|null; url: string|null };
export type MediaState = 'ready'|'hosted'|'missing-source'|'invalid-link'|'missing-upload'|'incomplete-upload'|'wrong-type'|'invalid-size'|'missing-file'|'size-mismatch'|'storage-unavailable';
export type MediaReview = { source: MediaSource; state: MediaState; file?: AssetRow };
export type SourceReview = { items: MediaReview[]; assets: AssetRow[] };
const types = { video: ['video/mp4'], poster: ['image/jpeg','image/png','image/webp'], subtitle: ['text/vtt'] };

function referencedAsset(source: MediaSource) {
 return source.asset || source.url?.match(/^\/assets\/([a-zA-Z0-9_.-]+)$/)?.[1] || null;
}
export function mediaMessage(state: MediaState,kind:MediaSource['kind']='video') {
 return ({ready:'Uploaded file present · size matches',hosted:'Hosted link · test playback directly',
  'missing-source':kind==='subtitle'?'Choose a completed subtitle upload.':`Choose a completed upload or a hosted ${kind==='poster'?'image':'video'} link.`,
  'invalid-link':'The media link is invalid. Use a direct HTTPS link.',
  'missing-upload':'The selected upload no longer exists.',
  'incomplete-upload':'The selected upload is not complete.',
  'wrong-type':'The selected upload has the wrong file type.',
  'invalid-size':'The selected upload has an invalid recorded size.',
  'missing-file':'The uploaded file is missing from storage.',
  'size-mismatch':'The stored file size differs from the upload record.',
  'storage-unavailable':'Storage could not be checked. Try again.'})[state];
}
export const mediaReady = (state: MediaState) => state === 'ready' || state === 'hosted';

// Resolve metadata once, and bound concurrent object reads. The shared deadline
// also prevents a large series or unavailable storage from hanging a save form.
export async function reviewSources(sources: MediaSource[], checkFiles = true): Promise<SourceReview> {
 const ids = [...new Set(sources.map(referencedAsset).filter((id): id is string => !!id))];
 const assets = ids.length ? await rows<AssetRow>('SELECT * FROM assets WHERE id IN (SELECT value FROM json_each(?))',JSON.stringify(ids)) : [];
 const byId = new Map(assets.map(file => [file.id,file]));
 const items: MediaReview[] = sources.map(source => {
  const id = referencedAsset(source), file = id ? byId.get(id) : undefined;
  let state: MediaState;
  if (id) state = !file ? 'missing-upload' : file.status !== 'ready' ? 'incomplete-upload'
   : file.kind !== source.kind || !types[source.kind].includes(file.content_type) ? 'wrong-type'
   : !Number.isSafeInteger(file.size) || file.size <= 0 ? 'invalid-size' : 'ready';
  else if (!source.url?.trim()) state = 'missing-source';
  else { try { safeMediaUrl(source.url); state = 'hosted'; } catch { state = 'invalid-link'; } }
  return { source, state, file };
 });
 if (checkFiles) {
  const files = [...new Map(items.filter(item => item.state === 'ready' && item.file).map(item => [item.file!.id,item.file!])).values()];
  const states = new Map<string,MediaState>(), deadline = Date.now() + 12000;
  let cursor = 0;
  await Promise.all(Array.from({length:Math.min(4,files.length)},async () => {
   while (cursor < files.length) {
    const file = files[cursor++], remaining = deadline - Date.now();
    if (remaining <= 0) { states.set(file.id,'storage-unavailable'); continue; }
    let timer: ReturnType<typeof setTimeout>|undefined;
    try {
     const object = await Promise.race([
      bucket().head(file.object_key),
      new Promise<never>((_,reject) => { timer = setTimeout(() => reject(new Error('Storage check timed out.')),remaining); })
     ]);
     states.set(file.id,!object ? 'missing-file' : object.size !== file.size ? 'size-mismatch' : 'ready');
    } catch { states.set(file.id,'storage-unavailable'); }
    finally { if (timer) clearTimeout(timer); }
   }
  }));
  for (const item of items) if (item.state === 'ready' && item.file) item.state = states.get(item.file.id) || 'storage-unavailable';
 }
 return {items,assets};
}

export async function requirePublishedVideos(sources: MediaSource[]) {
 const review = await reviewSources(sources);
 const failed = review.items.find(item => !mediaReady(item.state));
 if (failed) throw new HttpError(`${failed.source.label}: ${mediaMessage(failed.state)}`,failed.state === 'storage-unavailable' ? 503 : 400);
 return review;
}
export async function requireMediaRecords(sources: MediaSource[]) {
 const review=await reviewSources(sources.filter(source=>source.asset||source.url),false);
 const failed=review.items.find(item=>!mediaReady(item.state));
 if(failed)throw new HttpError(`${failed.source.label}: ${mediaMessage(failed.state,failed.source.kind)}`);
 return review;
}
export function combineReviews(...reviews:(SourceReview|undefined)[]):SourceReview {
 return {items:reviews.flatMap(review=>review?.items||[]),assets:[...new Map(reviews.flatMap(review=>review?.assets||[]).map(asset=>[asset.id,asset])).values()]};
}
export function episodeSource(episode: EpisodeRow): MediaSource {
 return {label:`Season ${episode.season} · Episode ${episode.number}`,kind:'video',asset:episode.video_asset,url:episode.video_url};
}

// A source verified outside the write transaction must still have the same
// metadata when saved. A series publication also checks its full episode set.
// Object presence is a point-in-time check; external links are never fetched.
type PublicationGuard = { review?:SourceReview; episodes?:EpisodeRow[]; parent?:{id:string;type:string;status:string}; episode?:{id:string;titleId:string}; keepOne?:string; titleState?:TitleRow; episodeState?:EpisodeRow; uploadState?:AssetRow };
export function publicationAudit(user: ChatGPTUser, action: string, target: string, details: Record<string,unknown>, {review,episodes,parent,episode,keepOne,titleState,episodeState,uploadState}:PublicationGuard = {}) {
 const access=writePermission(user),db = database(), eventId = crypto.randomUUID(), clauses: string[] = [access.clause], values: (string|number|null)[] = [...access.values];
 if(uploadState){
  clauses.push("EXISTS (SELECT 1 FROM assets WHERE id=? AND owner_id=? AND status='uploading' AND upload_id=? AND parts=? AND integrity=?)");
  values.push(uploadState.id,uploadState.owner_id,uploadState.upload_id,uploadState.parts,uploadState.integrity||'{}');
 }
 if(titleState){const snapshot=editorSnapshot(titleState,'titles');clauses.push(snapshot.clause);values.push(...snapshot.values);}
 if(episodeState){const snapshot=editorSnapshot(episodeState,'episodes');clauses.push(snapshot.clause);values.push(...snapshot.values);}
 if (parent) {
  clauses.push('EXISTS (SELECT 1 FROM titles WHERE id=? AND type=? AND status=?)');
  values.push(parent.id,parent.type,parent.status);
 }
 if (episode) {
  clauses.push('EXISTS (SELECT 1 FROM episodes WHERE id=? AND title_id=?)');
  values.push(episode.id,episode.titleId);
 }
 if (keepOne) {
  clauses.push('(SELECT COUNT(*) FROM episodes WHERE title_id=?)>1');
  values.push(keepOne);
 }
 if (review?.assets.length) {
  clauses.push(`NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN assets a ON a.id=json_extract(j.value,'$.id') WHERE a.id IS NULL OR a.kind!=json_extract(j.value,'$.kind') OR a.status!=json_extract(j.value,'$.status') OR a.content_type!=json_extract(j.value,'$.content_type') OR a.size!=json_extract(j.value,'$.size') OR a.object_key!=json_extract(j.value,'$.object_key') OR COALESCE(a.upload_id,'')!=COALESCE(json_extract(j.value,'$.upload_id'),''))`);
  values.push(JSON.stringify(review.assets.map(({id,kind,status,content_type,size,object_key,upload_id})=>({id,kind,status,content_type,size,object_key,upload_id}))));
 }
 if (episodes) {
  clauses.push(`(SELECT COUNT(*) FROM episodes WHERE title_id=?)=? AND NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN episodes e ON e.id=json_extract(j.value,'$.id') WHERE e.id IS NULL OR e.title_id!=? OR e.season!=json_extract(j.value,'$.season') OR e.number!=json_extract(j.value,'$.number') OR COALESCE(e.video_asset,'')!=COALESCE(json_extract(j.value,'$.video_asset'),'') OR COALESCE(e.video_url,'')!=COALESCE(json_extract(j.value,'$.video_url'),''))`);
  values.push(target,episodes.length,JSON.stringify(episodes.map(({id,season,number,video_asset,video_url})=>({id,season,number,video_asset,video_url}))),target);
 }
 const statement = db.prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? WHERE ${clauses.join(' AND ') || '1'}`)
  .bind(eventId,user.userId,user.email,action,target,JSON.stringify(details),now(),...values);
 return {statement,eventId,guard:'EXISTS (SELECT 1 FROM audit_events WHERE id=?)'};
}
