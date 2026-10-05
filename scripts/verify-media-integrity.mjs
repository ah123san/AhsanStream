// Original upload fingerprints, immutable completions and compatible exports.
// Only a new loopback Worker/D1/R2 fixture is accepted; no external inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Media-integrity checks accept no existing state, credentials or live target.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const CHUNK_SIZE=8*1024*1024,MAX_VIDEO_SIZE=1024*1024*1024;
let checks=0;
const same=(a,b,message)=>{assert.deepEqual(a,b,message);checks++;},check=(a,message)=>{assert.ok(a,message);checks++;};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const source=await readFile(path.join(projectRoot,'lib/server/media-integrity.ts'),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
const context=vm.createContext({HttpError,CHUNK_SIZE,MAX_VIDEO_SIZE});vm.runInContext(code,context);
const helpers=vm.runInContext('({completedMediaIntegrity,parseMediaIntegrity,mediaIntegrityLabel})',context);
const accepted=(size,hash='a'.repeat(64))=>Object.fromEntries(Array.from({length:Math.ceil(size/CHUNK_SIZE)},(_,index)=>[String(index+1),{partNumber:index+1,etag:'PRIVATE-R2-PART-ETAG',sha256:hash}]));
for(const size of [1,CHUNK_SIZE-1,CHUNK_SIZE,CHUNK_SIZE+1,CHUNK_SIZE*2,MAX_VIDEO_SIZE]){
 const result=helpers.completedMediaIntegrity(accepted(size),size),record=JSON.parse(result);
 same(record,{version:1,algorithm:'sha256-chunks',chunkSize:CHUNK_SIZE,size,chunks:Array(Math.ceil(size/CHUNK_SIZE)).fill('a'.repeat(64))},'Every byte-sized part has exactly one ordered hash.');
 same(JSON.parse(JSON.stringify(helpers.parseMediaIntegrity(result,size))),record,'Saved fingerprints round-trip without R2 credentials.');
 check(!result.includes('etag')&&!result.includes('upload')&&result.length<10000,'Even the largest accepted upload has bounded credential-free integrity.');
 same(helpers.mediaIntegrityLabel(result,size),'Upload fingerprints recorded','The label reports saved proof rather than a live verification.');
}
for(const size of [0,-1,1.5,MAX_VIDEO_SIZE+1,Infinity,NaN,Number.MAX_SAFE_INTEGER]){assert.throws(()=>helpers.completedMediaIntegrity({},size));checks++;}
for(const record of [null,[],{}, {'01':{partNumber:1,sha256:'a'.repeat(64)}},{'2':{partNumber:2,sha256:'a'.repeat(64)}},{'1':null},{'1':[]},{'1':{partNumber:'1',sha256:'a'.repeat(64)}},{'1':{partNumber:1,sha256:'A'.repeat(64)}},{'1':{partNumber:1,sha256:'a'.repeat(63)}},{'1':{partNumber:1,sha256:123}}]){assert.throws(()=>helpers.completedMediaIntegrity(record,1));checks++;}
for(const missing of [undefined,null]){
 const legacy=accepted(CHUNK_SIZE+1);legacy['2'].sha256=missing;
 same(helpers.completedMediaIntegrity(legacy,CHUNK_SIZE+1),'{}','An old resumable upload missing any original hash remains explicitly unknown.');
}
same(helpers.parseMediaIntegrity('{}',1),null,'Known empty legacy metadata remains unknown.');same(helpers.parseMediaIntegrity(undefined,1),null,'Old read fixtures remain compatible.');
for(const value of ['',null,'[]','null','{"version":1}','x'.repeat(10001),JSON.stringify({version:1,algorithm:'sha256-chunks',chunkSize:1,size:1,chunks:['a'.repeat(64)]}),JSON.stringify({version:1,algorithm:'sha256-chunks',chunkSize:CHUNK_SIZE,size:2,chunks:['a'.repeat(64)]}),JSON.stringify({version:1,algorithm:'sha256-chunks',chunkSize:CHUNK_SIZE,size:1,chunks:['a'.repeat(64)],etag:'PRIVATE'})]){
 assert.throws(()=>helpers.parseMediaIntegrity(value,1));checks++;
 same(helpers.mediaIntegrityLabel(value,1),'Integrity record needs review','Malformed records never acquire a trusted label.');
}
const identity=(id,email)=>({'oai-authenticated-user-id':'integrity-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),EDITOR=identity('editor','integrity-editor@example.test'),VIEWER=identity('viewer','integrity-viewer@example.test'),SUPPORT=identity('support','integrity-support@example.test'),SUSPENDED=identity('suspended','integrity-suspended@example.test');
const uid=user=>user['oai-authenticated-user-id'];
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-media-integrity-'));
let runtime,db,origin;
async function request(route,{user=OWNER,method='GET',data,bytes,headers={}}={}){
 assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const h={Accept:'application/json',...(user||{}),...headers};if(method!=='GET'&&method!=='HEAD')h.Origin=origin.origin;
 if(data!==undefined)h['Content-Type']='application/json';
 const result=await fetch(new URL(route,origin),{method,headers:h,body:data!==undefined?JSON.stringify(data):bytes,redirect:'manual',signal:AbortSignal.timeout(15000)}),body=Buffer.from(await result.arrayBuffer());
 return {status:result.status,headers:result.headers,bytes:body,text:body.toString('utf8'),json:()=>JSON.parse(body.toString('utf8'))};
}
async function start(name,kind,bytes,contentType='video/mp4',user=OWNER){
 const result=await request('/api/admin/upload',{user,method:'POST',data:{action:'start',name,kind,size:bytes.length,contentType}});same(result.status,201,'A fresh authorized upload starts.');
 const {id,chunkSize}=result.json();same(chunkSize,CHUNK_SIZE,'Part size is the existing fixed upload contract.');return id;
}
async function sendParts(id,bytes,user=OWNER){
 for(let offset=0,part=1;offset<bytes.length;offset+=CHUNK_SIZE,part++){
  const data=bytes.subarray(offset,offset+CHUNK_SIZE),result=await request('/api/admin/upload?id='+id+'&part='+part,{user,method:'PUT',bytes:data,headers:{'Content-Type':'application/octet-stream','X-File-SHA256':'0'.repeat(64)}});
  same(result.status,200,'A complete part is accepted.');same(result.json().sha256,sha(data),'Saved hash derives from server-received bytes, never the forged browser hash.');
 }
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-media-integrity'});origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh empty fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(sql=>sql.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'Local trusted Owner initializes.');
 for(const user of [EDITOR,VIEWER,SUPPORT,SUSPENDED])same((await request('/profile',{user})).status,200,'Local accounts initialize.');
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(uid(EDITOR)),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(uid(SUPPORT)),db.prepare("UPDATE members SET role='admin',status='suspended' WHERE user_id=?").bind(uid(SUSPENDED))]);
 const unrelated=['titles','episodes','settings','profiles','library_items','watch_progress','support_tickets','support_messages','catalog_backups','catalog_recoveries','billing_orders','billing_events'];
 const unchanged=async()=>JSON.stringify((await db.batch(unrelated.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(result=>result.results));
 const before=await unchanged();
 const large=Buffer.alloc(CHUNK_SIZE+37,0x61);large.write('ftyp',8,'ascii');large.fill(0x62,CHUNK_SIZE);
 const assets=[];
 for(const [name,kind,bytes,type,user] of [['Multiple parts.mp4','video',large,'video/mp4',OWNER],['Poster.png','poster',Buffer.from([137,80,78,71,13,10,26,10,0,1,2,3]),'image/png',OWNER],['Unicode captions.vtt','subtitle',Buffer.from('WEBVTT\n\n00:00.000 --> 00:01.000\nاردو captions\n'),'text/vtt',EDITOR]]){
  const id=await start(name,kind,bytes,type,user);await sendParts(id,bytes,user);
  const pending=await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first();same(pending.integrity,'{}','Uncompleted files have no recorded completion fingerprint.');
  const completed=await Promise.all([1,2,3].map(()=>request('/api/admin/upload',{user,method:'POST',data:{action:'complete',id,integrity:'FORGED-BROWSER-HASH'}})));
  for(const result of completed){same(result.status,200,'Concurrent repeated completions return the same finished file.');same(result.json().id,id,'Completion retains its original ID.');}
  const ready=await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first();same(ready.status,'ready','Upload is ready.');same(ready.upload_id,null,'Multipart ID is cleared.');same(ready.parts,'{}','Temporary part etags/credentials are cleared.');
  const fingerprints=JSON.parse(ready.integrity),expected=Array.from({length:Math.ceil(bytes.length/CHUNK_SIZE)},(_,part)=>sha(bytes.subarray(part*CHUNK_SIZE,(part+1)*CHUNK_SIZE)));
  same(fingerprints,{version:1,algorithm:'sha256-chunks',chunkSize:CHUNK_SIZE,size:bytes.length,chunks:expected},'Only exact original server part hashes survive completion.');
  same((await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='media.upload' AND target_id=?").bind(id).first()).n,1,'Concurrent completion adds one success audit.');
  const repeat=await request('/api/admin/upload',{user,method:'POST',data:{action:'complete',id}});same(repeat.status,200,'Later completed retry remains idempotent.');same((await db.prepare('SELECT integrity FROM assets WHERE id=?').bind(id).first()).integrity,ready.integrity,'Later retry cannot replace original proof.');
  same((await request('/api/admin/upload?id='+id+'&part=1',{user,method:'PUT',bytes:Buffer.from('blocked')})).status,404,'A ready file cannot replace its original part.');
  const download=await request('/assets/'+id+'?download=1');same(download.status,200,'Owner can back up every completed kind.');same(download.bytes,bytes,'Completed download has exactly the accepted bytes.');
  const page=await request('/admin/media/'+id+'/details');same(page.status,200,'Staff file details render.');check(page.text.includes('Upload fingerprints recorded'),'Details explain that upload fingerprints are recorded.');
  assets.push({id,bytes,integrity:ready.integrity});
 }
 const legacyBytes=Buffer.from('00000000ftyp-legacy-small-video'),legacyId=await start('Older resume.mp4','video',legacyBytes);await sendParts(legacyId,legacyBytes);
 const saved=JSON.parse((await db.prepare('SELECT parts FROM assets WHERE id=?').bind(legacyId).first()).parts);delete saved['1'].sha256;
 await db.prepare('UPDATE assets SET parts=? WHERE id=?').bind(JSON.stringify(saved),legacyId).run();
 same((await request('/api/admin/upload',{method:'POST',data:{action:'complete',id:legacyId}})).status,200,'An old resumable upload can complete without invented hashes.');same((await db.prepare('SELECT integrity FROM assets WHERE id=?').bind(legacyId).first()).integrity,'{}','Legacy completion remains unknown.');
 const invalidId=await start('Bad saved hash.mp4','video',legacyBytes);await sendParts(invalidId,legacyBytes);
 const invalid=JSON.parse((await db.prepare('SELECT parts FROM assets WHERE id=?').bind(invalidId).first()).parts);invalid['1'].sha256='bad';await db.prepare('UPDATE assets SET parts=? WHERE id=?').bind(JSON.stringify(invalid),invalidId).run();
 same((await request('/api/admin/upload',{method:'POST',data:{action:'complete',id:invalidId}})).status,409,'Invalid saved proof refuses completion before claiming integrity.');same((await db.prepare('SELECT status,integrity FROM assets WHERE id=?').bind(invalidId).first()),{status:'uploading',integrity:'{}'},'Invalid proof leaves the upload incomplete and unverified.');
 const manifest=await request('/api/admin/media-backup');same(manifest.status,200,'Owner downloads the compatible complete manifest.');const list=manifest.json();same(list.version,2,'New manifest format declares its integrity metadata.');same(list.fingerprintedFiles,3,'All fingerprinted ready files counted.');same(list.unverifiedFiles,1,'Every legacy ready file remains explicitly unverified.');same(list.storageVerified,false,'Metadata does not claim a current storage check.');same(list.files.length,4,'Incomplete invalid upload is excluded.');
 // Reproduce a lost response after R2 completion but before the ready/audit
 // transaction. Late parts must not replace the frozen source proof.
 const bucket=await runtime.getR2Bucket('BUCKET');
 for(const legacy of [false,true]){
  const lockedId=await start(legacy?'Locked old.mp4':'Locked current.mp4','video',legacyBytes);await sendParts(lockedId,legacyBytes);
  const row=await db.prepare('SELECT * FROM assets WHERE id=?').bind(lockedId).first(),acceptedParts=JSON.parse(row.parts);
  if(legacy){delete acceptedParts['1'].sha256;await db.prepare('UPDATE assets SET parts=? WHERE id=?').bind(JSON.stringify(acceptedParts),lockedId).run();}
  const proof=helpers.completedMediaIntegrity(acceptedParts,legacyBytes.length),staged=JSON.stringify({version:1,state:'completing',integrity:JSON.parse(proof)});
  await db.prepare('UPDATE assets SET integrity=? WHERE id=?').bind(staged,lockedId).run();
  await bucket.resumeMultipartUpload(row.object_key,row.upload_id).complete(Object.values(acceptedParts).map(({partNumber,etag})=>({partNumber,etag})));
  const stateBefore=await db.prepare('SELECT parts,integrity FROM assets WHERE id=?').bind(lockedId).first();
  const read=await request('/api/admin/upload?id='+lockedId);same(read.status,200,'Interrupted finalization retains resumable owner metadata.');same(read.json().completionStarted,true,'The client knows completion already froze its parts.');
  check(!read.text.includes('upload_id')&&!read.text.includes('etag')&&!read.text.includes('state'),'Resume metadata contains hashes and phase, without temporary credentials.');
  same((await request('/api/admin/upload?id='+lockedId+'&part=1',{method:'PUT',bytes:Buffer.from('replacement')})).status,409,'A late part cannot replace a frozen completion.');
  same(await db.prepare('SELECT parts,integrity FROM assets WHERE id=?').bind(lockedId).first(),stateBefore,'Rejected replacement preserves the original completion proof.');
  const incomplete=await request('/api/admin/backup');check(!incomplete.json().tables.assets.some(asset=>asset.id===lockedId),'Frozen incomplete credentials/proof remain excluded from backups.');
  const done=await request('/api/admin/upload',{method:'POST',data:{action:'complete',id:lockedId}});same(done.status,200,'Interrupted completion safely reuses the already assembled R2 object.');
  same((await db.prepare('SELECT integrity FROM assets WHERE id=?').bind(lockedId).first()).integrity,proof,'Interrupted finalization keeps original hashes or explicit legacy unknown state.');
  same((await request('/assets/'+lockedId+'?download=1')).bytes,legacyBytes,'Interrupted finalization returns original accepted bytes.');
 }
 const full=await request('/api/admin/backup?scope=full&confirm=yes');same(full.status,200,'Complete full export remains available.');same(full.json().version,2,'New database backup declares its format.');
 for(const asset of assets)same(full.json().tables.assets.find(row=>row.id===asset.id)?.integrity,asset.integrity,'Full export retains exact original hash evidence.');
 check(!full.text.includes('upload_id')&&!full.text.includes('"parts"')&&!full.text.includes('PRIVATE-R2-PART-ETAG'),'Full backups exclude temporary credentials rather than using part records.');
 for(const user of [null,VIEWER,SUPPORT,SUSPENDED]){
  same((await request('/api/admin/media-backup',{user})).status,user?403:401,'Untrusted roles cannot download hashes/storage manifests.');
  same((await request('/api/admin/upload',{user,method:'POST',data:{action:'complete',id:assets[0].id}})).status,user?403:401,'Completion retains server staff boundaries.');
 }
 same((await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{action:'complete',id:assets[0].id}})).status,404,'Another catalog staff account cannot complete a foreign upload.');
 const page=await request('/admin/media-backup');check(page.text.includes('Original bytes unverified')&&page.text.includes('Upload fingerprints recorded'),'Owner backup list distinguishes old unknown files from recorded uploads.');
 console.log('Checking complete inventory byte admission before any large record payloads return.');
 const traces=[],manifestSource=await readFile(path.join(projectRoot,'lib/server/media-backup.ts'),'utf8');
 const manifestCode=ts.transpileModule(manifestSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
 const manifestContext=vm.createContext({HttpError,TextEncoder,Date,parseMediaIntegrity:helpers.parseMediaIntegrity,database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const result=await db.batch(statements);traces.push(result.map(item=>item.results.length));return result;}})});
 vm.runInContext(manifestCode,manifestContext);const inventory=vm.runInContext('mediaBackupManifest',manifestContext);
 const admitted=await inventory();same(admitted.payload.totalFiles,6,'Ordinary inventory stays complete after interrupted completions.');same(traces.at(-1),[1,6],'Ordinary inventory returns bounded metadata and every admitted row.');
 const oversizedProof=helpers.completedMediaIntegrity(accepted(MAX_VIDEO_SIZE),MAX_VIDEO_SIZE);
 for(let offset=0;offset<3000;offset+=50)await db.batch(Array.from({length:Math.min(50,3000-offset)},(_,index)=>{const id='large-inventory-'+(offset+index);return db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,integrity,created_at) VALUES (?,?,?,?,'video','video/mp4',?,'ready',?,1)").bind(id,uid(OWNER),'large-inventory/'+id,'Large inventory record.mp4',MAX_VIDEO_SIZE,oversizedProof);}));
 const summary=()=>db.prepare('SELECT COUNT(*) AS files,SUM(length(integrity)) AS hash_chars,(SELECT COUNT(*) FROM audit_events) AS audits FROM assets').first();
 const preserved=await summary();await assert.rejects(inventory(),error=>error.status===413);checks++;same(traces.at(-1),[1,0],'Oversized fingerprints return metadata only, without loading a partial inventory.');
 const tooLarge=await request('/api/admin/media-backup');same(tooLarge.status,413,'The actual endpoint safely refuses the complete byte budget.');check(!tooLarge.text.includes('large-inventory')&&!tooLarge.text.includes('chunks'),'No private partial records or fingerprints leak on refusal.');same(await summary(),preserved,'Rejected export preserves every file and creates no success audit.');
 await db.prepare("DELETE FROM assets WHERE id LIKE 'large-inventory-%'").run();
 same(await unchanged(),before,'Upload/backup work preserves unrelated catalog, account, support and billing datasets.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture relationships remain intact.');
}finally{await runtime?.dispose();await rm(temporary,{recursive:true,force:true});}
console.log('PASS: '+checks+' isolated original-upload, multipart integrity, race, backup and permission checks.');
