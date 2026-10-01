import { auditStatement } from '@/lib/server/audit';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now,row } from '@/lib/server/storage';
import { getTitleRow,getEpisodeRows } from '@/lib/server/catalog';
import { formSuccess,formError } from '@/lib/server/forms';
import { required,integerValue,mediaValues } from '@/lib/server/validation';
export async function POST(request:Request){try{
 const user=await adminRequest(request),form=await request.formData(),titleId=required(form,'title_id',80),id=textValue(form,'id',80),action=textValue(form,'action'),title=await getTitleRow(titleId);
 if(!title||title.type!=='series')throw new HttpError('Series not found.',404);
 const existing=id?await row<{id:string}>('SELECT id FROM episodes WHERE id=? AND title_id=?',id,titleId):null;if(id&&!existing)throw new HttpError('Episode not found.',404);
 if(action==='delete'){
  if(!id||form.get('confirm')!=='yes')throw new HttpError('Confirm that you want to delete this episode.');
  const episodes=await getEpisodeRows(titleId);
  if(title.status==='published'&&episodes.length===1)throw new HttpError('Save the series as a draft before removing its last episode.');
  await database().batch([database().prepare('DELETE FROM watch_progress WHERE title_id=? AND episode_id=?').bind(titleId,id),database().prepare('DELETE FROM episodes WHERE id=?').bind(id),database().prepare('UPDATE titles SET updated_at=? WHERE id=?').bind(now(),titleId),auditStatement(user,'episode.delete',id,{titleId})]);
  return formSuccess(request,`/admin/${titleId}?notice=episode-deleted`);
 }
 const season=integerValue(form,'season',1,999),number=integerValue(form,'number',1,9999),name=required(form,'title'),duration=textValue(form,'duration',80)||'Not specified',description=textValue(form,'description',3000),m=await mediaValues(form,user.userId);
 if(title.status==='published'&&!m.videoAsset&&!m.videoUrl)throw new HttpError('Published series need a video for every episode.');
 const duplicate=await row<{id:string}>('SELECT id FROM episodes WHERE title_id=? AND season=? AND number=?',titleId,season,number);if(duplicate&&duplicate.id!==id)throw new HttpError('That season already has an episode with this number.');
 const values=[season,number,name,duration,description,m.videoAsset,m.videoUrl,m.subtitleAsset,m.subtitleLanguage];
 const statement=existing?database().prepare('UPDATE episodes SET season=?,number=?,title=?,duration=?,description=?,video_asset=?,video_url=?,subtitle_asset=?,subtitle_language=? WHERE id=?').bind(...values,id):database().prepare('INSERT INTO episodes (season,number,title,duration,description,video_asset,video_url,subtitle_asset,subtitle_language,id,title_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(...values,crypto.randomUUID(),titleId);
 await database().batch([statement,database().prepare('UPDATE titles SET updated_at=? WHERE id=?').bind(now(),titleId),auditStatement(user,existing?'episode.update':'episode.create',id||titleId,{title:name,season,number})]);
 return formSuccess(request,`/admin/${titleId}?notice=episode-saved`);
}catch(e){return formError(request,e)}}
