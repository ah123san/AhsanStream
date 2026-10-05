// Current account permissions and privacy at commit. Fresh loopback fixtures only.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {createHash,randomUUID,webcrypto} from 'node:crypto';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Viewer-write verification accepts no live target, credentials or existing storage.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'viewer-write-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('member','viewer-write@example.test'),OTHER=identity('other','viewer-other@example.test');
const uid=user=>user['oai-authenticated-user-id'];
const actor=user=>({userId:uid(user),email:user['oai-authenticated-user-email'],fullName:null});
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-viewer-write-'));
let runtime,db,origin,checks=0,external=0;
// Source helpers return JSON-shaped data across a VM realm; compare its values.
const plain=value=>value&&typeof value==='object'?JSON.parse(JSON.stringify(value)):value;
const same=(a,b,message)=>{assert.deepEqual(plain(a),plain(b),message);checks++;};
const check=(a,message)=>{assert.ok(a,message);checks++;};
async function request(route,{user=VIEWER,method='GET',data,body,native=false,json=false}={}){
 assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',Connection:'close',...(user||{})};
 if(method!=='GET'){headers.Origin=origin.origin;headers['Content-Type']=json?'application/json':'application/x-www-form-urlencoded';}
 if(data!==undefined)body=json?JSON.stringify(data):new URLSearchParams(data);
 const response=await fetch(new URL(route,origin),{method,headers,body,redirect:'manual',signal:AbortSignal.timeout(15000),...(body instanceof ReadableStream?{duplex:'half'}:{})});
 const text=await response.text();return {status:response.status,text,headers:response.headers,json:()=>JSON.parse(text)};
}
const storedProfile=(user=VIEWER)=>db.prepare('SELECT * FROM profiles WHERE user_id=?').bind(uid(user)).first();
const storedProgress=(user=VIEWER)=>db.prepare('SELECT * FROM watch_progress WHERE user_id=? ORDER BY title_id,episode_id').bind(uid(user)).all().then(r=>r.results);
async function setPreferences(raw,user=VIEWER){await db.prepare('UPDATE profiles SET preferences=? WHERE user_id=?').bind(raw,uid(user)).run();}
async function setAccess(role='member',status='active',user=VIEWER){await db.prepare('UPDATE members SET role=?,status=? WHERE user_id=?').bind(role,status,uid(user)).run();}
async function changeStatus(value){
 const member=await db.prepare('SELECT * FROM members WHERE user_id=?').bind(uid(VIEWER)).first();
 const response=await request('/api/admin/members',{user:OWNER,method:'POST',data:{action:'status',user_id:uid(VIEWER),email:member.email,status:value,expected_role:member.role,expected_status:member.status,confirm:'yes'}});
 same(response.status,200,'Only the actual fixture Owner controls supported suspension/reauthorization.');
}
async function business(){
 const tables=['profiles','library_items','watch_progress','support_tickets','support_messages','billing_orders','billing_events','audit_events','titles','episodes','assets','catalog_backups','catalog_recoveries'];
 return (await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(r=>r.results);
}
async function delayed(route,data,{json=false,native=false}={}){
 await db.prepare('UPDATE members SET last_seen_at=0 WHERE user_id=?').bind(uid(VIEWER)).run();
 const content=Buffer.from(json?JSON.stringify(data):new URLSearchParams(data).toString());let controller;
 const body=new ReadableStream({start(c){controller=c;c.enqueue(content.subarray(0,1));}});
 const pending=request(route,{method:'POST',body,json,native});
 try{
  const deadline=Date.now()+5000;
  while(!(await db.prepare('SELECT last_seen_at FROM members WHERE user_id=?').bind(uid(VIEWER)).first()).last_seen_at){if(Date.now()>deadline)throw new Error('Actual entry authorization was not observed.');await new Promise(r=>setTimeout(r,10));}
  await changeStatus('suspended');const before=await business();controller.enqueue(content.subarray(1));controller.close();
  const result=await pending;same(result.status,403,'Suspension while receiving input denies '+route);same(await business(),before,'Denied delayed input preserves all business records/audits: '+route);
  check(result.text.includes('permissions changed'),'The late denial explains changed access.');
  if(native)check(result.headers.get('Content-Type').startsWith('text/html'),'Native late denial preserves accessible form-error HTML.');
  await changeStatus('active');return result;
 }catch(error){controller.error(error);await pending.catch(()=>{});throw error;}
}
async function helpers({beforeBatch,beforeInvoice,billing=false}={}){
 class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const context=vm.createContext({HttpError,Date,JSON,Number,Array,Set,crypto:webcrypto,TextEncoder,cache:callback=>callback,
  row:async(sql,...values)=>db.prepare(sql).bind(...values).first(),now:()=>Math.floor(Date.now()/1000),
  database:()=>({prepare:sql=>{const statement=db.prepare(sql);if(beforeInvoice&&sql.startsWith('INSERT INTO billing_orders'))return {bind:(...values)=>({run:async()=>{await beforeInvoice();return statement.bind(...values).run();}})};return statement;},batch:async statements=>{if(beforeBatch)await beforeBatch();return db.batch(statements);}})});
 for(const file of ['lib/preferences.ts','lib/server/write-access.ts','lib/server/account-writes.ts',...(billing?['lib/billing.ts','lib/server/billing-plan.ts','lib/server/billing-ledger.ts']:[])]){
  const source=await readFile(path.join(projectRoot,file),'utf8'),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(code,context,{filename:file});
 }
 return vm.runInContext('({writePermission,requireWriteAccess,savePreferences,saveProfile,saveLibraryItem,saveWatchProgress,readPreferences'+(billing?',createBillingOrder,attachPaymentReference,recordConfirmedBillingEvent':'')+'})',context);
}
const display={section:'display',language:'en',theme:'light',textSize:'large',contrast:'high',cardSize:'compact',reduceMotion:'yes'};
const playback={section:'playback',playbackSpeed:'1.5',volume:'35',subtitleSize:'large',dataSaver:'yes',keyboardShortcuts:'yes'};
const privacy={section:'privacy',historyEnabled:'yes',rememberProgress:'yes'};
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-viewer-writes',outboundService:async()=>{external++;return new Response('External fixture calls are blocked.',{status:502});}});
 origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='members'").all()).results.length,'Only new empty fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin',{user:OWNER})).status,200,'The fixture Owner uses existing verified identity.');
 for(const user of [VIEWER,OTHER])same((await request('/profile',{user})).status,200,'Separate ordinary fixture accounts initialize.');
 const marker={historyEnabled:true,rememberProgress:true,theme:'dark',volume:80,unknown:{keep:['private',false,null]},favoriteGenres:['Drama']};
 await db.batch([VIEWER,OTHER].map(user=>db.prepare("INSERT INTO profiles (user_id,display_name,avatar_color,avatar_style,preferences,created_at,updated_at) VALUES (?,'Original profile','violet','film',?,1,1)").bind(uid(user),JSON.stringify(marker))));
 await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,created_at,updated_at) VALUES ('viewer-series','Fixture series','series',2026,'1 episode','Local metadata only','[\"Drama\"]','English','published',1,1)").run();
 await db.prepare("INSERT INTO episodes (id,title_id,season,number,title,duration,description,video_url) VALUES ('viewer-episode','viewer-series',1,1,'Fixture episode','52 sec','Local metadata only','https://fixture.invalid/video.mp4')").run();
 const otherBefore=await storedProfile(OTHER);
 console.log('Checking ordinary own-account routes, native forms and valid retries.');
 const saved=await request('/api/account/preferences',{method:'POST',data:{...display,user_id:uid(OTHER)}});same(saved.status,200,'Valid display changes still save.');same(saved.json().preferences.theme,'light','Only the confirmed display patch is returned.');
 same(JSON.parse((await storedProfile()).preferences).unknown,marker.unknown,'Valid unknown/nested preference fields remain.');same(await storedProfile(OTHER),otherBefore,'Submitted account IDs cannot change another profile.');
 same((await request('/api/account/profile',{method:'POST',data:{display_name:'Own profile',avatar_color:'blue',avatar_style:'star',user_id:uid(OTHER)}})).status,200,'Profile editing changes only the verified account.');
 const own=await storedProfile();same([own.display_name,own.avatar_color,own.avatar_style,own.created_at],['Own profile','blue','star',1],'Profile metadata is saved without replacing its creation time.');same(JSON.parse(own.preferences).unknown,marker.unknown,'Profile editing preserves existing preferences.');
 same((await request('/api/library',{method:'POST',data:{action:'add',title_id:'sintel',user_id:uid(OTHER)}})).status,200,'Own saved-list addition remains available.');
 same((await request('/api/library',{method:'POST',data:{action:'add',title_id:'sintel'}})).status,200,'Repeated additions remain idempotent.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE user_id=?').bind(uid(VIEWER)).first()).n,1,'Repeated additions store one own item.');same((await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE user_id=?').bind(uid(OTHER)).first()).n,0,'Another account’s list remains untouched.');
 same((await request('/api/library',{method:'POST',native:true,data:{action:'remove',title_id:'sintel',return_to:'/library'}})).status,303,'Native own-list removal retains its redirect.');same((await request('/api/library',{method:'POST',data:{action:'remove',title_id:'sintel'}})).status,200,'Repeated removals remain idempotent.');
 same((await request('/api/progress',{method:'POST',json:true,data:{titleId:'sintel',position:53,duration:52,user_id:uid(OTHER)}})).status,200,'Valid movie progress saves in the verified account.');
 same((await storedProgress())[0].position,52,'Progress retains its existing duration clamp.');same(await storedProgress(OTHER),[],'Another account’s history is untouched.');
 same((await request('/api/progress',{method:'POST',json:true,data:{titleId:'viewer-series',episodeId:'viewer-episode',position:10,duration:52}})).status,200,'Valid series-episode progress still saves.');
 const beforeInvalid=await business();same((await request('/api/progress',{method:'POST',json:true,data:{titleId:'viewer-series',episodeId:'other-episode',position:10,duration:52}})).status,404,'A wrong episode remains unavailable.');same(await business(),beforeInvalid,'Invalid progress preserves all business records.');
 same((await request('/api/account/preferences',{method:'POST',native:true,data:display})).status,303,'Native settings keep their existing redirect.');
 for(const [route,data,options] of [
  ['/api/account/preferences',display,{}],['/api/account/preferences',{section:'privacy'},{}],
  ['/api/account/profile',{display_name:'Refused pending profile',avatar_color:'amber',avatar_style:'film'},{native:true}],
  ['/api/library',{action:'add',title_id:'sintel'},{}],['/api/library',{action:'remove',title_id:'sintel'},{native:true}],
  ['/api/progress',{titleId:'sintel',position:17,duration:52},{json:true}],['/api/progress',{titleId:'viewer-series',episodeId:'viewer-episode',position:17,duration:52},{json:true}]
 ])await delayed(route,data,options);
 console.log('Checking all current viewer roles/statuses and stable Owner exception.');
 const code=await helpers();
 for(const role of ['member','editor','support','admin','owner','unknown',''])for(const status of ['active','suspended','unknown','']){
  await setAccess(role,status);const expected=status==='active'&&['member','editor','support','admin'].includes(role),guard=code.writePermission({...actor(VIEWER),email:OWNER['oai-authenticated-user-email']},'viewer');
  same((await db.prepare('SELECT '+guard.clause+' AS allowed').bind(...guard.values).first()).allowed,expected?1:0,'Viewer mutation permission uses current stable ID and known active role.');
  same(await code.requireWriteAccess(actor(VIEWER),'viewer').then(()=>200,e=>e.status),expected?200:403,'Uncached access agrees with the bound viewer predicate.');
 }
 await setAccess();
 for(const status of ['active','suspended','unknown','']){await setAccess('unknown',status,OWNER);same(await code.requireWriteAccess(actor(OWNER),'viewer').then(()=>200,e=>e.status),200,'The verified stable Owner keeps the existing viewer exception.');}
 await setAccess('member','active',OWNER);same(await code.requireWriteAccess({userId:'viewer-write-unregistered'},'viewer').then(()=>200,e=>e.status),403,'Unknown IDs cannot create account data.');
 console.log('Checking final-transaction permission changes, including completed own-list retries.');
 for(const [label,invoke] of [
  ['profile',api=>api.saveProfile(actor(VIEWER),'Refused final profile','amber','star')],
  ['preferences',api=>api.savePreferences(actor(VIEWER),{theme:'dark'})],
  ['list add',api=>api.saveLibraryItem(actor(VIEWER),'sintel','add')],
  ['list remove',api=>api.saveLibraryItem(actor(VIEWER),'sintel','remove')],
  ['progress',api=>api.saveWatchProgress(actor(VIEWER),'sintel','',31,52)]
 ]){
  await setAccess();await setPreferences(JSON.stringify(marker));const before=await business();let reached=false;
  const guarded=await helpers({beforeBatch:async()=>{reached=true;await setAccess('member','suspended');}});
  same(await invoke(guarded).then(()=>200,e=>e.status),403,'Final mutation refuses late suspension: '+label);check(reached,'The actual final batch was reached: '+label);same(await business(),before,'No denied mutation or success audit is committed: '+label);await setAccess();
 }
 for(const invalid of ['{broken-json','[]','null','"text"','true','']){
  await setPreferences(invalid);const before=await storedProfile();
  const response=await request('/api/account/preferences',{method:'POST',data:display});same(response.status,200,'An explicit valid settings save repairs a malformed/non-object preference document.');
  const after=await storedProfile(),parsed=JSON.parse(after.preferences);same(parsed.theme,'light','The selected preference is saved after repair.');same([after.display_name,after.avatar_color,after.avatar_style,after.created_at],[before.display_name,before.avatar_color,before.avatar_style,before.created_at],'Repair preserves the existing profile metadata.');same(await storedProfile(OTHER),otherBefore,'Repair never touches the other account.');
 }
 console.log('Checking concurrent preference sections and exact duplicate-key/privacy semantics.');
 await setPreferences(JSON.stringify(marker));
 for(const forms of [[display,{section:'privacy'}],[playback,{section:'genres',favoriteGenres:'Mystery'}]]){
  const responses=await Promise.all(forms.map(data=>request('/api/account/preferences',{method:'POST',data})));same(responses.map(r=>r.status),[200,200],'Two different settings sections can save concurrently without a lost update.');
 }
 const mixed=JSON.parse((await storedProfile()).preferences);same([mixed.theme,mixed.textSize,mixed.historyEnabled,mixed.rememberProgress,mixed.playbackSpeed,mixed.volume,mixed.favoriteGenres],['light','large',false,false,1.5,35,['Mystery']],'All concurrent section values survive together.');same(mixed.unknown,marker.unknown,'Concurrent saves preserve unknown existing fields.');
 const disabled=await request('/api/progress',{method:'POST',json:true,data:{titleId:'sintel',position:40,duration:52}});same(disabled.json(),{saved:false,disabled:true},'Current history-off returns honest disabled feedback.');
 for(const [raw,expected] of [['{"historyEnabled":true,"historyEnabled":false}',false],['{"historyEnabled":false,"historyEnabled":true}',true],['{"historyEnabled":0}',true],['{broken-json',true]]){
  await setPreferences(raw);const before=await storedProgress();const result=await code.saveWatchProgress(actor(VIEWER),'sintel','',22,52);same(result.saved,expected,'Progress follows the same strict parsed preference semantics as the UI.');if(!expected)same(await storedProgress(),before,'Last-key false keeps existing watch history unchanged.');
 }
 await setPreferences('{"historyEnabled":true,"historyEnabled":false,"unknown":{"keep":7}}');
 same((await request('/api/account/preferences',{method:'POST',data:privacy})).status,200,'Explicit privacy save canonicalizes an older duplicate-key document.');
 const canonical=JSON.parse((await storedProfile()).preferences);same(canonical.historyEnabled,true,'The saved privacy choice is visible on subsequent reads.');same(canonical.unknown,{keep:7},'Duplicate-key repair preserves valid unknown data.');same((await request('/api/account/preferences')).json().preferences.historyEnabled,true,'The actual preferences API matches the stored explicit choice.');
 console.log('Changing privacy through the actual built route just before source-helper commit.');
 await setPreferences(JSON.stringify(marker));const beforeOff=await storedProgress();let privacyBoundary=0;
 const off=await helpers({beforeBatch:async()=>{privacyBoundary++;if(privacyBoundary===1)same((await request('/api/account/preferences',{method:'POST',data:{section:'privacy'}})).status,200,'The built privacy route turns history off before the pending progress batch.');}});
 same(await off.saveWatchProgress(actor(VIEWER),'sintel','',41,52),{saved:false,disabled:true},'Privacy changed after preflight cannot record the pending position.');same(await storedProgress(),beforeOff,'The pending privacy-denied save preserves all old progress.');same(privacyBoundary,1,'Disabled retry does not attempt another history mutation.');
 await setPreferences(JSON.stringify(marker));let displayBoundary=0;
 const changing=await helpers({beforeBatch:async()=>{displayBoundary++;if(displayBoundary===1)same((await request('/api/account/preferences',{method:'POST',data:display})).status,200,'A concurrent actual display save completes before progress commit.');}});
 same(await changing.saveWatchProgress(actor(VIEWER),'sintel','',42,52),{saved:true},'Unrelated changed preferences can retry valid progress safely.');same(displayBoundary,2,'Progress retries the changed raw snapshot once.');same(JSON.parse((await storedProfile()).preferences).theme,'light','Progress never overwrites the concurrent appearance save.');
 let profileBoundary=0;await setPreferences(JSON.stringify(marker));
 const mixedProfile=await helpers({beforeBatch:async()=>{profileBoundary++;if(profileBoundary===1)same((await request('/api/account/profile',{method:'POST',data:{display_name:'Concurrent valid profile',avatar_color:'emerald',avatar_style:'film'}})).status,200,'A concurrent actual profile edit keeps the preference document.');}});
 await mixedProfile.savePreferences(actor(VIEWER),{theme:'light'});same((await storedProfile()).display_name,'Concurrent valid profile','Settings preserve independent concurrent profile metadata.');same(JSON.parse((await storedProfile()).preferences).theme,'light','The valid concurrent settings value is retained.');
 for(const kind of ['preferences','progress']){
  await setPreferences(JSON.stringify(marker));const beforeProgress=await storedProgress();let boundaries=0;
  const churn=await helpers({beforeBatch:async()=>{boundaries++;await setPreferences(JSON.stringify({...marker,concurrentValue:boundaries}));}});
  const result=await (kind==='preferences'?churn.savePreferences(actor(VIEWER),{theme:'light'}):churn.saveWatchProgress(actor(VIEWER),'sintel','',49,52)).then(()=>200,e=>e.status);
  same(result,409,'Repeated concurrent preference changes produce a finite honest conflict: '+kind);same(boundaries,3,'Conflicting writes are bounded to three atomic attempts: '+kind);same(await storedProgress(),beforeProgress,'Unconfirmed attempts cannot change history: '+kind);same(JSON.parse((await storedProfile()).preferences).concurrentValue,3,'A refused write never overwrites the newer preference snapshot: '+kind);
 }
 const beforeRetry=JSON.parse((await storedProfile()).preferences);await code.savePreferences(actor(VIEWER),{theme:'light'});same(JSON.parse((await storedProfile()).preferences),{...beforeRetry,theme:'light'},'An explicit valid retry merges the latest document without losing data.');
 console.log('Checking the actual customer invoice reservation and already-confirmed financial facts.');
 const rawPlan=JSON.stringify({version:2,monthlyAmountMinor:100,annualAmountMinor:1000,currency:'USD',renewal:'manual',status:'draft'}),planHash=createHash('sha256').update(rawPlan).digest('hex');
 await db.prepare("INSERT INTO settings (key,value) VALUES ('annual_membership_plan',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(rawPlan).run();
 const beforeInvoice=await business();let invoiceBoundary=false;
 const refusedInvoice=await helpers({billing:true,beforeInvoice:async()=>{invoiceBoundary=true;await setAccess('member','suspended');}});
 same(await refusedInvoice.createBillingOrder(uid(VIEWER),randomUUID(),'safepay','live',planHash,'monthly','viewer').then(()=>200,e=>e.status),403,'Suspension immediately before the actual INSERT cannot reserve a customer invoice.');check(invoiceBoundary,'The actual customer reservation statement was reached.');same(await business(),beforeInvoice,'Refused invoice reservation preserves every record/audit.');
 await setAccess();const financial=await helpers({billing:true}),requestId=randomUUID();
 const invoice=await financial.createBillingOrder(uid(VIEWER),requestId,'safepay','live',planHash,'monthly','viewer');same([invoice.user_id,invoice.amount_minor,invoice.currency,invoice.period_months],[uid(VIEWER),100,'USD',1],'A valid customer reservation retains its verified account and $1 month snapshot.');
 await setAccess('member','suspended');const savedInvoice=await business();same(await financial.createBillingOrder(uid(VIEWER),requestId,'safepay','live',planHash,'monthly','viewer').then(()=>200,e=>e.status),403,'An already reserved customer request still needs current access to reopen.');same(await business(),savedInvoice,'Denied completed checkout retry preserves its original invoice.');
 await setAccess();same((await financial.createBillingOrder(uid(VIEWER),requestId,'safepay','live',planHash,'monthly','viewer')).id,invoice.id,'Reauthorized reservation retry keeps the original invoice ID.');
 const reference='viewer-reference-'+randomUUID();await financial.attachPaymentReference(invoice.id,reference);await setAccess('member','suspended');
 const confirmed=await financial.recordConfirmedBillingEvent({provider:'safepay',environment:'live',eventId:'viewer-event-'+randomUUID(),orderId:invoice.id,reference,kind:'paid',amountMinor:100,currency:'USD'});
 same(confirmed.applied,true,'A trusted verified financial fact remains recordable after suspension; permission does not erase a charged outcome.');same((await db.prepare('SELECT status FROM billing_orders WHERE id=?').bind(invoice.id).first()).status,'paid','The original invoice retains its confirmed financial state.');same(await financial.requireWriteAccess(actor(VIEWER),'viewer').then(()=>200,e=>e.status),403,'A confirmed payment cannot bypass suspended viewer access.');await setAccess();
 await code.saveLibraryItem(actor(VIEWER),'sintel','add');const completeBefore=await business();await setAccess('member','suspended');same(await code.saveLibraryItem(actor(VIEWER),'sintel','add').then(()=>200,e=>e.status),403,'An already-completed list addition still requires current access.');same(await business(),completeBefore,'A denied completed retry preserves the accepted record.');
 for(const route of ['/api/account/preferences','/api/account/profile','/api/library','/api/progress'])same((await request(route,{method:'POST',data:{},json:route==='/api/progress'})).status,403,'Suspended ordinary writes remain denied before input handling.');
 same((await request('/api/account/manage',{method:'POST',data:{action:'clear-history',confirm:'yes'}})).status,200,'Existing suspended own-data deletion remains intentionally available.');same(await storedProgress(),[],'Suspended deletion removes only the viewer’s own history.');same(await storedProfile(OTHER),otherBefore,'All flows preserve the other account’s private profile.');
 await setAccess();same((await request('/api/account/preferences',{method:'POST',data:display,user:null})).status,401,'Anonymous preference writes still require sign-in.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture references remain valid.');same(external,0,'No external provider/media requests are issued.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated current-viewer, atomic settings, privacy, delayed suspension and own-data preservation checks. Hosted accounts, devices and service capacity remain separate.');
