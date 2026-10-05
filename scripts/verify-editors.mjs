// Stale forms and simultaneous staff edits on fresh disposable local D1/R2.
// No production URL, account, backup or pre-existing state path is accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Editor verification accepts no target or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'editor-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),EDITOR=identity('editor','editor-fixture@example.test'),VIEWER=identity('viewer','editor-viewer@example.test'),SUPPORT=identity('support','editor-support@example.test'),SUSPENDED=identity('suspended','editor-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-editors-'));
let runtime,db,storage,checks=0,sequence=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,{user=OWNER,method='GET',data,native=false,origin:sourceOrigin}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};
 if(method!=='GET'){headers.Origin=sourceOrigin||origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function get(route,user=OWNER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(route,data,{status=200,...options}={}){const result=await request(route,{...options,method:'POST',data});same(result.status,status,route);return result;}
async function stored(table,id){return db.prepare('SELECT * FROM '+table+' WHERE id=?').bind(id).first();}
async function events(action,id){return (await db.prepare('SELECT COUNT(*) AS n FROM audit_events WHERE action=? AND target_id=?').bind(action,id).first()).n;}
function formVersion(html,id){
 const body=id?html.match(new RegExp('<form\\b[^>]*id="'+id+'"[^>]*>([\\s\\S]*?)<\\/form>'))?.[1]:html;
 check(body,'The expected editor form renders.');
 const version=body.match(/name="editor_version"[^>]*value="([a-f0-9]{64})"/)?.[1];
 check(version,'An existing record carries a server-generated version token.');return version;
}
const titleData=(record,changes={})=>({id:record.id,action:'save',title:record.title,type:record.type,year:String(record.year),duration:record.duration,description:record.description,genres:JSON.parse(record.genres).join(', '),language:record.language,status:record.status,poster_asset:record.poster_asset||'',poster_url:record.poster_url||'',video_asset:record.video_asset||'',video_url:record.video_url||'',subtitle_asset:record.subtitle_asset||'',subtitle_language:record.subtitle_language,creator:record.creator,age_rating:record.age_rating,rights_notes:record.rights_notes,...changes});
const episodeData=(record,changes={})=>({id:record.id,action:'save',title_id:record.title_id,season:String(record.season),number:String(record.number),title:record.title,duration:record.duration,description:record.description,video_asset:record.video_asset||'',video_url:record.video_url||'',subtitle_asset:record.subtitle_asset||'',subtitle_language:record.subtitle_language,...changes});
async function seed(type='movie',count=0){
 const id='editor-title-'+(++sequence);
 await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_asset,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,'Private fixture '+id,type,2026,'52 sec','Private fixture & <text>.','["Fixture"]','English','draft',type==='movie'?'editor-video':null,2000000000,2000000000).run();
 for(let number=1;number<=count;number++)await db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration,description,video_asset) VALUES (?,?,?,?,?,?,?,?)').bind(id+'-e'+number,id,1,number,'Episode '+number,'52 sec','Private episode.','editor-video').run();
 return stored('titles',id);
}
async function addHistory(title,episode=''){
 await db.batch([db.prepare('INSERT OR IGNORE INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(VIEWER['oai-authenticated-user-id'],title.id,2000000000),db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(VIEWER['oai-authenticated-user-id'],title.id,episode,12,52,2000000000)]);
}
async function snapshot(){
 const tables=['titles','episodes','assets','members','profiles','settings','library_items','watch_progress','audit_events','support_tickets','support_messages','catalog_recoveries','catalog_backups'];
 const results=await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')));
 return Object.fromEntries(tables.map((table,index)=>[table,results[index].results]));
}
async function conflict(route,data,{native=false,...options}={}){
 const before=await snapshot(),result=await post(route,data,{status:409,native,...options});
 check(result.text.includes('changed since you opened'),'A stale form explains why it was rejected.');
 check(result.text.includes('Keep a copy of your edits'),'The message explains how to preserve unsaved edits.');
 check(/\bno-store\b/.test(result.headers.get('Cache-Control')||''),'Conflict responses cannot be cached.');
 same(await snapshot(),before,'Rejected stale edits preserve catalog, files, members, settings, history and audits.');
 return result;
}
async function actualGuards(){
 const context=vm.createContext({crypto:webcrypto,URL,TextEncoder,FormData,Date,database:()=>db,now:()=>Math.floor(Date.now()/1000)});
 for(const file of ['lib/server/authorization.ts','lib/server/write-access.ts','lib/server/editor-version.ts','lib/server/publication.ts']){
  const source=await readFile(path.join(projectRoot,file),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s*\{[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(compiled,context,{filename:file});
 }
 return vm.runInContext('({publicationAudit})',context);
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-editor-fixture'});db=await runtime.getD1Database('DB');storage=await runtime.getR2Bucket('BUCKET');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only a fresh store is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 await get('/admin');for(const user of [EDITOR,VIEWER,SUPPORT,SUSPENDED])await get('/profile',user);
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='editor',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 const bytes=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4'));
 await storage.put('editor/video',bytes,{httpMetadata:{contentType:'video/mp4'}});
 await db.prepare('INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind('editor-video',OWNER['oai-authenticated-user-id'],'editor/video','fixture.mp4','video','video/mp4',bytes.length,'ready',2000000000).run();
 console.log('Checking stale title forms, fresh saves and private metadata changes.');
 const movie=await seed(),old=formVersion(await get('/admin/'+movie.id),'title-form');
 check(!(await get('/admin/new')).includes('name="editor_version"'),'New-title forms do not pretend to compare a saved record.');
 await post('/api/admin/catalog',titleData(movie,{editor_version:old,title:'Saved by another editor',description:'Latest complete description.',age_rating:'13+',rights_notes:'Private source note',poster_url:'https://images.example.test/latest.jpg'}),{user:EDITOR});
 const latest=await stored('titles',movie.id);same(latest.title,'Saved by another editor','The successful edit is stored.');same(latest.age_rating,'13+','The rating update is part of the same transaction.');
 await addHistory(latest);
 await conflict('/api/admin/catalog',titleData(movie,{editor_version:old,title:'Old browser overwrite'}));
 await conflict('/api/admin/catalog',titleData(movie,{editor_version:old,title:'Native old browser overwrite'}),{native:true});
 const fresh=formVersion(await get('/admin/'+movie.id),'title-form');check(fresh!==old,'A refreshed editor compares the latest complete record.');
 await post('/api/admin/catalog',titleData(latest,{editor_version:fresh,title:'Reviewed latest changes'}));same((await stored('titles',movie.id)).rights_notes,'Private source note','A reviewed fresh save preserves unchanged private notes.');
 const afterFresh=await stored('titles',movie.id),audit=await events('catalog.update',movie.id);
 for(const bad of ['',old.toUpperCase(),'bad-token','0'.repeat(63)]){
  const before=await snapshot();await post('/api/admin/catalog',titleData(afterFresh,{editor_version:bad}),{status:400});same(await snapshot(),before,'Malformed comparison tokens cannot change data.');
 }
 same(await events('catalog.update',movie.id),audit,'Rejected tokens cannot add success audits.');
 const other=await seed(),otherVersion=formVersion(await get('/admin/'+other.id),'title-form');
 await conflict('/api/admin/catalog',titleData(afterFresh,{editor_version:otherVersion}));
 const fixedTime=await seed(),fixedVersion=formVersion(await get('/admin/'+fixedTime.id),'title-form');
 await db.prepare("UPDATE titles SET rights_notes='Changed without a different timestamp',poster_url='' WHERE id=?").bind(fixedTime.id).run();
 same((await stored('titles',fixedTime.id)).updated_at,fixedTime.updated_at,'The fixture changes metadata within the same timestamp.');
 await conflict('/api/admin/catalog',titleData(fixedTime,{editor_version:fixedVersion}));
 console.log('Checking episode forms, native context and stale deletion confirmation.');
 const series=await seed('series',3),episode=await stored('episodes',series.id+'-e2'),returnTo='/admin/'+series.id+'?season=1&ep_page=1';
 const seriesPage=await get('/admin/'+series.id+'?episode='+episode.id),episodeVersion=formVersion(seriesPage,'episode-form');
 check(!(/<form\b[^>]*id="episode-form"[^>]*>([\s\S]*?)<\/form>/.exec(await get('/admin/'+series.id))[1]).includes('name="editor_version"'),'Add-episode forms have no saved-record token.');
 await addHistory(series,episode.id);
 await post('/api/admin/episodes',episodeData(episode,{editor_version:episodeVersion,title:'Episode from second editor',description:'Keep this new description.',duration:'54 sec',return_to:returnTo}),{user:EDITOR});
 const latestEpisode=await stored('episodes',episode.id);
 await conflict('/api/admin/episodes',episodeData(episode,{editor_version:episodeVersion,title:'Old episode overwrite',return_to:returnTo}));
 const nativeEpisode=await conflict('/api/admin/episodes',episodeData(episode,{editor_version:episodeVersion,return_to:returnTo}),{native:true});
 check(nativeEpisode.text.includes('href="'+returnTo.replace('&ep_page=1','').replaceAll('&','&amp;')+'"'),'Native conflict retains its season and canonical first-page return link.');
 const episodeDeleteToken=formVersion(await get('/admin/'+series.id+'/delete?episode='+episode.id));
 await db.prepare("UPDATE episodes SET subtitle_language='ur' WHERE id=?").bind(episode.id).run();
 await conflict('/api/admin/episodes',{title_id:series.id,id:episode.id,action:'delete',confirm:'yes',editor_version:episodeDeleteToken,return_to:returnTo});
 const freshEpisode=formVersion(await get('/admin/'+series.id+'?episode='+episode.id),'episode-form');
 await post('/api/admin/episodes',episodeData(await stored('episodes',episode.id),{editor_version:freshEpisode,title:'Fresh reviewed episode',return_to:returnTo}));
 check((await stored('episodes',episode.id)).title==='Fresh reviewed episode','A fresh episode editor can still save.');
 const deleteTitleToken=formVersion(await get('/admin/'+series.id+'/delete'));
 await db.prepare("UPDATE titles SET description='New series description' WHERE id=?").bind(series.id).run();
 await conflict('/api/admin/catalog',{id:series.id,action:'delete',confirm:'yes',editor_version:deleteTitleToken});
 const deleteFresh=formVersion(await get('/admin/'+series.id+'/delete'));
 await post('/api/admin/catalog',{id:series.id,action:'delete',confirm:'yes',editor_version:deleteFresh},{native:true,status:303});
 same(await stored('titles',series.id),null,'Confirmed fresh removal deletes the series.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM episodes WHERE title_id=?').bind(series.id).first()).n,0,'Series removal cascades through its episodes and reports success.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM watch_progress WHERE title_id=?').bind(series.id).first()).n,0,'Confirmed title removal clears its watch progress.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE title_id=?').bind(series.id).first()).n,0,'Confirmed title removal clears its saved-list entry.');
 check(await storage.head('editor/video'),'Removing a catalog entry preserves uploaded media bytes.');
 same(await events('catalog.delete',series.id),1,'Confirmed cascade removal writes one success audit.');
 console.log('Checking same-token concurrent edits and save/removal races.');
 for(let round=0;round<4;round++){
  const title=await seed(),version=formVersion(await get('/admin/'+title.id),'title-form');
  const responses=await Promise.all(['A','B'].map((name,index)=>request('/api/admin/catalog',{method:'POST',user:index?EDITOR:OWNER,data:titleData(title,{editor_version:version,title:'Winner '+name,description:'Complete '+name,rights_notes:'Source '+name})})));
  same(responses.map(result=>result.status).sort(),[200,409],'Only one staff edit can use the same saved title version.');
  const saved=await stored('titles',title.id),name=saved.title.slice(-1);same([saved.description,saved.rights_notes],['Complete '+name,'Source '+name],'The stored result is one complete payload, not mixed fields.');same(await events('catalog.update',title.id),1,'Only the winning concurrent save is audited.');
  const parent=await seed('series',2),item=await stored('episodes',parent.id+'-e1'),token=formVersion(await get('/admin/'+parent.id+'?episode='+item.id),'episode-form');
  const edits=await Promise.all(['A','B'].map((name,index)=>request('/api/admin/episodes',{method:'POST',user:index?EDITOR:OWNER,data:episodeData(item,{editor_version:token,title:'Episode winner '+name,description:'Description '+name,duration:'Duration '+name})})));
  same(edits.map(result=>result.status).sort(),[200,409],'Only one episode edit can use the same saved version.');
  const savedItem=await stored('episodes',item.id),winner=savedItem.title.slice(-1);same([savedItem.description,savedItem.duration],['Description '+winner,'Duration '+winner],'Concurrent episode fields remain a single complete save.');same(await events('episode.update',item.id),1,'Only the winning episode edit is audited.');
  const target=await seed('series',2);await addHistory(target,target.id+'-e1');const deleteToken=formVersion(await get('/admin/'+target.id+'/delete'));
  const race=await Promise.all([request('/api/admin/catalog',{method:'POST',data:titleData(target,{editor_version:deleteToken,title:'Saved instead of removed'})}),request('/api/admin/catalog',{method:'POST',user:EDITOR,data:{id:target.id,action:'delete',confirm:'yes',editor_version:deleteToken}})]);
  same(race.filter(result=>result.status===200).length,1,'Only one same-version save or deletion succeeds.');
  check(race.every(result=>[200,404,409].includes(result.status)),'The losing save/removal gets a bounded conflict or missing-record response.');
  const retained=await stored('titles',target.id),history=(await db.prepare('SELECT COUNT(*) AS n FROM watch_progress WHERE title_id=?').bind(target.id).first()).n,library=(await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE title_id=?').bind(target.id).first()).n;
  if(retained){same(retained.title,'Saved instead of removed','A losing deletion cannot undo a winning save.');same([history,library],[1,1],'A losing deletion cannot remove viewer data.');}
  else same([history,library],[0,0],'A successful removal leaves no orphan viewer data.');
  same(await events('catalog.update',target.id)+await events('catalog.delete',target.id),1,'The race writes one successful audit.');
 }
 console.log('Injecting record changes between preflight and the atomic guarded write.');
 const {publicationAudit}=await actualGuards(),user={userId:OWNER['oai-authenticated-user-id'],email:OWNER['oai-authenticated-user-email']};
 const guardedTitle=await seed(),initialTitle=await stored('titles',guardedTitle.id);
 for(const [column,value] of [['title','Changed title'],['type','series'],['year',2025],['duration','Changed duration'],['description','Changed description'],['genres','["Changed"]'],['language','Urdu'],['status','published'],['poster_asset','editor-video'],['poster_url',''],['video_asset',null],['video_url','https://videos.example.test/new.mp4'],['subtitle_asset','editor-video'],['subtitle_language','ur'],['creator','Changed studio'],['age_rating','18+'],['rights_notes','Private edit'],['created_at',2000000001],['updated_at',2000000001]]){
  const before=await stored('titles',guardedTitle.id),event=publicationAudit(user,'catalog.update',guardedTitle.id,{}, {titleState:before});
  await db.prepare('UPDATE titles SET '+column+'=? WHERE id=?').bind(value,guardedTitle.id).run();
  const changed=await stored('titles',guardedTitle.id),result=await db.batch([event.statement,db.prepare('UPDATE titles SET description=? WHERE id=? AND '+event.guard).bind('Must not overwrite',guardedTitle.id,event.eventId)]);
  same([result[0].meta.changes,result[1].meta.changes],[0,0],'An atomic title guard rejects a concurrent change to '+column+'.');
  same(await stored('titles',guardedTitle.id),changed,'The guard preserves the newer complete title record.');
  await db.prepare('UPDATE titles SET '+column+'=? WHERE id=?').bind(initialTitle[column],guardedTitle.id).run();
 }
 same(await events('catalog.update',guardedTitle.id),0,'Rejected atomic title guards have no success audits.');
 const guardedSeries=await seed('series',2),guardedEpisode=await stored('episodes',guardedSeries.id+'-e1');
 for(const [column,value] of [['season',2],['number',7],['title','Concurrent title'],['duration','45 sec'],['description','Concurrent description'],['video_asset',null],['video_url',''],['subtitle_asset','editor-video'],['subtitle_language','ur']]){
  const before=await stored('episodes',guardedEpisode.id),event=publicationAudit(user,'episode.update',guardedEpisode.id,{}, {episodeState:before});
  await db.prepare('UPDATE episodes SET '+column+'=? WHERE id=?').bind(value,guardedEpisode.id).run();
  const changed=await stored('episodes',guardedEpisode.id),result=await db.batch([event.statement,db.prepare('UPDATE episodes SET description=? WHERE id=? AND '+event.guard).bind('Must not overwrite',guardedEpisode.id,event.eventId)]);
  same([result[0].meta.changes,result[1].meta.changes],[0,0],'An atomic episode guard rejects a concurrent change to '+column+'.');
  same(await stored('episodes',guardedEpisode.id),changed,'The guard preserves the newer complete episode record.');
  await db.prepare('UPDATE episodes SET '+column+'=? WHERE id=?').bind(guardedEpisode[column],guardedEpisode.id).run();
 }
 same(await events('episode.update',guardedEpisode.id),0,'Rejected atomic episode guards have no success audits.');
 console.log('Checking older API compatibility and unchanged server authorization.');
 await post('/api/admin/catalog',titleData(await stored('titles',guardedTitle.id),{title:'Older API save'}));same((await stored('titles',guardedTitle.id)).title,'Older API save','Older clients without a form token remain compatible.');
 const protectedBefore=await snapshot(),currentVersion=formVersion(await get('/admin/'+guardedTitle.id),'title-form');
 for(const user of [VIEWER,SUPPORT,SUSPENDED])same((await request('/api/admin/catalog',{method:'POST',user,data:titleData(await stored('titles',guardedTitle.id),{editor_version:currentVersion,title:'Unauthorized'})})).status,403,'A comparison token never grants catalog permissions.');
 same((await request('/api/admin/catalog',{method:'POST',user:null,data:titleData(await stored('titles',guardedTitle.id),{editor_version:currentVersion})})).status,401,'Unauthenticated writes remain denied.');
 same((await request('/api/admin/catalog',{method:'POST',origin:'https://outside.example',data:titleData(await stored('titles',guardedTitle.id),{editor_version:currentVersion})})).status,403,'Fresh-token writes still require the same origin.');
 same(await snapshot(),protectedBefore,'Unauthorized writes preserve the entire fixture.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'No fixture references are orphaned.');
 const retainedFile=await storage.get('editor/video');same(Buffer.from(await retainedFile.arrayBuffer()),bytes,'Every rejection and catalog deletion preserves the original media bytes.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated stale-editor, atomic metadata, concurrent-save and deletion checks. Real browser layout and service load remain separate.');
