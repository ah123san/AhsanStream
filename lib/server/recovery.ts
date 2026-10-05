import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { HttpError,safeMediaUrl } from './authorization';
import { database,row,now } from './storage';
import type { TitleRow,EpisodeRow } from './catalog';
import { requireWriteAccess,writePermission } from './write-access';

export const BACKUP_LIMIT=5*1024*1024;
export const PREVIEW_LIFETIME=30*60;
const titleColumns=['id','title','type','year','duration','description','genres','language','status','poster_asset','poster_url','video_asset','video_url','subtitle_asset','subtitle_language','creator','age_rating','rights_notes','created_at','updated_at'] as const;
const episodeColumns=['id','title_id','season','number','title','duration','description','video_asset','video_url','subtitle_asset','subtitle_language'] as const;
type RecordValue=Record<string,unknown>;
type Manifest={id:string;object_key:string;kind:string;size:number};
export type RecoveryData={titles:TitleRow[];episodes:EpisodeRow[];assets:Manifest[]};
export type RecoveryRow={id:string;owner_id:string;filename:string;payload:string;created_at:number;expires_at:number;applied_at:number;apply_token:string;result:string};
type KeptTitle=Pick<TitleRow,'id'|'title'|'type'|'status'>;
export type RecoveryResult={titles:number;episodes:number;kept:number;existingSeries?:number;keptEpisodes?:number;skippedEpisodes?:number};
export type RecoveryPlan={titles:TitleRow[];episodes:EpisodeRow[];existingSeries:KeptTitle[];keptTitles:KeptTitle[];kept:number;keptEpisodes:number;skippedEpisodes:number;warnings:Record<string,string[]>};
function object(value:unknown,label:string):RecordValue{if(!value||typeof value!=='object'||Array.isArray(value))throw new HttpError(`Invalid ${label} in this backup.`);return value as RecordValue;}
function string(value:unknown,label:string,max:number,required=false){if(value===null||value===undefined)value='';if(typeof value!=='string'||value.length>max)throw new HttpError(`Invalid ${label} in this backup.`);const result=value.trim();if(required&&!result)throw new HttpError(`Missing ${label} in this backup.`);return result;}
function id(value:unknown,label:string){const result=string(value,label,80,true);if(!/^[a-zA-Z0-9_-]+$/.test(result))throw new HttpError(`Invalid ${label} in this backup.`);return result;}
function number(value:unknown,label:string,min:number,max:number){if(typeof value!=='number'||!Number.isInteger(value)||value<min||value>max)throw new HttpError(`Invalid ${label} in this backup.`);return value;}
function asset(value:unknown){return value===null||value===undefined||value===''?null:id(value,'media reference');}
function url(value:unknown){return safeMediaUrl(string(value,'media URL',2000))||null;}
function language(value:unknown){const result=string(value,'subtitle language',20)||'en';if(!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(result))throw new HttpError('Invalid subtitle language in this backup.');return result;}
export function parseRecoveryBackup(content:string):RecoveryData{
 if(new TextEncoder().encode(content).length>BACKUP_LIMIT)throw new HttpError('Choose a backup smaller than 5 MB.',413);
 let parsed:unknown;try{parsed=JSON.parse(content);}catch{throw new HttpError('Choose a valid Ahsan Stream JSON backup.');}
 const backup=object(parsed,'backup');if(backup.format!=='ahsan-stream-backup'||![1,2,3].includes(backup.version as number))throw new HttpError('This is not a supported Ahsan Stream backup.');
 const tables=object(backup.tables,'backup tables');if(!Array.isArray(tables.titles)||!Array.isArray(tables.episodes)||!Array.isArray(tables.assets))throw new HttpError('The backup is missing its catalog or media manifest.');
 if(tables.titles.length>100||tables.episodes.length>500||tables.assets.length>10000)throw new HttpError('Recover up to 100 titles and 500 episodes at a time. Use an isolated migration for larger catalogs.',413);
 const titleIds=new Set<string>(),episodeIds=new Set<string>(),slots=new Set<string>(),assetIds=new Set<string>();
 const titles=tables.titles.map(value=>{const t=object(value,'title'),key=id(t.id,'title ID');if(titleIds.has(key))throw new HttpError('Duplicate title IDs in this backup.');titleIds.add(key);
  const type=string(t.type,'title type',20);if(type!=='movie'&&type!=='series')throw new HttpError('Invalid title type in this backup.');
  let genres:unknown;try{genres=typeof t.genres==='string'?JSON.parse(t.genres):t.genres;}catch{throw new HttpError('Invalid genres in this backup.');}if(!Array.isArray(genres)||!genres.length||genres.length>12)throw new HttpError('Invalid genres in this backup.');
  const age=string(t.age_rating,'age rating',20)||'unrated';if(!['unrated','G','PG','13+','16+','18+'].includes(age))throw new HttpError('Invalid age rating in this backup.');
  return {id:key,title:string(t.title,'title name',200,true),type,year:number(t.year,'year',1888,2100),duration:string(t.duration,'duration',80)||'Not specified',description:string(t.description,'description',5000,true),genres:JSON.stringify([...new Set(genres.map(g=>string(g,'genre',400,true)))]),language:string(t.language,'language',100,true),status:'draft',poster_asset:asset(t.poster_asset),poster_url:url(t.poster_url),video_asset:type==='movie'?asset(t.video_asset):null,video_url:type==='movie'?url(t.video_url):null,subtitle_asset:type==='movie'?asset(t.subtitle_asset):null,subtitle_language:language(t.subtitle_language),creator:string(t.creator,'creator',200),age_rating:age,rights_notes:string(t.rights_notes,'source notes',3000),created_at:typeof t.created_at==='number'&&Number.isSafeInteger(t.created_at)&&t.created_at>=0&&t.created_at<=4102444800?t.created_at:now(),updated_at:now()} as TitleRow;
 });
 const types=new Map(titles.map(t=>[t.id,t.type]));
 const episodes=tables.episodes.map(value=>{const e=object(value,'episode'),key=id(e.id,'episode ID'),parent=id(e.title_id,'series ID'),season=number(e.season,'season',1,999),num=number(e.number,'episode number',1,9999),slot=`${parent}:${season}:${num}`;if(types.get(parent)!=='series')throw new HttpError('An episode does not belong to a series in this backup.');if(episodeIds.has(key)||slots.has(slot))throw new HttpError('Duplicate episodes in this backup.');episodeIds.add(key);slots.add(slot);
  return {id:key,title_id:parent,season,number:num,title:string(e.title,'episode title',200,true),duration:string(e.duration,'duration',80)||'Not specified',description:string(e.description,'episode description',3000),video_asset:asset(e.video_asset),video_url:url(e.video_url),subtitle_asset:asset(e.subtitle_asset),subtitle_language:language(e.subtitle_language)};
 });
 const assets=tables.assets.map(value=>{const a=object(value,'media manifest'),key=id(a.id,'file ID');if(assetIds.has(key))throw new HttpError('Duplicate files in this backup.');assetIds.add(key);const kind=string(a.kind,'file type',20);if(!['video','poster','subtitle'].includes(kind))throw new HttpError('Invalid media type in this backup.');return {id:key,kind,object_key:string(a.object_key,'media location',1000,true),size:number(a.size,'file size',1,1073741824)};});
 const result={titles,episodes,assets};if(new TextEncoder().encode(JSON.stringify(result)).length>1024*1024)throw new HttpError('The catalog preview is too large. Recover a smaller catalog.',413);return result;
}
export async function planRecovery(data:RecoveryData):Promise<RecoveryPlan>{
 const refs=new Set<string>();for(const record of [...data.titles,...data.episodes]){for(const key of ['poster_asset','video_asset','subtitle_asset'] as const){const value=(record as TitleRow)[key];if(value)refs.add(value);}for(const key of ['poster_url','video_url'] as const){const link=(record as TitleRow)[key];if(link?.startsWith('/assets/'))refs.add(link.slice('/assets/'.length));}}
 const results=await database().batch<Record<string,unknown>>([
  database().prepare('SELECT id,title,type,status FROM titles WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(data.titles.map(t=>t.id))),
  database().prepare("SELECT id,title_id,season,number FROM episodes WHERE id IN (SELECT value FROM json_each(?)) OR (title_id,season,number) IN (SELECT json_extract(value,'$.title_id'),json_extract(value,'$.season'),json_extract(value,'$.number') FROM json_each(?))").bind(JSON.stringify(data.episodes.map(e=>e.id)),JSON.stringify(data.episodes.map(e=>({title_id:e.title_id,season:e.season,number:e.number})))),
  database().prepare("SELECT id,object_key,kind,size FROM assets WHERE status='ready' AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...refs]))
 ]);
 const keptTitles=results[0].results as unknown as KeptTitle[],existing=new Map(keptTitles.map(t=>[t.id,t])),titles=data.titles.filter(t=>!existing.has(t.id)).map(t=>({...t,status:'draft',updated_at:now()})),wanted=new Set(titles.map(t=>t.id));
 const currentEpisodes=results[1].results as unknown as Pick<EpisodeRow,'id'|'title_id'|'season'|'number'>[],byId=new Map(currentEpisodes.map(e=>[e.id,e])),bySlot=new Map(currentEpisodes.map(e=>[`${e.title_id}:${e.season}:${e.number}`,e]));
 const episodes:EpisodeRow[]=[],existingSeries:KeptTitle[]=[];let keptEpisodes=0,skippedEpisodes=0;
 const manifest=new Map(data.assets.map(a=>[a.id,a])),available=new Map(results[2].results.map(a=>[String(a.id),a])),warnings:Record<string,string[]>=Object.create(null);
 function warn(titleId:string,message:string){const list=warnings[titleId]||[];if(!list.includes(message))list.push(message);warnings[titleId]=list;}
 for(const episode of data.episodes){
  const saved=byId.get(episode.id),parent=existing.get(episode.title_id),label=`Season ${episode.season}, episode ${episode.number}`;
  if(saved){if(saved.title_id!==episode.title_id)throw new HttpError('An episode ID is already used by another title. Recover this backup on isolated storage.',409);keptEpisodes++;continue;}
  if(parent&&parent.type!=='series'){skippedEpisodes++;warn(parent.id,'The current title is not a series. Its content and type were kept.');continue;}
  if(parent&&parent.status!=='draft'){skippedEpisodes++;warn(parent.id,'Set this series to Draft in the catalog before recovering its missing episodes. Its current visibility was kept.');continue;}
  if(bySlot.has(`${episode.title_id}:${episode.season}:${episode.number}`)){skippedEpisodes++;warn(episode.title_id,`${label} already has another record. The current episode was kept.`);continue;}
  if(!wanted.has(episode.title_id)&&!parent)continue;
  episodes.push({...episode});if(parent&&!existingSeries.some(t=>t.id===parent.id))existingSeries.push(parent);
 }
 for(const record of [...titles,...episodes]){
  const parent='title_id' in record?record.title_id:record.id;
  for(const key of ['poster_asset','video_asset','subtitle_asset'] as const){if(!(key in record))continue;const item=record as TitleRow,ref=item[key];if(!ref)continue;const expected=manifest.get(ref),current=available.get(ref),kind=key.split('_')[0];if(!expected||!current||expected.kind!==kind||current.kind!==kind||expected.object_key!==current.object_key||expected.size!==current.size){item[key]=null;warn(parent,`A ${kind} file needs uploading and selecting again.`);}}
  for(const key of ['poster_url','video_url'] as const){if(!(key in record))continue;const item=record as TitleRow,link=item[key];if(link?.startsWith('/assets/')){const ref=link.slice('/assets/'.length),current=available.get(ref),expected=manifest.get(ref),kind=key.split('_')[0];if(!current||!expected||current.kind!==kind||expected.kind!==kind||expected.object_key!==current.object_key||expected.size!==current.size){item[key]=null;warn(parent,`A ${kind} link needs selecting again.`);}}}
  if('title_id' in record&& !record.video_asset&&!record.video_url)warn(parent,'At least one episode needs a video before publishing.');
 }
 for(const t of titles){if(t.type==='movie'&&!t.video_asset&&!t.video_url)warn(t.id,'This movie needs a video before publishing.');if(t.type==='series'&&!episodes.some(e=>e.title_id===t.id))warn(t.id,'This series needs episodes before publishing.');}
 return {titles,episodes,existingSeries,keptTitles,kept:existing.size,keptEpisodes,skippedEpisodes,warnings};
}
export async function stageRecovery(user:ChatGPTUser,filename:string,data:RecoveryData){
 await requireWriteAccess(user,'owner');const access=writePermission(user,'owner');
 const key=crypto.randomUUID(),time=now(),plan=await planRecovery(data);
 const result=await database().batch([
  database().prepare(`DELETE FROM catalog_recoveries WHERE expires_at<? AND ${access.clause}`).bind(time,...access.values),
  database().prepare(`INSERT INTO catalog_recoveries (id,owner_id,filename,payload,created_at,expires_at) SELECT ?,?,?,?,?,? WHERE ${access.clause}`).bind(key,user.userId,filename.slice(0,120),JSON.stringify(data),time,time+PREVIEW_LIFETIME,...access.values),
  // Keep only the three newest previews, in the same permission-guarded batch.
  database().prepare(`DELETE FROM catalog_recoveries WHERE owner_id=? AND id NOT IN (SELECT id FROM catalog_recoveries WHERE owner_id=? ORDER BY created_at DESC,rowid DESC LIMIT 3) AND ${access.clause}`).bind(user.userId,user.userId,...access.values)
 ]);
 if(result[1].meta.changes!==1){await requireWriteAccess(user,'owner');throw new HttpError('The recovery preview changed. Choose your backup again.',409);}
 return {id:key,plan};
}
export const recoveryRow=(key:string,userId:string)=>row<RecoveryRow>('SELECT * FROM catalog_recoveries WHERE id=? AND owner_id=?',key,userId);
export async function applyRecovery(user:ChatGPTUser,key:string){
 await requireWriteAccess(user,'owner');const access=writePermission(user,'owner');
 const job=await recoveryRow(key,user.userId);if(!job)throw new HttpError('Preview not found. Choose your backup again.',404);if(job.applied_at)return JSON.parse(job.result) as RecoveryResult;if(job.expires_at<=now())throw new HttpError('This preview expired. Choose your backup again.',410);
 const data=JSON.parse(job.payload) as RecoveryData,plan=await planRecovery(data);if(!plan.titles.length&&!plan.episodes.length){const saved=await recoveryRow(key,user.userId);if(saved?.applied_at)return JSON.parse(saved.result) as RecoveryResult;throw new HttpError('There are no missing catalog records eligible for recovery. Existing records were kept. Set a published series to Draft before recovering its missing episodes.');}
 const usedAssets=new Set<string>();for(const record of [...plan.titles,...plan.episodes]){const media=record as TitleRow;for(const field of ['poster_asset','video_asset','subtitle_asset'] as const)if(media[field])usedAssets.add(media[field]!);for(const field of ['poster_url','video_url'] as const)if(media[field]?.startsWith('/assets/'))usedAssets.add(media[field]!.slice(8));}
 const readyAssets=data.assets.filter(asset=>usedAssets.has(asset.id));
 const token=crypto.randomUUID(),time=now(),result={titles:plan.titles.length,episodes:plan.episodes.length,kept:plan.kept,existingSeries:plan.existingSeries.length,keptEpisodes:plan.keptEpisodes,skippedEpisodes:plan.skippedEpisodes};
 const guard="EXISTS (SELECT 1 FROM catalog_recoveries WHERE id=? AND owner_id=? AND apply_token=?)";
 const insert=(table:string,columns:readonly string[],records:unknown[])=>database().prepare(`INSERT INTO ${table} (${columns.join(',')}) SELECT ${columns.map(column=>`json_extract(r.value,'$.${column}')`).join(',')} FROM json_each(?) AS r WHERE ${guard}`).bind(JSON.stringify(records),key,user.userId,token);
 let results:D1Result[];try{results=await database().batch([
  database().prepare("UPDATE catalog_recoveries SET applied_at=?,apply_token=?,payload='',result=? WHERE id=? AND owner_id=? AND applied_at=0 AND expires_at>? AND NOT EXISTS (SELECT 1 FROM json_each(?) AS parent LEFT JOIN titles AS t ON t.id=parent.value WHERE t.id IS NULL OR t.type<>'series' OR t.status<>'draft') AND NOT EXISTS (SELECT 1 FROM json_each(?) j LEFT JOIN assets a ON a.id=json_extract(j.value,'$.id') WHERE a.id IS NULL OR a.status!='ready' OR a.kind!=json_extract(j.value,'$.kind') OR a.size!=json_extract(j.value,'$.size') OR a.object_key!=json_extract(j.value,'$.object_key')) AND "+access.clause).bind(time,token,JSON.stringify(result),key,user.userId,time,JSON.stringify(plan.existingSeries.map(t=>t.id)),JSON.stringify(readyAssets),...access.values),
  insert('titles',titleColumns,plan.titles),insert('episodes',episodeColumns,plan.episodes),
  database().prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,'catalog.recover',?,?,? WHERE ${guard}`).bind(crypto.randomUUID(),user.userId,user.email,key,JSON.stringify(result),time,key,user.userId,token)
 ]);}catch(error){if(String(error).includes('SQLITE_CONSTRAINT'))throw new HttpError('The catalog changed during recovery. Preview your backup again; existing records were kept.',409);throw error;}
 if(!results[0].meta.changes){await requireWriteAccess(user,'owner');const saved=await recoveryRow(key,user.userId);if(saved?.applied_at)return JSON.parse(saved.result) as typeof result;throw new HttpError('This preview changed. Choose your backup again.',409);}
 return result;
}
