import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { HttpError,safeMediaUrl } from './authorization';
import { database,row,now } from './storage';
import type { TitleRow,EpisodeRow } from './catalog';

export const BACKUP_LIMIT=5*1024*1024;
export const PREVIEW_LIFETIME=30*60;
const titleColumns=['id','title','type','year','duration','description','genres','language','status','poster_asset','poster_url','video_asset','video_url','subtitle_asset','subtitle_language','creator','age_rating','rights_notes','created_at','updated_at'] as const;
const episodeColumns=['id','title_id','season','number','title','duration','description','video_asset','video_url','subtitle_asset','subtitle_language'] as const;
type RecordValue=Record<string,unknown>;
type Manifest={id:string;object_key:string;kind:string;size:number};
export type RecoveryData={titles:TitleRow[];episodes:EpisodeRow[];assets:Manifest[]};
export type RecoveryRow={id:string;owner_id:string;filename:string;payload:string;created_at:number;expires_at:number;applied_at:number;apply_token:string;result:string};
export type RecoveryPlan={titles:TitleRow[];episodes:EpisodeRow[];kept:number;warnings:Record<string,string[]>};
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
 const backup=object(parsed,'backup');if(backup.format!=='ahsan-stream-backup'||backup.version!==1)throw new HttpError('This is not a supported Ahsan Stream backup.');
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
  database().prepare('SELECT id FROM titles WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(data.titles.map(t=>t.id))),
  database().prepare('SELECT id,title_id FROM episodes WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(data.episodes.map(e=>e.id))),
  database().prepare("SELECT id,object_key,kind,size FROM assets WHERE status='ready' AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...refs]))
 ]);
 const existing=new Set(results[0].results.map(r=>String(r.id))),titles=data.titles.filter(t=>!existing.has(t.id)).map(t=>({...t,status:'draft',updated_at:now()})),wanted=new Set(titles.map(t=>t.id)),episodes=data.episodes.filter(e=>wanted.has(e.title_id)).map(e=>({...e})),episodeIds=new Set(episodes.map(e=>e.id));
 if(results[1].results.some(e=>episodeIds.has(String(e.id))))throw new HttpError('An episode ID is already used by another title. Recover this backup on isolated storage.',409);
 const manifest=new Map(data.assets.map(a=>[a.id,a])),available=new Map(results[2].results.map(a=>[String(a.id),a])),warnings:Record<string,string[]>=Object.create(null);
 function warn(titleId:string,message:string){const list=warnings[titleId]||[];if(!list.includes(message))list.push(message);warnings[titleId]=list;}
 for(const record of [...titles,...episodes]){
  const parent='title_id' in record?record.title_id:record.id;
  for(const key of ['poster_asset','video_asset','subtitle_asset'] as const){if(!(key in record))continue;const item=record as TitleRow,ref=item[key];if(!ref)continue;const expected=manifest.get(ref),current=available.get(ref),kind=key.split('_')[0];if(!expected||!current||expected.kind!==kind||current.kind!==kind||expected.object_key!==current.object_key||expected.size!==current.size){item[key]=null;warn(parent,`A ${kind} file needs uploading and selecting again.`);}}
  for(const key of ['poster_url','video_url'] as const){if(!(key in record))continue;const item=record as TitleRow,link=item[key];if(link?.startsWith('/assets/')){const ref=link.slice('/assets/'.length),current=available.get(ref),expected=manifest.get(ref),kind=key.split('_')[0];if(!current||!expected||current.kind!==kind||expected.object_key!==current.object_key||expected.size!==current.size){item[key]=null;warn(parent,`A ${kind} link needs selecting again.`);}}}
  if('title_id' in record&& !record.video_asset&&!record.video_url)warn(parent,'At least one episode needs a video before publishing.');
 }
 for(const t of titles){if(t.type==='movie'&&!t.video_asset&&!t.video_url)warn(t.id,'This movie needs a video before publishing.');if(t.type==='series'&&!episodes.some(e=>e.title_id===t.id))warn(t.id,'This series needs episodes before publishing.');}
 return {titles,episodes,kept:existing.size,warnings};
}
export async function stageRecovery(user:ChatGPTUser,filename:string,data:RecoveryData){
 const key=crypto.randomUUID(),time=now(),plan=await planRecovery(data);
 await database().batch([database().prepare('DELETE FROM catalog_recoveries WHERE expires_at<?').bind(time),database().prepare('INSERT INTO catalog_recoveries (id,owner_id,filename,payload,created_at,expires_at) VALUES (?,?,?,?,?,?)').bind(key,user.userId,filename.slice(0,120),JSON.stringify(data),time,time+PREVIEW_LIFETIME)]);
 // Keep only the three most recent temporary previews for this owner.
 await database().prepare('DELETE FROM catalog_recoveries WHERE owner_id=? AND id NOT IN (SELECT id FROM catalog_recoveries WHERE owner_id=? ORDER BY created_at DESC,rowid DESC LIMIT 3)').bind(user.userId,user.userId).run();
 return {id:key,plan};
}
export const recoveryRow=(key:string,userId:string)=>row<RecoveryRow>('SELECT * FROM catalog_recoveries WHERE id=? AND owner_id=?',key,userId);
export async function applyRecovery(user:ChatGPTUser,key:string){
 const job=await recoveryRow(key,user.userId);if(!job)throw new HttpError('Preview not found. Choose your backup again.',404);if(job.applied_at)return JSON.parse(job.result) as {titles:number;episodes:number;kept:number};if(job.expires_at<=now())throw new HttpError('This preview expired. Choose your backup again.',410);
 const plan=await planRecovery(JSON.parse(job.payload) as RecoveryData);if(!plan.titles.length){const saved=await recoveryRow(key,user.userId);if(saved?.applied_at)return JSON.parse(saved.result) as {titles:number;episodes:number;kept:number};throw new HttpError('There are no missing titles to recover. Existing titles are kept.');}
 const token=crypto.randomUUID(),time=now(),result={titles:plan.titles.length,episodes:plan.episodes.length,kept:plan.kept};
 const guard="EXISTS (SELECT 1 FROM catalog_recoveries WHERE id=? AND owner_id=? AND apply_token=?)";
 const insert=(table:string,columns:readonly string[],records:unknown[])=>database().prepare(`INSERT INTO ${table} (${columns.join(',')}) SELECT ${columns.map(column=>`json_extract(r.value,'$.${column}')`).join(',')} FROM json_each(?) AS r WHERE ${guard}`).bind(JSON.stringify(records),key,user.userId,token);
 let results:D1Result[];try{results=await database().batch([
  database().prepare("UPDATE catalog_recoveries SET applied_at=?,apply_token=?,payload='',result=? WHERE id=? AND owner_id=? AND applied_at=0 AND expires_at>?").bind(time,token,JSON.stringify(result),key,user.userId,time),
  insert('titles',titleColumns,plan.titles),insert('episodes',episodeColumns,plan.episodes),
  database().prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,'catalog.recover',?,?,? WHERE ${guard}`).bind(crypto.randomUUID(),user.userId,user.email,key,JSON.stringify(result),time,key,user.userId,token)
 ]);}catch(error){if(String(error).includes('SQLITE_CONSTRAINT'))throw new HttpError('The catalog changed during recovery. Preview your backup again; existing records were kept.',409);throw error;}
 if(!results[0].meta.changes){const saved=await recoveryRow(key,user.userId);if(saved?.applied_at)return JSON.parse(saved.result) as typeof result;throw new HttpError('This preview changed. Choose your backup again.',409);}
 return result;
}
