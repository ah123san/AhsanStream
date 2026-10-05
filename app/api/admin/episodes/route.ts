import { readForm } from '@/lib/server/request-body';
import { requireWriteAccess } from '@/lib/server/write-access';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now,row } from '@/lib/server/storage';
import { getTitleRow,getEpisodeRows,type EpisodeRow } from '@/lib/server/catalog';
import { formSuccess,formError } from '@/lib/server/forms';
import { requireEditorVersion } from '@/lib/server/editor-version';
import { required,integerValue,mediaValues } from '@/lib/server/validation';
import { requirePublishedVideos,requireMediaRecords,combineReviews,publicationAudit } from '@/lib/server/publication';
import { episodeAdminReturnPath } from '@/lib/episode-admin';
export async function POST(request:Request){let returnPath:string|undefined;try{
 const user=await adminRequest(request),form=await readForm(request);
 await requireWriteAccess(user);
 const titleId=required(form,'title_id',80),id=textValue(form,'id',80),action=textValue(form,'action'),title=await getTitleRow(titleId);
 returnPath=episodeAdminReturnPath(form.get('return_to'),titleId);
 const destination=(notice:string)=>`${returnPath}${returnPath?.includes('?')?'&':'?'}notice=${notice}#episode-list`;
 if(!title||title.type!=='series')throw new HttpError('Series not found.',404);
 const existing=id?await row<EpisodeRow>('SELECT * FROM episodes WHERE id=? AND title_id=?',id,titleId):null;if(id&&!existing)throw new HttpError('Episode not found.',404);if(existing)await requireEditorVersion(form,existing,'episodes');
 if(action==='delete'){
  if(!id||form.get('confirm')!=='yes')throw new HttpError('Confirm that you want to delete this episode.');
  const episodes=await getEpisodeRows(titleId);
  if(title.status==='published'&&episodes.length===1)throw new HttpError('Save the series as a draft before removing its last episode.');
  const event=publicationAudit(user,'episode.delete',id,{titleId},{parent:title,episode:{id,titleId},keepOne:title.status==='published'?titleId:undefined,episodeState:existing||undefined});
  const results=await database().batch([event.statement,database().prepare(`DELETE FROM watch_progress WHERE title_id=? AND episode_id=? AND ${event.guard}`).bind(titleId,id,event.eventId),database().prepare(`DELETE FROM episodes WHERE id=? AND title_id=? AND ${event.guard}`).bind(id,titleId,event.eventId),database().prepare(`UPDATE titles SET updated_at=? WHERE id=? AND ${event.guard}`).bind(now(),titleId,event.eventId)]);
  if(results[2].meta.changes!==1){await requireWriteAccess(user);throw new HttpError('The series changed. Refresh before removing this episode; a published series must keep at least one episode.',409);}
  return formSuccess(request,destination('episode-deleted'));
 }
 const season=integerValue(form,'season',1,999),number=integerValue(form,'number',1,9999),name=required(form,'title'),duration=textValue(form,'duration',80)||'Not specified',description=textValue(form,'description',3000),m=await mediaValues(form,user.userId);
 if(title.status==='published'&&!m.videoAsset&&!m.videoUrl)throw new HttpError('Published series need a video for every episode.');
 const duplicate=await row<{id:string}>('SELECT id FROM episodes WHERE title_id=? AND season=? AND number=?',titleId,season,number);if(duplicate&&duplicate.id!==id)throw new HttpError('That season already has an episode with this number.');
 const records=await requireMediaRecords([{label:'Episode video',kind:'video',asset:m.videoAsset,url:m.videoUrl},{label:'Episode subtitles',kind:'subtitle',asset:m.subtitleAsset,url:null}]);
 const review=title.status==='published'?await requirePublishedVideos([{label:`Season ${season} · Episode ${number}`,kind:'video',asset:m.videoAsset,url:m.videoUrl}]):undefined;
 const values=[season,number,name,duration,description,m.videoAsset,m.videoUrl,m.subtitleAsset,m.subtitleLanguage];
 const target=id||crypto.randomUUID(),event=publicationAudit(user,existing?'episode.update':'episode.create',target,{title:name,season,number},{review:combineReviews(records,review),parent:title,episode:existing?{id,titleId}:undefined,episodeState:existing||undefined});
 const statement=existing?database().prepare(`UPDATE episodes SET season=?,number=?,title=?,duration=?,description=?,video_asset=?,video_url=?,subtitle_asset=?,subtitle_language=? WHERE id=? AND title_id=? AND ${event.guard}`).bind(...values,target,titleId,event.eventId):database().prepare(`INSERT INTO episodes (season,number,title,duration,description,video_asset,video_url,subtitle_asset,subtitle_language,id,title_id) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ${event.guard}`).bind(...values,target,titleId,event.eventId);
 const results=await database().batch([event.statement,statement,database().prepare(`UPDATE titles SET updated_at=? WHERE id=? AND ${event.guard}`).bind(now(),titleId,event.eventId)]);
 if(results[1].meta.changes!==1){await requireWriteAccess(user);throw new HttpError('The series or upload changed during this save. Refresh and review it again.',409);}
 return formSuccess(request,destination('episode-saved'));
}catch(e){return formError(request,e,returnPath)}}
