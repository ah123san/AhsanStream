// Fresh local storage only: malformed account records and current Owner guards.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {webcrypto,randomUUID,createHash} from 'node:crypto';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Owner access verification accepts no live target, credentials or existing storage.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const temp=await mkdtemp(path.join(tmpdir(),'ahsan-owner-access-'));
let runtime,db,storage,origin,checks=0,externalCalls=0;
const check=(value,label)=>{assert.ok(value,label);checks++;},same=(value,expected,label)=>{assert.deepEqual(value,expected,label);checks++;};
const denied=async(promise,status,label)=>{await assert.rejects(promise,error=>error.status===status,label);checks++;};
const identity=(id,email)=>({'oai-authenticated-user-id':'owner-access-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),STAFF=identity('staff','owner-access-staff@example.test'),OTHER=identity('other','owner-access-other@example.test');
const uid=user=>user['oai-authenticated-user-id'],actor=user=>({userId:uid(user),email:user['oai-authenticated-user-email'],displayName:user['oai-authenticated-user-email'],fullName:null});
const first=(sql,...values)=>db.prepare(sql).bind(...values).first(),query=(sql,...values)=>db.prepare(sql).bind(...values).all().then(r=>r.results);
const hash=value=>createHash('sha256').update(value).digest('hex'),plain=value=>JSON.parse(JSON.stringify(value));
async function request(route,{user=OWNER,method='GET',data,body,headers={}}={}){
 assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const h={Accept:'application/json',Connection:'close',...(user||{}),...headers};if(method!=='GET')h.Origin=origin.origin;
 if(data!==undefined){body=new URLSearchParams(data);h['Content-Type']='application/x-www-form-urlencoded';}
 const options={method,headers:h,body,redirect:'manual',signal:AbortSignal.timeout(15000)};
 if(body instanceof ReadableStream)options.duplex='half';
 const r=await fetch(new URL(route,origin),options),text=(await r.text()).replaceAll('<!-- -->','');
 return {status:r.status,text,headers:r.headers,json:()=>JSON.parse(text)};
}
async function setOwner(value=uid(OWNER)){await db.prepare("UPDATE settings SET value=? WHERE key='owner_user_id'").bind(value).run();}
const revokeOwner=()=>setOwner('owner-access-next-owner');
async function state(){
 // last_seen_at is an expected authorization write; Owner ID is the controlled
 // fixture change. Every protected business row and audit remains in scope.
 const data={members:await query('SELECT user_id,email,name,role,status,joined_at FROM members ORDER BY user_id')};
 for(const table of ['settings','titles','episodes','catalog_recoveries','catalog_backups','billing_orders','billing_events','audit_events'])
  data[table]=await query('SELECT * FROM '+table+(table==='settings'?" WHERE key<>'owner_user_id'":'')+' ORDER BY rowid');
 return data;
}
async function delayed(route,data){
 await setOwner();await db.prepare('UPDATE members SET last_seen_at=0 WHERE user_id=?').bind(uid(OWNER)).run();
 let bytes,type;
 if(data instanceof FormData){const encoded=new Request(origin.origin+route,{method:'POST',body:data});bytes=Buffer.from(await encoded.arrayBuffer());type=encoded.headers.get('content-type');}
 else{bytes=Buffer.from(new URLSearchParams(data).toString());type='application/x-www-form-urlencoded';}
 let controller;const body=new ReadableStream({start(c){controller=c;c.enqueue(bytes.subarray(0,1));}});
 const pending=request(route,{method:'POST',body,headers:{'Content-Type':type,'Content-Length':String(bytes.length)}});
 const deadline=Date.now()+5000;
 try{
  while(!(await first('SELECT last_seen_at FROM members WHERE user_id=?',uid(OWNER))).last_seen_at){
   if(Date.now()>deadline)throw new Error('The actual request did not reach entry authorization.');
   await new Promise(resolve=>setTimeout(resolve,10));
  }
  const before=await state();await revokeOwner();controller.enqueue(bytes.subarray(1));controller.close();
  const r=await pending;same(r.status,403,'Ownership changed during a real form body: '+route);
  same(await state(),before,'A refused delayed action preserves business records and audits: '+route);await setOwner();
 }catch(error){controller.error(error);await pending.catch(()=>{});throw error;}
}
async function helpers(files,exports,{hooks={},bucket=storage}={}){
 const wrapped=(statement,sql)=>({actual:statement,sql,bind:(...values)=>wrapped(statement.bind(...values),sql),
  first:(...values)=>statement.first(...values),all:()=>statement.all(),run:async()=>{await hooks.beforeRun?.(sql);return statement.run();}});
 const context=vm.createContext({crypto:webcrypto,URL,URLSearchParams,Request,Response,Headers,FormData,File,ReadableStream,AbortController,DOMException,Uint8Array,ArrayBuffer,TextEncoder,TextDecoder,Date,JSON,setTimeout,clearTimeout,console,
  cache:fn=>fn,getChatGPTUser:async()=>actor(OWNER),requireChatGPTUser:async()=>actor(OWNER),notFound:()=>{const e=new Error('Not found');e.status=404;throw e;},
  now:()=>Math.floor(Date.now()/1000),row:first,rows:query,database:()=>({prepare:sql=>wrapped(db.prepare(sql),sql),batch:async statements=>{await hooks.beforeBatch?.(statements.map(s=>s.sql));return db.batch(statements.map(s=>s.actual));}}),bucket:()=>bucket,
  formSuccess:(_request,redirect,payload={})=>Response.json({redirect,...payload}),formError:(_request,error)=>Response.json({error:error.message},{status:error.status||503})});
 for(const file of ['lib/server/access.ts','lib/server/authorization.ts','lib/server/write-access.ts',...files]){
  const text=await readFile(path.join(projectRoot,file),'utf8');
  const code=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export \{[^\n]*\}[^\n]*\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(code,context,{filename:file});
 }
 return vm.runInContext('({'+exports.join(',')+'})',context);
}
function formRequest(route,data){return new Request(origin.origin+route,{method:'POST',headers:{Origin:origin.origin,Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(data)});}
// Run the actual connection probe with a controlled clock. No native storage
// or waiting five seconds per case; late provider settlements stay consumed.
console.log('Checking finite Owner storage probes and late provider results.');
{
 let clock=1000,nextTimer=0;const timers=new Map();
 class ProbeDate extends Date{static now(){return clock;}}
 const exported={exports:{}},context=vm.createContext({module:exported,exports:exported.exports,Date:ProbeDate,Promise,
  setTimeout:(fn,delay)=>{const id=++nextTimer;timers.set(id,{fn,at:clock+delay});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(ts.transpileModule(await readFile(path.join(projectRoot,'lib/server/storage-health.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
 const probe=exported.exports.mediaStorageHealth,flush=()=>new Promise(resolve=>setImmediate(resolve));
 const cleanup=()=>same(timers.size,0,'An Owner probe clears its deadline.');
 same(exported.exports.STORAGE_HEALTH_MS,5000,'The storage probe has a five-second allowance.');
 let calls=0;same(await probe(async()=>{calls++;return {objects:[{key:'PRIVATE OBJECT KEY'}]}}),'connected','A successful probe exposes only connection status.');same(calls,1,'One connection probe starts one storage call.');cleanup();
 same(await probe(()=>{throw new Error('PRIVATE PROVIDER FAILURE')}),'unavailable','A synchronous provider failure is safe.');cleanup();
 same(await probe(()=>Promise.reject(new Error('PRIVATE PROVIDER FAILURE'))),'unavailable','A rejected provider failure is safe.');cleanup();
 for(const late of ['success','rejection','never']){
  let resolve,reject;const pending=new Promise((yes,no)=>{resolve=yes;reject=no});
  const task=probe(()=>pending);await flush();same(timers.size,1,'A stalled probe has one deadline.');
  clock+=5000;for(const [id,timer] of [...timers])if(timer.at<=clock&&timers.delete(id))timer.fn();
  same(await task,'timed_out','A stalled probe releases the Owner response at its deadline.');cleanup();
  if(late==='success')resolve({objects:[{key:'PRIVATE LATE KEY'}]});if(late==='rejection')reject(new Error('PRIVATE LATE FAILURE'));
  await flush();cleanup();
 }
 for(const late of ['success','rejection']){
  let resolve,reject;const pending=new Promise((yes,no)=>{resolve=yes;reject=no});
  const task=probe(()=>pending);await flush();clock+=5000;
  if(late==='success')resolve({objects:[]});else reject(new Error('PRIVATE LATE FAILURE'));
  same(await task,'timed_out','A late settlement cannot report connected/unavailable before a delayed timer fires.');cleanup();
 }
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temp,'v3'),name:'ahsan-owner-access',runtimeBindings:{SAFEPAY_ENVIRONMENT:'sandbox',SAFEPAY_PUBLIC_KEY:'sec_owner_access_fixture_123456',SAFEPAY_SECRET_KEY:'owner_access_fixture_secret_not_real',SAFEPAY_WEBHOOK_SECRET:'owner_access_fixture_signing_not_real',STREAM_BILLING_ORIGIN:'https://owner-access.example'},outboundService:()=>{externalCalls++;throw new Error('Owner access verification blocks external calls.');}});
 origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');storage=await runtime.getR2Bucket('BUCKET');
 check(!(await query("SELECT name FROM sqlite_master WHERE name='members'")).length,'Only fresh empty fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const e of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',e.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));}
 same((await request('/admin')).status,200,'The verified fixture Owner initializes through the actual built Worker.');
 for(const user of [STAFF,OTHER])same((await request('/profile',{user})).status,200,'Separate fixture accounts initialize normally.');
 const actualOwner=await first("SELECT value FROM settings WHERE key='owner_user_id'");same(actualOwner.value,uid(OWNER),'Ownership remains a stable Site-scoped ID.');
 console.log('Checking recognized roles, malformed statuses and staff read boundaries.');
 const pages=[['/admin',['editor','admin']],['/admin/dashboard',['admin']],['/admin/support',['support','admin']],['/admin/users',[]]];
 for(const role of ['member','editor','support','admin','owner','unknown']){
  for(const status of ['active','suspended','invalid','']){
   await db.prepare('UPDATE members SET role=?,status=? WHERE user_id=?').bind(role,status,uid(STAFF)).run();
   for(const [route,allowed] of pages)same((await request(route,{user:STAFF})).status,status==='active'&&allowed.includes(role)?200:404,'Only explicit active allowed roles open '+route+' ('+role+'/'+status+').');
   same((await request('/api/admin/media-picker?kind=video',{user:STAFF})).status,status==='active'&&['editor','admin'].includes(role)?200:403,'Media picker enforces the same current catalog permission.');
   same((await request('/api/library',{user:STAFF,method:'POST',data:{title_id:'not-found',action:'add'}})).status,status==='active'&&['member','editor','support','admin'].includes(role)?404:403,'Unrecognized/suspended access is denied before the missing-title lookup.');
  }
 }
 await db.prepare("UPDATE members SET role='unknown',status='invalid' WHERE user_id=?").bind(uid(STAFF)).run();
 const reviewPage=await request('/admin/users');check(reviewPage.text.includes('Needs review')&&reviewPage.text.includes('Choose a valid role')&&reviewPage.text.includes('Choose valid access'),'The Owner sees explicit account review and selection guidance.');
 const repair={user_id:uid(STAFF),email:STAFF['oai-authenticated-user-email'],confirm:'yes',expected_role:'unknown',expected_status:'invalid'};
 same((await request('/api/admin/members',{method:'POST',data:{...repair,action:'role',role:'member'}})).status,200,'An explicitly confirmed Owner can repair an invalid legacy role.');
 same((await request('/api/library',{user:STAFF,method:'POST',data:{title_id:'not-found',action:'add'}})).status,403,'Role repair alone does not silently enable invalid access.');
 same((await request('/api/admin/members',{method:'POST',data:{...repair,action:'status',status:'active'}})).status,409,'The old repair page is stale after the role changes.');
 same((await request('/api/admin/members',{method:'POST',data:{...repair,expected_role:'member',action:'status',status:'active'}})).status,200,'A refreshed separate Owner confirmation repairs the access status.');
 same((await request('/api/library',{user:STAFF,method:'POST',data:{title_id:'not-found',action:'add'}})).status,404,'Only the repaired known active account reaches ordinary viewer processing.');
 for(const user of [STAFF,OTHER,null]){
  same((await request('/api/admin/members',{user,method:'POST',data:{}})).status,user?403:401,'Ordinary accounts cannot appoint staff.');
  same((await request('/api/admin/backups',{user,method:'POST',data:{}})).status,user?403:401,'Private copies require Owner before form/ID processing.');
 }
 const member={action:'role',user_id:uid(STAFF),email:STAFF['oai-authenticated-user-email'],expected_role:'member',expected_status:'active',role:'admin',confirm:'yes'};
 const rawPlan=JSON.stringify({version:2,monthlyAmountMinor:100,annualAmountMinor:1000,currency:'USD',renewal:'manual',status:'draft'});
 await db.prepare("INSERT INTO settings (key,value) VALUES ('annual_membership_plan',?)").bind(rawPlan).run();
 const title={id:'owner-access-recovered',title:'Owner recovery fixture',type:'movie',year:2026,duration:'10 min',description:'Private local fixture',genres:'["Drama"]',language:'English',status:'draft',poster_asset:null,poster_url:null,video_asset:null,video_url:null,subtitle_asset:null,subtitle_language:'en',creator:null,age_rating:'unrated',rights_notes:'',created_at:1,updated_at:1};
 const backupText=JSON.stringify({format:'ahsan-stream-backup',version:3,tables:{titles:[title],episodes:[],assets:[]}});
 const recoveryUpload=()=>{const f=new FormData();f.set('action','preview');f.set('backup',new File([backupText],'fixture.json',{type:'application/json'}));return f;};
 const staged=await request('/api/admin/recovery',{method:'POST',body:recoveryUpload()});same(staged.status,200,'An authorized uploaded recovery preview still creates normally: '+staged.text);
 const recoveryId=staged.json().redirect.split('/').at(-1);
 await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,amount_minor,currency,status,created_at,updated_at) VALUES ('owner-access-order',?,'owner-access-order-request','fixture','sandbox',100,'USD','pending',1,1)").bind(uid(STAFF)).run();
 await db.prepare("INSERT INTO billing_events (id,provider,environment,event_id,order_id,kind,fingerprint,applied,received_at) VALUES ('owner-access-event','fixture','sandbox','owner-access-event-key','owner-access-order','review',?,0,1)").bind(hash('owner-access-event')).run();
 console.log('Checking Owner loss during actual delayed native forms.');
 const cases=[
  ['/api/admin/members',member],
  ['/api/admin/settings',{show_samples:'yes'}],
  ['/api/admin/operations',{site_notice:'Should not replace',playback_paused:'yes',confirm_pause:'yes'}],
  ['/api/admin/backups',{action:'create',request_id:randomUUID()}],
  ['/api/admin/recovery',recoveryUpload()],
  ['/api/admin/recovery',{action:'discard',id:recoveryId}],
  ['/api/admin/recovery',{action:'apply',id:recoveryId,confirm:'yes'}],
  ['/api/admin/billing',{currency:'USD',monthly_price:'2',annual_price:'20',expected_plan:hash(rawPlan),confirm_draft:'yes'}],
  ['/api/admin/billing/orders',{action:'review',order_id:'owner-access-order',event_id:'owner-access-event',expected_event:hash('owner-access-event'),note:'Should not record',confirm_review:'yes'}],
  ['/api/admin/billing/checkout',{action:'start',plan_id:'monthly',request_id:randomUUID(),expected_plan:hash(rawPlan),confirm_sandbox:'yes'}]
 ];
 for(const [route,data] of cases)await delayed(route,data);
 same(externalCalls,0,'Denied Owner controls issue no external provider request.');
 console.log('Checking Owner loss inside actual final D1 transactions.');
 for(const [route,data] of cases.slice(0,3)){
  await setOwner();const before=await state();let entered=false;
  const code=await helpers(['lib/server/request-body.ts','lib/server/audit.ts','app'+route+'/route.ts'],['POST'],{hooks:{beforeBatch:async()=>{entered=true;await revokeOwner();}}});
  const result=await code.POST(formRequest(route,data));same(result.status,403,'Final transaction refuses a formerly authorized Owner: '+route);
  check(entered,'The real mutation batch was reached.');same(await state(),before,'No false audit or partial mutation is committed: '+route);await setOwner();
 }
 const beforeAmbiguous=await state();
 same((await request('/api/admin/members',{method:'POST',body:new URLSearchParams([...Object.entries(member),['user_id',uid(OTHER)]])})).status,400,'A repeated account field cannot choose a different target.');
 same((await request('/api/admin/settings',{method:'POST',body:new URLSearchParams([['show_samples','yes'],['show_samples','no']])})).status,400,'Ambiguous sample controls are rejected.');
 same((await request('/api/admin/operations',{method:'POST',body:new URLSearchParams([['site_notice','first'],['site_notice','second']])})).status,400,'Ambiguous website settings are rejected.');
 same(await state(),beforeAmbiguous,'Ambiguous controls preserve records and audits.');
 const atomicBefore=await state();
 await db.prepare("CREATE TRIGGER owner_access_atomic_failure BEFORE INSERT ON settings WHEN NEW.key='playback_paused' BEGIN SELECT RAISE(ABORT,'controlled Owner setting failure'); END").run();
 try{same((await request('/api/admin/operations',{method:'POST',data:{site_notice:'Must roll back',playback_paused:'yes',confirm_pause:'yes'}})).status,503,'A failed second setting returns an explicit storage error.');same(await state(),atomicBefore,'The shared transaction rolls back both settings and the success audit.');}
 finally{await db.prepare('DROP TRIGGER owner_access_atomic_failure').run();}
 const exportBefore=await state();let exportReached=false;
 const privateExport=await helpers(['lib/server/backup-export.ts','lib/server/audit.ts','app/api/admin/backup/route.ts'],['GET'],{hooks:{beforeRun:async sql=>{if(sql.startsWith('INSERT INTO audit_events')){exportReached=true;await revokeOwner();}}}});
 const exportDenied=await privateExport.GET(new Request(origin.origin+'/api/admin/backup?scope=full&confirm=yes',{headers:{Accept:'application/json'}}));
 same(exportDenied.status,403,'Owner loss after reading records refuses the full private export response.');check(exportReached,'The completed export reached its final guarded audit.');
 check(!(await exportDenied.text()).includes('"tables"'),'Denied full exports return no private record payload.');same(await state(),exportBefore,'Denied exports preserve all records and record no false success audit.');await setOwner();
 const backups=()=>helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['createSavedBackup','readSavedBackup','removeSavedBackup']);
 let wrote=0,reserved=false;const reservationId=randomUUID(),beforeReservation=await state();
 const reservation=await helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['createSavedBackup'],{hooks:{beforeRun:async sql=>{if(sql.startsWith('INSERT INTO catalog_backups')){reserved=true;await revokeOwner();}}},bucket:{put:async()=>{wrote++;}}});
 await denied(reservation.createSavedBackup(actor(OWNER),reservationId),403,'Backup permission is guarded at slot reservation.');
 check(reserved,'The actual backup reservation was attempted.');same(wrote,0,'Denied reservations start no R2 write.');same(await state(),beforeReservation,'Denied reservations leave no backup row or audit.');await setOwner();
 let put=0,cleaned=0;const pendingId=randomUUID();
 const pending=await helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['createSavedBackup'],{bucket:{put:async(...args)=>{put++;await storage.put(...args);await revokeOwner();},delete:async key=>{cleaned++;await storage.delete(key);}}});
 await denied(pending.createSavedBackup(actor(OWNER),pendingId),403,'Owner loss during R2 write prevents ready publication.');
 const pendingRow=await first('SELECT * FROM catalog_backups WHERE id=?',pendingId);
 same(put,1,'The controlled R2 copy was actually written.');same(cleaned,1,'Unpublished copied bytes receive cleanup.');
 same(pendingRow.status,'failed','An interrupted authorized reservation remains clearly incomplete.');
 same(await storage.head(pendingRow.object_key),null,'A denied ready copy is not exposed from storage.');
 same((await first("SELECT COUNT(*) n FROM audit_events WHERE action='backup.save' AND target_id=?",pendingId)).n,0,'Denied publication writes no successful backup audit.');await setOwner();
 const good=await backups(),goodId=randomUUID(),goodCopy=await good.createSavedBackup(actor(OWNER),goodId);
 same(goodCopy.status,'ready','Authorized catalog copies still complete.');same((await good.readSavedBackup(actor(OWNER),goodId)).backup.id,goodId,'Authorized verified downloads still work.');
 const privateRead=await helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['readSavedBackup'],{bucket:{get:async key=>{const object=await storage.get(key);await revokeOwner();return object;}}});
 await denied(privateRead.readSavedBackup(actor(OWNER),goodId),403,'Owner loss during reading refuses the private backup response.');await setOwner();
 const originalBytes=Buffer.from(await (await storage.get(goodCopy.object_key)).arrayBuffer());let deletes=0;
 const refusedRemoval=await helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['removeSavedBackup'],{hooks:{beforeRun:async sql=>{if(sql.startsWith("UPDATE catalog_backups SET status='deleting'"))await revokeOwner();}},bucket:{delete:async key=>{deletes++;await storage.delete(key);}}});
 await denied(refusedRemoval.removeSavedBackup(actor(OWNER),goodId),403,'Owner loss before deletion reservation refuses removal.');
 same(deletes,0,'No unauthorized provider deletion starts.');same(await first('SELECT * FROM catalog_backups WHERE id=?',goodId),plain(goodCopy),'Refused reservation preserves all metadata.');same(Buffer.from(await (await storage.get(goodCopy.object_key)).arrayBuffer()),originalBytes,'Refused removal preserves copied bytes.');await setOwner();
 const failedRemoval=await helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['removeSavedBackup'],{bucket:{delete:async()=>{throw new Error('Controlled storage failure.');}}});
 await denied(failedRemoval.removeSavedBackup(actor(OWNER),goodId),503,'An issued cleanup failure has explicit retry guidance.');
 same((await first('SELECT status FROM catalog_backups WHERE id=?',goodId)).status,'deleting','Incomplete deletion keeps its reservation.');
 const pendingPage=await request('/admin/backups');check(pendingPage.text.includes('Finish removal'),'The native Owner page explains how to finish interrupted cleanup.');
 same((await first("SELECT COUNT(*) n FROM audit_events WHERE action='backup.remove' AND target_id=?",goodId)).n,0,'Failed cleanup does not claim removal success.');
 await good.removeSavedBackup(actor(OWNER),goodId);same(await first('SELECT id FROM catalog_backups WHERE id=?',goodId),null,'An authorized retry finishes metadata removal.');same(await storage.head(goodCopy.object_key),null,'The retry finishes physical cleanup.');
 same((await first("SELECT COUNT(*) n FROM audit_events WHERE action='backup.remove' AND target_id=?",goodId)).n,1,'Completed retry records exactly one removal.');
 const reservedId=randomUUID(),reservedCopy=await good.createSavedBackup(actor(OWNER),reservedId);
 const finish=await helpers(['lib/server/backup-export.ts','lib/server/catalog-backups.ts'],['removeSavedBackup'],{bucket:{delete:async key=>{await revokeOwner();await storage.delete(key);}}});
 await finish.removeSavedBackup(actor(OWNER),reservedId);
 same(await first('SELECT id FROM catalog_backups WHERE id=?',reservedId),null,'An already authorized destructive reservation may finish after I/O starts.');
 same(await storage.head(reservedCopy.object_key),null,'Already issued deletion is cleaned consistently.');
 same((await first("SELECT COUNT(*) n FROM audit_events WHERE action='backup.remove' AND target_id=?",reservedId)).n,1,'Authorized reserved cleanup has one truthful audit.');await setOwner();
 console.log('Checking recovery and billing at their exact commit boundaries.');
 let stageReached=false;
 const deniedStage=await helpers(['lib/server/recovery.ts'],['parseRecoveryBackup','stageRecovery'],{hooks:{beforeBatch:async sql=>{if(sql.some(s=>s.startsWith('INSERT INTO catalog_recoveries'))){stageReached=true;await revokeOwner();}}}});
 const stageBefore=await state();await denied(deniedStage.stageRecovery(actor(OWNER),'fixture.json',deniedStage.parseRecoveryBackup(backupText)),403,'Current Owner is required to commit a new recovery preview.');
 check(stageReached,'The preview transaction was actually reached.');same(await state(),stageBefore,'Denied staging preserves existing previews and all catalog state.');await setOwner();
 let applyReached=false;
 const recovery=await helpers(['lib/server/recovery.ts'],['applyRecovery'],{hooks:{beforeBatch:async sql=>{if(sql.some(s=>s.startsWith('UPDATE catalog_recoveries SET applied_at'))){applyReached=true;await revokeOwner();}}}});
 const applyBefore=await state();await denied(recovery.applyRecovery(actor(OWNER),recoveryId),403,'Owner loss prevents the recovery apply reservation.');
 check(applyReached,'The actual recovery apply transaction was reached.');same(await state(),applyBefore,'Denied recovery preserves jobs, titles, episodes and audits.');await setOwner();
 const recoveryAllowed=await helpers(['lib/server/recovery.ts'],['applyRecovery']);
 same((await recoveryAllowed.applyRecovery(actor(OWNER),recoveryId)).titles,1,'Freshly authorized original recovery remains usable.');
 same((await recoveryAllowed.applyRecovery(actor(OWNER),recoveryId)).titles,1,'Completed recovery retries retain the original result.');
 same((await first("SELECT COUNT(*) n FROM audit_events WHERE action='catalog.recover' AND target_id=?",recoveryId)).n,1,'Recovery has one successful audit.');
 const reviewBefore=await state();let reviewReached=false;
 const billing=await helpers(['lib/server/billing-orders.ts'],['recordBillingReview'],{hooks:{beforeRun:async sql=>{if(sql.startsWith('INSERT INTO audit_events')){reviewReached=true;await revokeOwner();}}}});
 await denied(billing.recordBillingReview(actor(OWNER),'owner-access-order','owner-access-event',hash('owner-access-event'),'Should not record'),403,'Owner loss blocks operator review at audit commit.');
 check(reviewReached,'The actual operator review insert was reached.');same(await state(),reviewBefore,'Denied review preserves payment/entitlement records and audits.');await setOwner();
 let orderReached=false;
 const orderBefore=await state(),ledger=await helpers(['lib/billing.ts','lib/server/billing-plan.ts','lib/server/billing-ledger.ts'],['createBillingOrder'],{hooks:{beforeRun:async sql=>{if(sql.startsWith('INSERT INTO billing_orders')){orderReached=true;await revokeOwner();}}}});
 await denied(ledger.createBillingOrder(uid(OWNER),randomUUID(),'safepay','sandbox',hash(rawPlan),'monthly','owner'),403,'Owner-only sandbox creation guards its actual invoice reservation.');
 check(orderReached,'The sandbox invoice reservation was reached.');same(await state(),orderBefore,'Denied reservation creates no pending test invoice.');await setOwner();
 const authorizedLedger=await helpers(['lib/billing.ts','lib/server/billing-plan.ts','lib/server/billing-ledger.ts'],['createBillingOrder']);
 const requestId=randomUUID(),testOrder=await authorizedLedger.createBillingOrder(uid(OWNER),requestId,'safepay','sandbox',hash(rawPlan),'monthly','owner');
 same(testOrder.period_months,1,'Authorized monthly sandbox invoices preserve calendar duration.');same(testOrder.amount_minor,100,'The $1 draft is unchanged by permission repairs.');
 await revokeOwner();await denied(authorizedLedger.createBillingOrder(uid(OWNER),requestId,'safepay','sandbox',hash(rawPlan),'monthly','owner'),403,'Revoked Owners cannot reopen an already saved sandbox retry.');await setOwner();
 same((await authorizedLedger.createBillingOrder(uid(OWNER),requestId,'safepay','sandbox',hash(rawPlan),'monthly','owner')).id,testOrder.id,'Reauthorized retry still uses the original invoice.');
 same(externalCalls,0,'Permission checks never contact a merchant or external account.');check(!(await query('PRAGMA foreign_key_check')).length,'Fixture relationships remain intact.');
}finally{await runtime?.dispose();await rm(temp,{recursive:true,force:true});}
console.log('PASS: '+checks+' isolated Owner, malformed-account, final-transaction and storage-retry checks.');
