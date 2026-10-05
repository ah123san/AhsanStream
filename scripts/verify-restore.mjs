// Restore exercise using fresh, isolated local D1/R2 and simulated identities.
// No target URL, backup file or existing-state path is accepted by this script.
import assert from 'node:assert/strict';
import { createHash,randomUUID } from 'node:crypto';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';

if(process.argv.length!==2)throw new Error('This exercise accepts no live URL, backup or storage path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const TABLES=['assets','settings','members','profiles','titles','episodes','library_items','watch_progress','support_tickets','support_messages','audit_events','catalog_backups','billing_orders','billing_events'];
const identity=(id,email)=>({'oai-authenticated-user-id':`restore-fixture-${id}`,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com');
const VIEWER=identity('viewer','restore-viewer@example.test');
const EDITOR=identity('editor','restore-editor@example.test');
const SUPPORT=identity('support','restore-support@example.test');
const SUSPENDED=identity('suspended','restore-suspended@example.test');
const OTHER=identity('other','restore-other@example.test');
let checks=0,source,target,report;
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-restore-exercise-'));
function check(value,message){assert.ok(value,message);checks++;}
function same(actual,expected,message){assert.deepEqual(actual,expected,message);checks++;}
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

async function request(runtime,route,{user=OWNER,method='GET',body,headers={}}={}){
 const origin=new URL(await runtime.ready);
 assert.equal(origin.hostname,'127.0.0.1');
 assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const h={Accept:'application/json',...(user||{}),...headers};
 if(method!=='GET'&&method!=='HEAD')h.Origin=origin.origin;
 const response=await fetch(new URL(route,origin),{method,body,headers:h,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const bytes=Buffer.from(await response.arrayBuffer());
 return {status:response.status,headers:response.headers,bytes,text:bytes.toString('utf8').replaceAll('<!-- -->',''),json:()=>JSON.parse(bytes.toString('utf8'))};
}
async function expect(runtime,route,status,options={}){
 const result=await request(runtime,route,options);
 same(result.status,status,`${options.method||'GET'} ${route}: ${result.text.slice(0,250)}`);
 return result;
}
const form=(runtime,route,data,user=OWNER)=>expect(runtime,route,200,{method:'POST',user,body:new URLSearchParams(data),headers:{'Content-Type':'application/x-www-form-urlencoded'}});
const json=(runtime,route,data,status=200,user=OWNER)=>expect(runtime,route,status,{method:'POST',user,body:JSON.stringify(data),headers:{'Content-Type':'application/json'}});

async function migrate(runtime){
 const db=await runtime.getD1Database('DB');
 const existing=await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
 check(!existing.results.some(row=>TABLES.includes(row.name)),'Migrations may only initialize new exercise storage.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){
  const sql=await readFile(path.join(projectRoot,'drizzle',`${entry.tag}.sql`),'utf8');
  const statements=sql.split('--> statement-breakpoint').map(statement=>statement.trim()).filter(Boolean);
  await db.batch(statements.map(statement=>db.prepare(statement)));
 }
 return db;
}
async function upload(bytes,name,kind,contentType){
 const opened=(await json(source,'/api/admin/upload',{action:'start',name,kind,size:bytes.length,contentType},201)).json();
 for(let offset=0;offset<bytes.length;offset+=opened.chunkSize){
  await expect(source,`/api/admin/upload?id=${opened.id}&part=${offset/opened.chunkSize+1}`,200,{method:'PUT',body:bytes.subarray(offset,offset+opened.chunkSize),headers:{'Content-Type':'application/octet-stream'}});
 }
 await json(source,'/api/admin/upload',{action:'complete',id:opened.id});
 return opened.id;
}
async function saveTitle(data){
 const result=(await form(source,'/api/admin/catalog',data)).json();
 return result.redirect.split('/')[2].split('?')[0];
}
async function access(user,action,value){
 const page=await expect(source,`/admin/users?q=${user['oai-authenticated-user-id']}`,200);
 const input=key=>page.text.match(new RegExp(`name="${key}"[^>]*value="([^"]+)"`))?.[1];
 await form(source,'/api/admin/members',{
  action,user_id:user['oai-authenticated-user-id'],email:user['oai-authenticated-user-email'],
  [action==='role'?'role':'status']:value,expected_role:input('expected_role'),expected_status:input('expected_status'),confirm:'yes',
 });
}
async function empty(db){
 for(const table of TABLES){
  const row=await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first();
  assert.equal(row.n,0,'Restore exercise refuses a non-empty destination.');
 }
}

// Exercise-only importer. Records come from our fixture export, target is the
// fresh runtime created below, and no production import endpoint is added.
async function restoreFixture(snapshot,media,runtime){
 const db=await runtime.getD1Database('DB');
 await empty(db);
 assert.equal(snapshot.format,'ahsan-stream-backup');assert.equal(snapshot.version,3);assert.equal(snapshot.scope,'full');
 assert.deepEqual(Object.keys(snapshot.tables).sort(),[...TABLES].sort());
 const prepared=[];
 for(const table of TABLES){
  const schema=await db.prepare(`PRAGMA table_info(${table})`).all(),columns=new Set(schema.results.map(column=>column.name));
  for(const record of snapshot.tables[table]){
   const names=Object.keys(record);
   assert.ok(names.length&&names.every(name=>columns.has(name)),'Unknown restore column.');
   const values=names.map(name=>record[name]);
   assert.ok(values.every(value=>value===null||typeof value==='string'||(typeof value==='number'&&Number.isFinite(value))),'Invalid restore value.');
   prepared.push(db.prepare(`INSERT INTO ${table} (${names.map(name=>`"${name}"`).join(',')}) VALUES (${names.map(()=>'?').join(',')})`).bind(...values));
  }
 }
 const storage=await runtime.getR2Bucket('BUCKET');
 for(const record of [...snapshot.tables.assets,...snapshot.tables.catalog_backups]){
  const file=media.get(record.object_key),object=await storage.get(record.object_key);
  assert.ok(file&&object,`Missing restored media: ${record.object_key}`);
  assert.equal(object.size,record.size,'Restored media size mismatch.');
  const bytes=Buffer.from(await object.arrayBuffer());
  assert.equal(sha256(bytes),file.sha256,'Restored media hash mismatch.');
  if(record.sha256)assert.equal(file.sha256,record.sha256,'Saved catalog-copy hash mismatch.');
 }
 // A failure in any record rolls back all restored database rows.
 await db.batch(prepared);
}
async function compareRestored(snapshot,db){
 for(const table of TABLES){
  const expected=snapshot.tables[table],columns=expected[0]?Object.keys(expected[0]):null;
  const rows=(await db.prepare(`SELECT ${columns?columns.map(name=>`"${name}"`).join(','):'*'} FROM ${table}`).all()).results;
  const normalize=data=>data.map(record=>Object.fromEntries(Object.entries(record).sort())).map(record=>JSON.stringify(record)).sort();
  same(normalize(rows),normalize(expected),`${table} records survived restore unchanged.`);
 }
 same((await db.prepare('PRAGMA foreign_key_check').all()).results,[],'Restored catalog/support relations are valid.');
 const assets=(await db.prepare('SELECT upload_id,parts FROM assets').all()).results;
 check(assets.every(asset=>asset.upload_id===null&&asset.parts==='{}'),'Completed assets do not recreate upload credentials.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM catalog_recoveries').first()).n,0,'Temporary recovery previews are not restored.');
}

try{
 console.log('Creating two isolated local stores and applying immutable migrations.');
 source=await createVerificationRuntime({persistRoot:path.join(temporary,'source/v3'),name:'restore-fixture-source'});
 target=await createVerificationRuntime({persistRoot:path.join(temporary,'destination/v3'),name:'restore-fixture-destination'});
 const sourceDB=await migrate(source),targetDB=await migrate(target);
 await sourceDB.batch([
  sourceDB.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,provider_reference,amount_minor,currency,status,created_at,updated_at,paid_at,period_start,period_end) VALUES ('restore-payment',?,'restore-request','fixture','live','restore-reference',100000,'PKR','paid',1,1,1,1,2)").bind(VIEWER['oai-authenticated-user-id']),
  sourceDB.prepare("INSERT INTO billing_events (id,provider,environment,event_id,order_id,kind,fingerprint,applied,received_at) VALUES ('restore-event','fixture','live','restore-provider-event','restore-payment','paid','fixture-fingerprint',1,1)")
 ]);
 await expect(source,'/admin',200);
 for(const user of [VIEWER,EDITOR,SUPPORT,SUSPENDED,OTHER])await expect(source,'/profile',200,{user});
 await access(EDITOR,'role','editor');await access(SUPPORT,'role','support');
 const trailer=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4'));
 const video=await upload(trailer,'restore-movie.mp4','video','video/mp4');
 const privateVideo=await upload(trailer,'restore-private-draft.mp4','video','video/mp4');
 const poster=await upload(await readFile(path.join(projectRoot,'public/images/sintel.jpg')),'restore-poster.png','poster','image/png');
 const subtitle=await upload(Buffer.from('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nRestore exercise subtitle\n'),'restore-captions.vtt','subtitle','text/vtt');
 const common={type:'movie',year:2026,description:'Isolated restore fixture.',genres:'Drama',language:'English',duration:'52 sec',status:'published',video_asset:video,poster_asset:poster,subtitle_asset:subtitle,subtitle_language:'en',rights_notes:'PRIVATE RESTORE FIXTURE NOTES'};
 const movie=await saveTitle({...common,title:'Restore Movie'});
 const draft=await saveTitle({...common,title:'Restore Draft',status:'draft',video_asset:privateVideo});
 const series=await saveTitle({...common,type:'series',title:'Restore Series',status:'draft',video_asset:''});
 await form(source,'/api/admin/episodes',{title_id:series,title:'Recovered episode',season:1,number:1,duration:'52 sec',video_asset:video,subtitle_asset:subtitle});
 await saveTitle({...common,id:series,type:'series',title:'Restore Series',video_asset:''});
 const episode=(await sourceDB.prepare('SELECT id FROM episodes WHERE title_id=?').bind(series).first()).id;
 await form(source,'/api/account/profile',{display_name:'Restored Viewer',avatar_color:'blue',avatar_style:'star'},VIEWER);
 await form(source,'/api/account/preferences',{section:'display',language:'en',theme:'light',textSize:'large',contrast:'high',cardSize:'compact',reduceMotion:'yes'},VIEWER);
 await form(source,'/api/account/preferences',{section:'playback',playbackSpeed:'1.5',volume:'35',subtitleSize:'large',subtitles:'yes',keyboardShortcuts:'yes',autoNext:'yes'},VIEWER);
 await form(source,'/api/library',{title_id:movie,action:'add'},VIEWER);
 await json(source,'/api/progress',{titleId:movie,position:18,duration:52},200,VIEWER);
 await json(source,'/api/progress',{titleId:series,episodeId:episode,position:12,duration:52},200,VIEWER);
 const ticket=(await form(source,'/api/support',{category:'playback',subject:'Restore fixture issue',message:'Keep this private support conversation.',title_id:movie},VIEWER)).json().redirect.split('/')[2].split('?')[0];
 await form(source,'/api/admin/support',{ticket_id:ticket,status:'resolved',message:'Restored staff reply.'},SUPPORT);
 await form(source,'/api/support',{action:'reply',ticket_id:ticket,message:'Restored viewer reply.'},VIEWER);
 await access(SUSPENDED,'status','suspended');
 await form(source,'/api/admin/operations',{site_notice:'Local restore exercise announcement'});
 const incomplete=(await json(source,'/api/admin/upload',{action:'start',name:'unfinished.mp4',kind:'video',size:trailer.length,contentType:'video/mp4'},201)).json().id;
 const copy=randomUUID();await form(source,'/api/admin/backups',{action:'create',request_id:copy});
 await form(source,'/api/admin/backups',{action:'preview',id:copy});
 const pending=randomUUID();
 await sourceDB.prepare("INSERT INTO catalog_backups (id,owner_id,object_key,filename,status,created_at) VALUES (?,?,?,'pending.json','creating',?)").bind(pending,OWNER['oai-authenticated-user-id'],`catalog-backups/${pending}.json`,Math.floor(Date.now()/1000)).run();

 console.log('Exporting full fixture records and separate media/copy bytes.');
 const exported=await expect(source,'/api/admin/backup?scope=full&confirm=yes',200),snapshot=exported.json();
 check(snapshot.tables.catalog_backups?.some(record=>record.id===copy),'Full backup must include saved catalog-copy metadata.');
 same(snapshot.savedCatalogCopiesIncluded,true);same(snapshot.temporaryRecoveryPreviewsIncluded,false);same(snapshot.incompleteCatalogCopiesIncluded,false);
 same(snapshot.tables.catalog_backups.length,1,'Only ready catalog copies are exported.');
 check(!snapshot.tables.assets.some(asset=>asset.id===incomplete),'Incomplete uploads are excluded.');
 check(!('catalog_recoveries' in snapshot.tables),'Temporary preview payload/tokens are excluded.');
 check(!exported.text.includes('upload_id')&&!exported.text.includes('apply_token')&&!exported.text.includes(pending),'Upload credentials and interrupted copy records are excluded.');
 check(exported.headers.get('cache-control').includes('no-store'),'Full export stays private and uncached.');
 const catalog=(await expect(source,'/api/admin/backup',200)).json();
 check(!('members' in catalog.tables)&&!('catalog_backups' in catalog.tables),'Catalog export remains free of account and saved-copy records.');
 const media=new Map();
 for(const record of [...snapshot.tables.assets,...snapshot.tables.catalog_backups]){
  const download=await expect(source,record.kind?`/assets/${record.id}?download=1`:`/api/admin/backups?id=${record.id}`,200);
  same(download.bytes.length,record.size,'Downloaded file matches exported metadata.');
  const original=await (await source.getR2Bucket('BUCKET')).get(record.object_key);
  same(sha256(download.bytes),sha256(Buffer.from(await original.arrayBuffer())),'Owner download matches stored source bytes.');
  media.set(record.object_key,{bytes:download.bytes,sha256:sha256(download.bytes),httpMetadata:original.httpMetadata});
 }
 same(media.size,5,'Four media objects and one saved catalog-copy JSON are copied separately.');
 const sourceCounts=Object.fromEntries(await Promise.all(TABLES.map(async table=>[table,(await sourceDB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n])));

 console.log('Rejecting missing/corrupt media and checking transaction rollback.');
 await assert.rejects(()=>restoreFixture(snapshot,media,target),/Missing restored media/);checks++;
 await empty(targetDB);checks++;
 const targetStorage=await target.getR2Bucket('BUCKET'),firstKey=media.keys().next().value;
 for(const [key,file] of media){
  const bytes=Buffer.from(file.bytes);if(key===firstKey)bytes[bytes.length-1]^=1;
  await targetStorage.put(key,bytes,{httpMetadata:file.httpMetadata});
 }
 await assert.rejects(()=>restoreFixture(snapshot,media,target),/hash mismatch/);checks++;
 await empty(targetDB);checks++;
 await targetStorage.put(firstKey,media.get(firstKey).bytes,{httpMetadata:media.get(firstKey).httpMetadata});
 const invalid=structuredClone(snapshot);invalid.tables.titles[0].video_asset='missing-restore-fixture-asset';
 await assert.rejects(()=>restoreFixture(invalid,media,target),/FOREIGN KEY constraint failed/);checks++;
 await empty(targetDB);checks++;
 const unknown=structuredClone(snapshot);unknown.tables.profiles[0].unexpected_column='invalid';
 await assert.rejects(()=>restoreFixture(unknown,media,target),/Unknown restore column/);checks++;
 await empty(targetDB);checks++;

 await restoreFixture(snapshot,media,target);
 await compareRestored(snapshot,targetDB);
 await assert.rejects(()=>restoreFixture(snapshot,media,target),/non-empty destination/);checks++;
 for(const [key,file] of media){
  const restored=await targetStorage.get(key);
  same(sha256(Buffer.from(await restored.arrayBuffer())),file.sha256,'Restored object bytes match source.');
 }
 console.log('Verifying restored catalog, settings, history, permissions and support.');
 check((await expect(target,'/title/'+movie,200,{user:null})).text.includes('Restore Movie'),'Published movie is available.');
 const watch=await expect(target,'/watch/'+movie,200,{user:VIEWER});
 check(watch.text.includes('data-resume-at="18"')&&watch.text.includes('data-speed="1.5"'),'Playback position and saved speed survived.');
 check(watch.text.includes('data-theme="light"')&&watch.text.includes('data-contrast="high"'),'Appearance settings survived.');
 check((await expect(target,`/watch/${series}?episode=${episode}`,200,{user:VIEWER})).text.includes('data-resume-at="12"'),'Episode progress survived.');
 await expect(target,'/watch/'+draft,404,{user:VIEWER});await expect(target,'/watch/'+draft,200,{user:EDITOR});
 await expect(target,'/assets/'+privateVideo,404,{user:VIEWER});await expect(target,'/assets/'+privateVideo,200,{user:EDITOR});
 const ranged=await expect(target,'/assets/'+video,206,{user:VIEWER,headers:{Range:'bytes=0-31'}});
 same(ranged.bytes,trailer.subarray(0,32),'Restored MP4 range reads match.');
 check((await expect(target,'/assets/'+subtitle,200,{user:VIEWER})).text.includes('Restore exercise subtitle'),'Captions survived.');
 check((await expect(target,'/profile',200,{user:VIEWER})).text.includes('Restored Viewer'),'Profile name survived.');
 check((await expect(target,'/api/library',200,{user:VIEWER})).text.includes(movie),'Saved list survived.');
 check(!(await expect(target,'/api/library',200,{user:OTHER})).text.includes(movie),'Saved lists remain isolated.');
 await expect(target,'/admin/users',200);await expect(target,'/admin',200,{user:EDITOR});
 await expect(target,'/admin/users',404,{user:EDITOR});await expect(target,'/admin',404,{user:VIEWER});
 const clone=identity('owner-clone',OWNER['oai-authenticated-user-email']);
 await expect(target,'/admin',404,{user:clone});
 await expect(target,'/api/admin/backup?scope=full&confirm=yes',403,{user:EDITOR});
 await expect(target,'/api/admin/backups?id='+copy,403,{user:VIEWER});
 same((await expect(target,'/watch/'+movie,307,{user:SUSPENDED})).headers.get('location'),'/account-restricted');
 await expect(target,'/assets/'+video,403,{user:SUSPENDED});await expect(target,'/api/account/export',200,{user:SUSPENDED});
 const conversation=await expect(target,'/support/'+ticket,200,{user:VIEWER});
 check(conversation.text.includes('Restored staff reply.')&&conversation.text.includes('Restored viewer reply.'),'Support replies survived.');
 await expect(target,'/support/'+ticket,404,{user:OTHER});await expect(target,'/admin/support/'+ticket,200,{user:SUPPORT});
 await expect(target,'/admin/media',404,{user:SUPPORT});
 check((await expect(target,'/',200,{user:null})).text.includes('Local restore exercise announcement'),'Website announcement survived.');
 check((await expect(target,'/admin/backups',200)).text.includes('1 of 10'),'Saved catalog-copy listing survived.');
 const stored=await expect(target,'/api/admin/backups?id='+copy,200);
 same(sha256(stored.bytes),snapshot.tables.catalog_backups[0].sha256,'Saved copy download/integrity survived.');
 const preview=(await form(target,'/api/admin/backups',{action:'preview',id:copy})).json();
 await expect(target,preview.redirect,200);
 check((await expect(target,'/admin/activity',200)).text.includes('backup · save'),'Historical admin activity survived.');
 const after=Object.fromEntries(await Promise.all(TABLES.map(async table=>[table,(await sourceDB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n])));
 same(after,sourceCounts,'Destination tests do not mutate source storage.');
 report=`PASS: ${checks} isolated restore checks; ${TABLES.length} exported tables, ${snapshot.tables.titles.length} titles, ${snapshot.tables.episodes.length} episode, ${media.size} R2 objects. Browser decoding and cross-host authentication mapping are not tested.`;
}finally{
 const cleanup=await Promise.allSettled([source?.dispose(),target?.dispose()]);
 const errors=cleanup.filter(result=>result.status==='rejected').map(result=>result.reason);
 if(errors.length)throw new AggregateError(errors,'Could not dispose the isolated verification runtimes.');
 await rm(temporary,{recursive:true,force:true});
}
console.log(report);
