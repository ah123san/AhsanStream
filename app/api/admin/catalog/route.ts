import { auditStatement } from '@/lib/server/audit';
import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now } from '@/lib/server/storage';
import { getTitleRow,getEpisodeRows } from '@/lib/server/catalog';
import { formSuccess,formError } from '@/lib/server/forms';
import { required,integerValue,mediaValues } from '@/lib/server/validation';
export async function POST(request:Request){try{
 const user=await adminRequest(request),form=await request.formData(),id=textValue(form,'id',80),action=textValue(form,'action');
 const existing=id?await getTitleRow(id):null;if(id&&!existing)throw new HttpError('Title not found.',404);
 if(action==='delete'){
  if(!existing||form.get('confirm')!=='yes')throw new HttpError('Confirm that you want to delete this title.');
  await database().batch([
   database().prepare('DELETE FROM library_items WHERE title_id=?').bind(id),
   database().prepare('DELETE FROM watch_progress WHERE title_id=?').bind(id),
   database().prepare('DELETE FROM titles WHERE id=?').bind(id),auditStatement(user,'catalog.delete',id,{title:existing.title})
  ]);return formSuccess(request,'/admin?notice=deleted');
 }
 const title=required(form,'title'),type=textValue(form,'type'),status=textValue(form,'status');
 if(!['movie','series'].includes(type)||!['draft','published'].includes(status))throw new HttpError('Choose a valid type and visibility.');
 const episodes=existing?await getEpisodeRows(id):[];
 if(existing&&existing.type!==type&&episodes.length)throw new HttpError('Remove the episodes before changing this series to a movie.');
 const ageRating=textValue(form,'age_rating',20)||existing?.age_rating||'unrated',rightsNotes=form.has('rights_notes')?textValue(form,'rights_notes',3000):existing?.rights_notes||'';if(!['unrated','G','PG','13+','16+','18+'].includes(ageRating))throw new HttpError('Choose a valid content rating.');
 const year=integerValue(form,'year',1888,2100),duration=textValue(form,'duration',80)||'Not specified',description=required(form,'description',5000),language=required(form,'language',100),creator=textValue(form,'creator');
 const genres=[...new Set(required(form,'genres',400).split(',').map(g=>g.trim()).filter(Boolean))].slice(0,12);
 if(!genres.length)throw new HttpError('Add at least one genre.');
 const m=await mediaValues(form,user.userId,true);
 if(status==='published'){
  if(type==='movie'&&!m.videoAsset&&!m.videoUrl)throw new HttpError('Add a video upload or MP4 link before publishing.');
  if(type==='series'&&(!episodes.length||episodes.some(e=>!e.video_asset&&!e.video_url)))throw new HttpError('Save this series as a draft, then add at least one episode with a video before publishing.');
 }
 const target=id||crypto.randomUUID(),values=[title,type,year,duration,description,JSON.stringify(genres),language,status,m.posterAsset,m.posterUrl,type==='movie'?m.videoAsset:null,type==='movie'?m.videoUrl:null,type==='movie'?m.subtitleAsset:null,m.subtitleLanguage,creator,now()];
 const statement=existing?database().prepare('UPDATE titles SET title=?,type=?,year=?,duration=?,description=?,genres=?,language=?,status=?,poster_asset=?,poster_url=?,video_asset=?,video_url=?,subtitle_asset=?,subtitle_language=?,creator=?,updated_at=? WHERE id=?').bind(...values,target):database().prepare('INSERT INTO titles (title,type,year,duration,description,genres,language,status,poster_asset,poster_url,video_asset,video_url,subtitle_asset,subtitle_language,creator,updated_at,id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(...values,target,now());
 await database().batch([statement,database().prepare('UPDATE titles SET age_rating=?,rights_notes=? WHERE id=?').bind(ageRating,rightsNotes,target),auditStatement(user,existing?'catalog.update':'catalog.create',target,{title,status,type})]);
 return formSuccess(request,`/admin/${target}?notice=saved`);
}catch(e){return formError(request,e)}}
