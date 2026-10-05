// Exercise actual owner downloads and the portable offline checker on fresh data.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Recovery-kit verification accepts no live target, input backup or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-recovery-kit-fixture-'));
const identity=(id,email)=>({'oai-authenticated-user-id':'kit-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','kit-private-viewer@example.test'),EDITOR=identity('editor','kit-editor@example.test'),SUPPORT=identity('support','kit-support@example.test'),ADMIN=identity('admin','kit-admin@example.test'),SUSPENDED=identity('suspended','kit-suspended@example.test');
const uid=user=>user['oai-authenticated-user-id'];
let runtime,db,checks=0;
const check=(value,label)=>{assert.ok(value,label);checks++;},same=(value,expected,label)=>{assert.deepEqual(value,expected,label);checks++;};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function request(route,{user=OWNER,method='GET',data,native=false}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};if(data){headers.Origin=origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const result=await fetch(new URL(route,origin),{method,body:data?new URLSearchParams(data):undefined,headers,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const bytes=Buffer.from(await result.arrayBuffer());return {status:result.status,headers:result.headers,bytes,text:bytes.toString('utf8')};
}
const snapshotState=async()=>JSON.stringify((await db.batch(['assets','titles','episodes','profiles','library_items','watch_progress','support_tickets','support_messages','settings','audit_events','catalog_backups','billing_orders','billing_events'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(result=>result.results));
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-recovery-kit-fixture',outboundService:()=>{throw new Error('Recovery fixtures never contact external services.');}});
 db=await runtime.getD1Database('DB');check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only an empty fixture receives migrations.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 for(const user of [OWNER,VIEWER,EDITOR,SUPPORT,ADMIN,SUSPENDED])same((await request('/profile',{user})).status,200,'Fixture account exists.');
 await db.batch([['editor',EDITOR],['support',SUPPORT],['admin',ADMIN],['admin',SUSPENDED]].map(([role,user])=>db.prepare('UPDATE members SET role=?,status=? WHERE user_id=?').bind(role,user===SUSPENDED?'suspended':'active',uid(user))));
 const before=await snapshotState();
 for(const user of [null,VIEWER,EDITOR,SUPPORT,ADMIN,SUSPENDED]){
  for(const method of ['GET','HEAD']){const denied=await request('/api/admin/recovery-kit',{user,method});same(denied.status,user?403:401,'Only Owner can read the kit.');check(denied.headers.get('Cache-Control')?.includes('no-store'),'Denied kit response cannot be cached.');check(!denied.bytes.toString('ascii').startsWith('PK'),'Denied response contains no kit.');}
  const page=await request('/admin/recovery-check',{user,native:true});same(page.status,user?404:307,'Recovery instructions stay owner-only.');
 }
 same(await snapshotState(),before,'Denied downloads/pages preserve application datasets.');
 const kit=await request('/api/admin/recovery-kit');same(kit.status,200,'Owner kit downloads.');same(Number(kit.headers.get('X-Recovery-Kit-Bytes')),kit.bytes.length,'Decoded download has its exact package length; runtime owns wire compression.');same(kit.headers.get('X-Recovery-Kit-SHA256'),sha(kit.bytes),'Served kit has its exact source hash.');check(kit.headers.get('Cache-Control')?.includes('no-store'),'Owner kit stays private/no-store.');same(kit.headers.get('Content-Type'),'application/zip','Kit declares ZIP.');check(kit.headers.get('Content-Disposition')?.includes('ahsan-stream-recovery-kit-v1.zip'),'Kit keeps a safe fixed name.');check(kit.bytes.length>20000&&kit.bytes.length<1024*1024,'Source-only kit is bounded.');
 const head=await request('/api/admin/recovery-kit',{method:'HEAD'});same(head.status,200,'Owner HEAD works.');same(head.bytes.length,0,'HEAD has no body.');same(head.headers.get('X-Recovery-Kit-SHA256'),kit.headers.get('X-Recovery-Kit-SHA256'),'HEAD fingerprint matches GET.');same(await snapshotState(),before,'The kit download creates no records or audits.');
 const page=await request('/admin/recovery-check',{native:true});same(page.status,200,'Owner instructions render.');const document=JSON.parse(execFileSync('python3',['scripts/inspect-document.py'],{cwd:projectRoot,input:page.text,encoding:'utf8',maxBuffer:1024*1024}));same(document.mainCount,1,'Instructions have one main.');same(document.h1.length,1,'Instructions have one heading.');same(document.duplicateIds,[],'Instructions use unique IDs.');same(document.unnamedActions,[],'Download/navigation actions have labels.');same(document.brokenReferences,[],'Instruction ARIA/labels resolve.');same(document.missingFragments,[],'Instruction links resolve.');check(page.text.includes('--report')&&page.text.includes('same-sized corruption'),'Commands and honest recovery limits are visible.');
 const bucket=await runtime.getR2Bucket('BUCKET'),filesDirectory=path.join(temporary,'downloads');await mkdir(filesDirectory);
 const assets=[];
 for(const [name,kind,type,file] of [['A film & story 😀.mp4','video','video/mp4','public/media/sintel-trailer.mp4'],['Poster - اردو.jpg','poster','image/jpeg','public/images/sintel.jpg'],['Captions.vtt','subtitle','text/vtt',null]]){
  const id=randomUUID(),bytes=file?await readFile(path.join(projectRoot,file)):Buffer.from('WEBVTT\n\n00:00.000 --> 00:02.000\nKit fixture caption\n');assets.push({id,kind,bytes});await bucket.put('kit-fixture/'+id,bytes,{httpMetadata:{contentType:type}});
  const integrity=JSON.stringify({version:1,algorithm:'sha256-chunks',chunkSize:8*1024*1024,size:bytes.length,chunks:Array.from({length:Math.ceil(bytes.length/(8*1024*1024))},(_,part)=>sha(bytes.subarray(part*8*1024*1024,(part+1)*8*1024*1024)))});
  await db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,upload_id,parts,integrity,created_at) VALUES (?,?,?,?,?,?,?,'ready','PRIVATE-UPLOAD-CREDENTIAL','PRIVATE-PART-CREDENTIAL',?,1)").bind(id,uid(OWNER),'kit-fixture/'+id,name,kind,type,bytes.length,integrity).run();
 }
 const movie=randomUUID(),series=randomUUID(),episode=randomUUID(),ticket=randomUUID();
 for(const [id,type] of [[movie,'movie'],[series,'series']])await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,poster_asset,video_asset,subtitle_asset,rights_notes,created_at,updated_at) VALUES (?,?,?,2026,'52 sec',?,'[\"Adventure\"]','English','draft',?,?,?, ?,1,1)").bind(id,'PRIVATE-TITLE-'+type,type,'PRIVATE-DESCRIPTION <markup> اردو',assets[1].id,type==='movie'?assets[0].id:null,assets[2].id,'PRIVATE-RIGHTS-NOTE').run();
 await db.prepare("INSERT INTO episodes (id,title_id,season,number,title,duration,video_asset,subtitle_asset) VALUES (?,?,1,1,'PRIVATE-EPISODE','52 sec',?,?)").bind(episode,series,assets[0].id,assets[2].id).run();
 await db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,1)').bind(uid(VIEWER),movie).run();await db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,12,52,1)').bind(uid(VIEWER),series,episode).run();
 await db.prepare("INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,'playback','PRIVATE-SUBJECT','PRIVATE-SUPPORT-TEXT','open',1,1)").bind(ticket,uid(VIEWER)).run();
 for(let i=1;i<=2;i++)await db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,?,1)').bind(randomUUID(),ticket,uid(i===1?VIEWER:SUPPORT),'PRIVATE-REPLY-'+i,i===1?0:1).run();
 const payment=randomUUID();await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,provider_reference,amount_minor,currency,status,created_at,updated_at,paid_at,period_start,period_end) VALUES (?,?,'PRIVATE-PAYMENT-REQUEST','safepay','live','PRIVATE-PAYMENT-REFERENCE',12500,'PKR','paid',1,2,2,2,31536002)").bind(payment,uid(VIEWER)).run();
 await db.prepare("INSERT INTO billing_events (id,provider,environment,event_id,order_id,kind,fingerprint,applied,received_at) VALUES (?,'safepay','live','PRIVATE-PROVIDER-EVENT',?,'paid',?,1,2)").bind(randomUUID(),payment,'a'.repeat(64)).run();
 const copy=randomUUID();same((await request('/api/admin/backups',{method:'POST',data:{action:'create',request_id:copy}})).status,200,'Real fixture stored catalog copy created.');
 const copyDownload=await request('/api/admin/backups?id='+copy);same(copyDownload.status,200,'Real saved copy downloads.');const copyName=copyDownload.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1];check(copyName,'Saved copy has a filename.');await writeFile(path.join(filesDirectory,copyName),copyDownload.bytes);
 const full=await request('/api/admin/backup?scope=full&confirm=yes');same(full.status,200,'Actual full export downloads.');const snapshot=JSON.parse(full.text);same(Object.keys(snapshot.tables).length,14,'Full export includes all current datasets.');check(full.text.includes('PRIVATE-PAYMENT-REFERENCE')&&!full.text.includes('PRIVATE-UPLOAD-CREDENTIAL'),'Financial records preserved; multipart credentials excluded.');
 for(const asset of assets){const download=await request('/assets/'+asset.id+'?download=1');same(download.status,200,'Owner file downloads.');same(download.bytes,asset.bytes,'File bytes preserved.');const filename=download.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1];check(filename,'Media has a download name.');await writeFile(path.join(filesDirectory,filename),download.bytes);asset.filename=filename;}
 const preserved=await snapshotState();await writeFile(path.join(temporary,'full.json'),full.bytes);await writeFile(path.join(temporary,'kit.zip'),kit.bytes);await writeFile(path.join(temporary,'fixture-marker.json'),JSON.stringify({format:'ahsan-stream-recovery-kit-fixture',version:1,assets:assets.map(({id,kind,filename})=>({id,kind,filename})),copyName}));
 console.log('Checking the actual downloaded kit against exported fixture records and files.');
 const output=execFileSync('python3',['scripts/verify-recovery-offline.py'],{cwd:projectRoot,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',AHSAN_RECOVERY_FIXTURE_ROOT:temporary},encoding:'utf8',timeout:120000,maxBuffer:256*1024});
 const result=output.trim().match(/^OFFLINE CHECKS: (\d+)$/);check(result,'Portable offline regression checks completed.');checks+=Number(result[1]);
 same(await snapshotState(),preserved,'Offline recovery tests preserve every source record.');
 for(const asset of assets){const stored=await bucket.get('kit-fixture/'+asset.id);same(sha(Buffer.from(await stored.arrayBuffer())),sha(asset.bytes),'Source media remains unchanged.');}
}finally{await runtime?.dispose();await rm(temporary,{recursive:true,force:true});}
console.log('PASS: '+checks+' owner recovery-kit, private export and offline recovery checks.');
