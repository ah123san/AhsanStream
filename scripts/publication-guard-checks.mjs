// Controlled faults use actual server functions and the caller's fresh local
// D1/R2 fixtures. No existing storage, production URL or user backup is accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';

export async function publicationGuardChecks({db,storage,user,videoBytes}) {
 let checks=0,sequence=0;
 const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
 const check=(value,label)=>{assert.ok(value,label);checks++;};
 const io={storage,afterBatch:null,clock:null,timers:null};
 async function load(files,exports) {
  const context=vm.createContext({crypto:webcrypto,URL,TextEncoder,Date:class extends Date{static now(){return io.clock??Date.now();}},
   setTimeout:(callback,delay)=>{if(!io.timers)return setTimeout(callback,delay);const timer={callback,delay};io.timers.set(timer,timer);return timer;},
   clearTimeout:timer=>{if(io.timers)io.timers.delete(timer);else clearTimeout(timer);},
   database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const result=await db.batch(statements);if(io.afterBatch){const hook=io.afterBatch;io.afterBatch=null;await hook();}return result;}}),
   row:async(sql,...values)=>db.prepare(sql).bind(...values).first(),
   rows:async(sql,...values)=>(await db.prepare(sql).bind(...values).all()).results,
   bucket:()=>io.storage,now:()=>Math.floor(Date.now()/1000)});
  for(const file of ['lib/server/authorization.ts','lib/server/write-access.ts',...files]){
   const source=await readFile(path.join(projectRoot,file),'utf8');
   const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
    .replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s*\{[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
   vm.runInContext(compiled,context,{filename:file});
  }
  return vm.runInContext(`({${exports.join(',')}})`,context);
 }
 const publication=await load(['lib/server/editor-version.ts','lib/server/publication.ts'],['reviewSources','requirePublishedVideos','publicationAudit']);
 const removal=await load(['lib/server/media-use.ts','lib/server/media-removal.ts'],['removeUnusedMedia']);
 const recovery=await load(['lib/server/recovery.ts'],['stageRecovery','applyRecovery']);
 async function asset(status='ready',uploadId=null){
  const id=`guard-asset-${++sequence}`,key=`guard/${id}`;
  await storage.put(key,videoBytes,{httpMetadata:{contentType:'video/mp4'}});
  await db.prepare('INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,upload_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id,user.userId,key,`${id}.mp4`,'video','video/mp4',videoBytes.length,status,uploadId,2000000000).run();return {id,key};
 }
 async function movie(id){await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,`Guard ${id}`,'movie',2026,'52 sec','Guard fixture.','["Fixture"]','English','draft',2000000000,2000000000).run();return db.prepare('SELECT * FROM titles WHERE id=?').bind(id).first();}
 const count=async(action,id)=>(await db.prepare('SELECT COUNT(*) AS n FROM audit_events WHERE action=? AND target_id=?').bind(action,id).first()).n;
 async function blockedPublication(id,event,video){
  const result=await db.batch([event.statement,db.prepare(`UPDATE titles SET status='published',video_asset=? WHERE id=? AND ${event.guard}`).bind(video,id,event.eventId)]);
  same(result[0].meta.changes,0,'Changed metadata cannot write a publication audit.');same(result[1].meta.changes,0,'The guarded title mutation is skipped.');same((await db.prepare('SELECT status FROM titles WHERE id=?').bind(id).first()).status,'draft','The existing title stays a draft.');same(await count('catalog.update',id),0,'A rejected publication has no success audit.');
 }
 console.log('Injecting metadata changes between media review and the write transaction.');
 for(const [column,value] of [['status','deleting'],['kind','poster'],['content_type','text/plain'],['size',videoBytes.length+1],['object_key','changed/object'],['upload_id','changed-upload']]){
  const file=await asset(),id=`guard-movie-${sequence}`,parent=await movie(id),review=await publication.requirePublishedVideos([{label:'Video',kind:'video',asset:file.id,url:null}]);
  const event=publication.publicationAudit(user,'catalog.update',id,{}, {review,parent});
  await db.prepare(`UPDATE assets SET ${column}=? WHERE id=?`).bind(value,file.id).run();await blockedPublication(id,event,file.id);
 }
 for(const change of ['add','source','number','parent']){
  const file=await asset(),id=`guard-series-${change}`,parent=await movie(id);await db.prepare("UPDATE titles SET type='series' WHERE id=?").bind(id).run();parent.type='series';
  const episode={id:`${id}-ep`,title_id:id,season:1,number:1,title:'Guard episode',duration:'52 sec',description:'',video_asset:file.id,video_url:null,subtitle_asset:null,subtitle_language:'en'};
  await db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration,video_asset) VALUES (?,?,?,?,?,?,?)').bind(episode.id,id,1,1,episode.title,episode.duration,file.id).run();
  const review=await publication.requirePublishedVideos([{label:'Video',kind:'video',asset:file.id,url:null}]),event=publication.publicationAudit(user,'catalog.update',id,{}, {review,parent,episodes:[episode]});
  if(change==='add')await db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration) VALUES (?,?,?,?,?,?)').bind(`${id}-added`,id,1,2,'Added without video','52 sec').run();
  if(change==='source')await db.prepare("UPDATE episodes SET video_asset=NULL,video_url='https://changed.example.test/other.mp4' WHERE id=?").bind(episode.id).run();
  if(change==='number')await db.prepare('UPDATE episodes SET number=2 WHERE id=?').bind(episode.id).run();
  if(change==='parent')await db.prepare("UPDATE titles SET type='movie' WHERE id=?").bind(id).run();
  await blockedPublication(id,event,file.id);
 }
 console.log('Injecting storage cleanup failures and retrying the removal function.');
 const failing=await asset();let deleteCalls=0;
 io.storage={head:key=>storage.head(key),delete:async()=>{deleteCalls++;throw new Error('Injected storage outage.');}};
 try{await removal.removeUnusedMedia(user,failing.id);assert.fail('Storage failure must not report success.');}catch(error){same(error.status,503,'Storage failure has a retryable response.');check(error.message.includes('Finish removal'),'Storage failure explains how to resume.');}
 same(deleteCalls,1,'Removal makes one storage attempt.');same((await db.prepare('SELECT status FROM assets WHERE id=?').bind(failing.id).first()).status,'deleting','The pending cleanup remains recorded.');check(await storage.head(failing.key),'Unconfirmed cleanup retains the object.');same(await count('media.delete',failing.id),0,'Unconfirmed cleanup writes no success audit.');
 io.storage=storage;await removal.removeUnusedMedia(user,failing.id);same(await storage.head(failing.key),null,'Retry removes the object.');same(await db.prepare('SELECT id FROM assets WHERE id=?').bind(failing.id).first(),null,'Retry removes the pending record.');same(await count('media.delete',failing.id),1,'Retry writes one successful audit.');
 const aborting=await asset('uploading','guard-upload-id');deleteCalls=0;
 io.storage={resumeMultipartUpload:()=>({abort:async()=>{throw new Error('abort: temporarily unavailable (10043)');}}),delete:async()=>{deleteCalls++;}};
 try{await removal.removeUnusedMedia(user,aborting.id);assert.fail('An unconfirmed multipart abort must not delete the object.');}catch(error){same(error.status,503,'A failed multipart abort remains retryable.');}
 same(deleteCalls,0,'A generic abort failure cannot proceed to file deletion.');check(await storage.head(aborting.key),'Failed abort retains the completed object.');same(await count('media.delete',aborting.id),0,'Failed abort has no success audit.');
 io.storage={resumeMultipartUpload:()=>({abort:async()=>{throw new Error('abort: upload does not exist (10024)');}}),delete:key=>storage.delete(key)};
 await removal.removeUnusedMedia(user,aborting.id);same(await storage.head(aborting.key),null,'An already absent multipart upload permits object cleanup.');same(await db.prepare('SELECT id FROM assets WHERE id=?').bind(aborting.id).first(),null,'An already absent multipart upload permits metadata cleanup.');same(await count('media.delete',aborting.id),1,'That retry is audited once.');
 io.storage=storage;
 console.log('Injecting a media reservation between recovery planning and confirmation.');
 const restoreFile=await asset(),template=await movie('guard-recovery-template'),restored={...template,id:'guard-recovered-draft',title:'Recovered draft guard',video_asset:restoreFile.id};
 const data={titles:[restored],episodes:[],assets:[{id:restoreFile.id,kind:'video',object_key:restoreFile.key,size:videoBytes.length}]};
 const job=await recovery.stageRecovery(user,'guard-backup.json',data);
 io.afterBatch=()=>db.prepare("UPDATE assets SET status='deleting' WHERE id=?").bind(restoreFile.id).run();
 try{await recovery.applyRecovery(user,job.id);assert.fail('Recovery must reject a stale ready-media snapshot.');}catch(error){same(error.status,409,'Recovery returns a conflict after a media reservation.');}
 same(await db.prepare('SELECT id FROM titles WHERE id=?').bind(restored.id).first(),null,'Recovery cannot attach a file being removed.');same((await db.prepare('SELECT applied_at FROM catalog_recoveries WHERE id=?').bind(job.id).first()).applied_at,0,'The rejected recovery remains unapplied.');same(await count('catalog.recover',job.id),0,'A rejected recovery writes no success audit.');
 await db.prepare("UPDATE assets SET status='ready' WHERE id=?").bind(restoreFile.id).run();await recovery.applyRecovery(user,job.id);same((await db.prepare('SELECT status,video_asset FROM titles WHERE id=?').bind(restored.id).first()),{status:'draft',video_asset:restoreFile.id},'Recovery can still complete after a fresh valid media plan.');same(await count('catalog.recover',job.id),1,'Successful recovery is audited once.');
 console.log('Injecting a storage read failure during publication.');
 const unavailable=await asset();io.storage={head:async()=>{throw new Error('Injected read outage.');}};
 const reviewed=await publication.reviewSources([{label:'Unavailable video',kind:'video',asset:unavailable.id,url:null}]);same(reviewed.items[0].state,'storage-unavailable','A storage exception is distinct from a missing file.');
 try{await publication.requirePublishedVideos([{label:'Unavailable video',kind:'video',asset:unavailable.id,url:null}]);assert.fail('Unknown storage state must not publish.');}catch(error){same(error.status,503,'Unknown storage state returns a retryable publication error.');}
 io.storage=storage;
 console.log('Checking bounded storage reads, duplicate references and the shared deadline.');
 const duplicate=await asset();let headCalls=0;
 io.storage={head:async()=>{headCalls++;return {size:videoBytes.length};}};
 const copies=await publication.reviewSources([{label:'One',kind:'video',asset:duplicate.id,url:null},{label:'Two',kind:'video',asset:duplicate.id,url:null}]);same(headCalls,1,'A shared upload is checked only once.');check(copies.items.every(item=>item.state==='ready'),'Both references receive the shared result.');
 const deadlineFiles=[];for(let i=0;i<6;i++)deadlineFiles.push(await asset());
 const late=[];let started;const firstFour=new Promise(resolve=>{started=resolve;});headCalls=0;
 io.clock=0;io.timers=new Map();io.storage={head:()=>{headCalls++;if(headCalls===4)started();return new Promise(resolve=>late.push(resolve));}};
 const waiting=publication.reviewSources(deadlineFiles.map((file,index)=>({label:`Deadline ${index}`,kind:'video',asset:file.id,url:null})));
 let deadlineTimer;try{await Promise.race([firstFour,new Promise((_,reject)=>{deadlineTimer=setTimeout(()=>reject(new Error('Fixture heads did not start.')),5000);})]);}finally{clearTimeout(deadlineTimer);}
 same(headCalls,4,'At most four storage reads start concurrently.');same(io.timers.size,4,'Every in-flight read has the shared deadline.');io.clock=12000;
 for(const timer of [...io.timers.values()])timer.callback();const timedOut=await waiting;
 check(timedOut.items.every(item=>item.state==='storage-unavailable'),'A shared deadline fails all unconfirmed reads.');same(headCalls,4,'No additional storage calls start after the deadline.');same(io.timers.size,0,'Deadline timers are cleaned up.');
 for(const resolve of late)resolve({size:videoBytes.length});await Promise.resolve();await Promise.resolve();check(timedOut.items.every(item=>item.state==='storage-unavailable'),'Late storage responses cannot erase an unconfirmed result.');
 io.clock=null;io.timers=null;io.storage=storage;
 return checks;
}
