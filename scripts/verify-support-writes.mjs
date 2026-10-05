// Disposable local D1/R2 only; no deployed URL or existing state is accepted.
import assert from 'node:assert/strict';
import { randomUUID,webcrypto } from 'node:crypto';
import vm from 'node:vm';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Support-write verification accepts no target or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'support-write-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','write-viewer@example.test'),OTHER=identity('other','write-other@example.test'),SUPPORT=identity('support','write-support@example.test'),EDITOR=identity('editor','write-editor@example.test'),SUSPENDED=identity('suspended','write-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-support-writes-'));
let runtime,db,checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,{user=VIEWER,method='GET',data,native=false,origin:sourceOrigin}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};
 if(method!=='GET'){headers.Origin=sourceOrigin===null?'':sourceOrigin||origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function get(route,user=VIEWER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(route,data,{status=200,...options}={}){const result=await request(route,{method:'POST',data,...options});same(result.status,status,route);return result;}
async function ticket(id,user=VIEWER,count=0){
 const time=Math.floor(Date.now()/1000)-100;
 await db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(id,user['oai-authenticated-user-id'],'account','Private '+id,'Original private request '+id,'resolved',time,time).run();
 if(count)await db.batch(Array.from({length:count},(_,i)=>db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,0,?)').bind(id+'-reply-'+i,id,user['oai-authenticated-user-id'],'Original reply '+i,time)));
}
async function count(id){return (await db.prepare('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?').bind(id).first()).n;}
async function state(){
 const tables=['support_tickets','support_messages','audit_events'];
 return (await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY id')))).map(result=>result.results);
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-support-write-fixture'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 await get('/admin',OWNER);for(const user of [VIEWER,OTHER,SUPPORT,EDITOR,SUSPENDED])await get('/profile',user);
 await db.batch([db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 console.log('Checking simultaneous replies at the existing 100-message boundary.');
 for(let round=0;round<3;round++){
  const id='limit-race-'+round;await ticket(id,VIEWER,99);
  const results=await Promise.all(Array.from({length:8},(_,index)=>request('/api/support',{method:'POST',data:{action:'reply',ticket_id:id,request_id:randomUUID(),message:'Concurrent reply number '+index}})));
  const total=await count(id);console.log('Boundary round '+round+': '+total+' stored replies, statuses '+results.map(result=>result.status).join(',')+'.');
  same(total,100,'Concurrent viewer replies cannot exceed the saved conversation limit.');
  same(results.filter(result=>result.status===200).length,1,'Only the final available reply slot succeeds.');
  check(results.every(result=>[200,429].includes(result.status)),'Other boundary replies receive a meaningful limit response.');
 }

 function field(html,name){const value=html.match(new RegExp('name="'+name+'"[^>]*value="([^"]*)"'))?.[1];check(value,'The '+name+' hidden field renders.');return value;}
 console.log('Checking reply retry IDs and preserving later staff/viewer changes.');
 await ticket('retry-viewer');
 const viewerForm=await get('/support/retry-viewer'),replyId=field(viewerForm,'request_id'),reply={action:'reply',ticket_id:'retry-viewer',request_id:replyId,message:'One viewer reply across retries.'};
 await post('/api/support',reply);const firstMessage=await db.prepare('SELECT * FROM support_messages WHERE id=?').bind(replyId).first();same(await count('retry-viewer'),1,'The first viewer send appends exactly one message.');
 await post('/api/admin/support',{ticket_id:'retry-viewer',status:'resolved',message:'Staff reviewed the viewer request.',request_id:randomUUID()},{user:SUPPORT});
 const resolved=await state();await post('/api/support',reply);same(await state(),resolved,'A completed viewer retry preserves later staff status/replies and saved timestamps.');
 same((await db.prepare('SELECT * FROM support_messages WHERE id=?').bind(replyId).first()),firstMessage,'A retried message preserves its original record.');
 await post('/api/support',{...reply,message:'Changed text using the same reply ID.'},{status:409});same(await state(),resolved,'Changed-content retry rejects without data loss.');
 await ticket('other-reply',OTHER);
 for(const [user,id] of [[OTHER,'retry-viewer'],[VIEWER,'other-reply']])await post('/api/support',{...reply,ticket_id:id},{user,status:404});
 await post('/api/support',{...reply,ticket_id:'other-reply'},{user:OTHER,status:409});
 const invalidBefore=await state();await post('/api/support',{...reply,request_id:'bad-id'},{status:400});same(await state(),invalidBefore,'Invalid IDs are rejected before a send.');
 const repeatedId=new URLSearchParams(reply);repeatedId.append('request_id',randomUUID());
 await post('/api/support',repeatedId,{status:400});
 await post('/api/admin/support',new URLSearchParams([['ticket_id','retry-viewer'],['status','resolved'],['request_id',randomUUID()],['request_id',randomUUID()]]),{user:SUPPORT,status:400});
 same(await state(),invalidBefore,'Ambiguous repeated retry IDs cannot write viewer/staff messages.');
 const staffForm=await get('/admin/support/retry-viewer',SUPPORT),staffId=field(staffForm,'request_id'),version=field(staffForm,'ticket_version');
 check(/^[a-f0-9]{64}$/.test(version),'Staff forms carry a comparison token.');
 const response={ticket_id:'retry-viewer',status:'in_progress',message:'One staff response across retries.',request_id:staffId,ticket_version:version};
 await post('/api/admin/support',response,{user:SUPPORT});
 await post('/api/support',{action:'reply',ticket_id:'retry-viewer',request_id:randomUUID(),message:'A later viewer reply reopens the request.'});
 const reopened=await state();await post('/api/admin/support',response,{user:SUPPORT,native:true,status:303});same(await state(),reopened,'A completed staff retry does not resolve or overwrite a later viewer reply.');
 await post('/api/admin/support',{...response,message:'Different staff response reusing the ID.'},{user:SUPPORT,status:409});same(await state(),reopened,'A changed staff retry writes neither message nor audit.');
 const savedAudit=await db.prepare('SELECT * FROM audit_events WHERE id=?').bind(staffId).first();same(savedAudit.actor_id,SUPPORT['oai-authenticated-user-id'],'The saved retry marker retains the actual staff actor.');same(JSON.parse(savedAudit.details).from,'resolved','The audit records the reviewed prior status.');
 for(const [user,status] of [[VIEWER,403],[EDITOR,403],[SUSPENDED,403],[null,401]])await post('/api/admin/support',{...response,request_id:randomUUID()},{user,status});
 await post('/api/admin/support',{...response,request_id:randomUUID()},{user:SUPPORT,status:409});
 await post('/api/admin/support',{...response,request_id:randomUUID(),ticket_version:'invalid'},{user:SUPPORT,status:400});
 await post('/api/admin/support',{...response,request_id:randomUUID(),ticket_version:version},{user:SUPPORT,status:409,native:true});
 same(await state(),reopened,'Stale, malformed and unauthorized staff sends preserve conversation records.');
 for(const sourceOrigin of ['https://outside.example.test',null]){
  await post('/api/support',{...reply,request_id:randomUUID()},{origin:sourceOrigin,status:403});
  await post('/api/admin/support',{...response,request_id:randomUUID()},{user:SUPPORT,origin:sourceOrigin,status:403});
 }
 same(await state(),reopened,'Cross-origin and missing-origin writes preserve records.');
 console.log('Checking concurrent new-request retries and the daily quota.');
 const create={category:'account',subject:'Repeated request over a slow connection',message:'This request must consume one daily slot.',request_id:randomUUID()};
 const creates=await Promise.all(Array.from({length:5},()=>request('/api/support',{method:'POST',data:create})));
 check(creates.every(result=>result.status===200),'Simultaneous identical request retries all confirm the same saved request.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM support_tickets WHERE id=?').bind(create.request_id).first()).n,1,'Identical creation retries save one request.');
 const quota=async user=>JSON.parse((await db.prepare('SELECT value FROM settings WHERE key=?').bind('support_quota:'+user['oai-authenticated-user-id']).first()).value);
 same((await quota(VIEWER)).count,1,'Identical creation retries consume exactly one daily slot.');
 await post('/api/support',{...create,subject:'Different content using the old ID.'},{status:409});same((await quota(VIEWER)).count,1,'Rejected ID reuse consumes no daily slot.');
 await post('/api/support',create,{user:OTHER,status:409});check(!await db.prepare('SELECT value FROM settings WHERE key=?').bind('support_quota:'+OTHER['oai-authenticated-user-id']).first(),'A foreign request ID consumes no other-account quota.');
 const quotaResults=await Promise.all(Array.from({length:8},(_,i)=>request('/api/support',{method:'POST',data:{...create,request_id:randomUUID(),subject:'Distinct quota request '+i}})));
 same(quotaResults.filter(result=>result.status===200).length,4,'Only the four remaining daily request slots succeed.');
 check(quotaResults.every(result=>[200,429].includes(result.status)),'Other new requests receive the quota response.');same((await quota(VIEWER)).count,5,'Concurrent new requests stop at five daily slots.');
 const quotaState=await state();await post('/api/support',create);same(await state(),quotaState,'Retrying an already saved request at the daily limit still succeeds without mutations.');same((await quota(VIEWER)).count,5,'A saved retry at the limit does not charge another slot.');
 console.log('Checking native forms and the unchanged reply cap.');
 await ticket('native-viewer');
 const nativeReply={action:'reply',ticket_id:'native-viewer',request_id:field(await get('/support/native-viewer'),'request_id'),message:'Native form reply without JavaScript.'};
 same((await post('/api/support',nativeReply,{native:true,status:303})).headers.get('Location'),'/support/native-viewer?notice=sent','Native viewer sends preserve their redirect.');
 await post('/api/support',nativeReply,{native:true,status:303});same(await count('native-viewer'),1,'Native retries save one reply.');
 const sentPage=await get('/support/native-viewer?notice=sent');
 check(sentPage.includes('Your message was sent.')&&sentPage.includes('role="status"'),'The native reply redirect shows an accessible confirmation.');
 check(sentPage.includes('data-form-operation="send-support"'),'Further replies retain action-specific pending feedback.');
 const unknownNotice=await get('/support/native-viewer?notice=unknown-marker');check(!unknownNotice.includes('Your message was sent.'),'Unknown notice values cannot claim a saved reply.');
 await ticket('full-conversation',VIEWER,100);const fullState=await state();
 const fullViewer=await get('/support/full-conversation');
 check(fullViewer.includes('This conversation is full')&&fullViewer.includes('Open a new request'),'A full conversation offers a clear next step.');
 check(!fullViewer.includes('action="/api/support"'),'A full conversation does not offer a form that must fail.');
 await db.prepare('INSERT INTO profiles (user_id,display_name,preferences,created_at,updated_at) VALUES (?,?,?,1,1)').bind(VIEWER['oai-authenticated-user-id'],'Support viewer',JSON.stringify({language:'ur-Latn'})).run();
 const urFull=await get('/support/full-conversation?notice=sent');
 check(urFull.includes('Is conversation ki limit poori ho gayi hai')&&urFull.includes('Aap ka paigham bhej diya gaya hai.'),'Roman Urdu full-thread and saved feedback are translated.');
 const guide=await get('/help',OWNER);check(guide.includes('Support &amp; help')&&guide.includes('What if sending is not confirmed?'),'English Help explains contact, replies and uncertain sends.');
 check(guide.includes('automatic quality is capped at its lowest bitrate')&&guide.includes('your support conversations'),'Help accurately explains HLS data saver and complete account exports.');
 const urGuide=await get('/help');check(urGuide.includes('Support aur madad')&&urGuide.includes('Send ki confirmation na aaye'),'Roman Urdu users receive the same support guide.');
 await post('/api/support',{...reply,ticket_id:'full-conversation',request_id:randomUUID()},{status:429});
 await post('/api/admin/support',{ticket_id:'full-conversation',status:'open',message:'Cannot add a reply past the limit.',request_id:randomUUID()},{user:SUPPORT,status:429});same(await state(),fullState,'Both cap rejections change neither status nor audits.');
 const fullForm=await get('/admin/support/full-conversation',OWNER),statusId=field(fullForm,'request_id'),statusOnly={ticket_id:'full-conversation',status:'resolved',message:'',request_id:statusId,ticket_version:field(fullForm,'ticket_version')};
 check(/<textarea[^>]*name="message"[^>]*disabled/.test(fullForm)&&fullForm.includes('You can still change the status.'),'Staff can change a full conversation’s status while its reply field is disabled.');
 await post('/api/admin/support',statusOnly,{user:OWNER});same(await count('full-conversation'),100,'A full conversation still permits an explicit status-only change.');
 const statusSaved=await state();await post('/api/admin/support',statusOnly,{user:OWNER});same(await state(),statusSaved,'Status-only retries do not write duplicate audits.');
 const savedPage=await get('/admin/support/full-conversation?notice=saved',OWNER);
 check(savedPage.includes('Support update saved.')&&savedPage.includes('role="status"'),'Native staff updates have accessible confirmation.');
 console.log('Checking controlled overlaps against the actual support helper and local database.');
 async function actualWrites(overlap=0){
  let arrived=0,release;const gate=new Promise(resolve=>release=resolve);
  class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
  const context=vm.createContext({crypto:webcrypto,TextEncoder,FormData,Date,HttpError,now:()=>Math.floor(Date.now()/1000),row:async(sql,...values)=>db.prepare(sql).bind(...values).first(),database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{if(overlap){if(++arrived===overlap)release();await gate;}return db.batch(statements);}})});
 const source=await readFile(path.join(projectRoot,'lib/server/support-writes.ts'),'utf8');
  const supportSource=await readFile(path.join(projectRoot,'lib/server/support.ts'),'utf8');
  vm.runInContext(ts.transpileModule(supportSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^export\s+/gm,''),context);
  const accessSource=await readFile(path.join(projectRoot,'lib/server/write-access.ts'),'utf8');
  vm.runInContext(ts.transpileModule(accessSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,''),context);
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(code,context);return vm.runInContext('({sendSupportReply,saveSupportResponse,supportState,supportVersion})',context);
 }
 const actor=user=>({userId:user['oai-authenticated-user-id'],email:user['oai-authenticated-user-email']});
 for(let round=0;round<3;round++){
  const id='controlled-limit-'+round;await ticket(id,VIEWER,99);const helper=await actualWrites(2);
  const outcomes=await Promise.allSettled([1,2].map(i=>helper.sendSupportReply(actor(VIEWER),id,'Controlled overlapping reply '+i,randomUUID())));
  same(await count(id),100,'Controlled overlaps with both writes ready before commit retain the cap.');
  same(outcomes.filter(result=>result.status==='fulfilled').length,1,'One overlapping writer takes the last slot.');
  same(outcomes.find(result=>result.status==='rejected').reason.status,429,'The other controlled writer receives the limit response.');
 }
 await ticket('controlled-retry');let helper=await actualWrites(2),duplicateId=randomUUID();
 const duplicates=await Promise.allSettled([1,2].map(()=>helper.sendSupportReply(actor(VIEWER),'controlled-retry','Same controlled reply.',duplicateId)));
 check(duplicates.every(result=>result.status==='fulfilled'),'Both overlapping identical retries succeed.');same(await count('controlled-retry'),1,'The overlapping retry saves one reply.');
 await ticket('controlled-staff');helper=await actualWrites(2);
 const staffState=await helper.supportState('controlled-staff'),staffVersion=await helper.supportVersion(staffState);
 const staffOutcomes=await Promise.allSettled(['First staff reply.','Second staff reply.'].map(message=>helper.saveSupportResponse(actor(SUPPORT),'controlled-staff','in_progress',message,randomUUID(),staffVersion)));
 same(staffOutcomes.filter(result=>result.status==='fulfilled').length,1,'Only one staff response based on the same saved conversation succeeds.');
 same(staffOutcomes.find(result=>result.status==='rejected').reason.status,409,'The other staff response receives a stale-conversation conflict.');same(await count('controlled-staff'),1,'A stale response cannot append a message.');
 same((await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='support.update' AND target_id=?").bind('controlled-staff').first()).n,1,'Only the accepted response creates an audit.');
 await ticket('controlled-staff-retry');helper=await actualWrites(2);duplicateId=randomUUID();
 const duplicateStaff=await Promise.allSettled([1,2].map(()=>helper.saveSupportResponse(actor(SUPPORT),'controlled-staff-retry','resolved','Same overlapping staff response.',duplicateId,null)));
 check(duplicateStaff.every(result=>result.status==='fulfilled'),'Identical concurrent staff retries both confirm the saved action.');same(await count('controlled-staff-retry'),1,'Concurrent staff retries append one reply.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM audit_events WHERE id=?').bind(duplicateId).first()).n,1,'Concurrent staff retries append one audit.');
 for(let round=0;round<3;round++){
  const id='controlled-mixed-'+round;await ticket(id,VIEWER,99);helper=await actualWrites(2);const token=await helper.supportVersion(await helper.supportState(id));
  const mixed=await Promise.allSettled([helper.sendSupportReply(actor(VIEWER),id,'Viewer fills the last slot.',randomUUID()),helper.saveSupportResponse(actor(SUPPORT),id,'resolved','Staff fills the last slot.',randomUUID(),token)]);
  same(await count(id),100,'Overlapping viewer/staff saves retain the cap.');same(mixed.filter(result=>result.status==='fulfilled').length,1,'Only one mixed response succeeds.');
  check([409,429].includes(mixed.find(result=>result.status==='rejected').reason.status),'The losing mixed save gets a conflict or limit response.');
 }
 console.log('Checking rollback after actual database failures.');
 helper=await actualWrites();
 for(const staff of [false,true]){
  const id=staff?'fault-staff':'fault-viewer';await ticket(id);const before=await state();
  await db.prepare("CREATE TRIGGER fixture_support_fault BEFORE UPDATE ON support_tickets WHEN OLD.id='"+id+"' BEGIN SELECT RAISE(ABORT,'fixture support write failure'); END").run();
  try{
   const promise=staff?helper.saveSupportResponse(actor(SUPPORT),id,'resolved','Rollback staff response.',randomUUID(),null):helper.sendSupportReply(actor(VIEWER),id,'Rollback viewer response.',randomUUID());
   await assert.rejects(promise,/fixture support write failure/);checks++;same(await state(),before,'A database failure rolls back the reply, status and audit together.');
  }finally{await db.prepare('DROP TRIGGER fixture_support_fault').run();}
 }
 const all=await state();check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'No support message references are orphaned.');
 check(all[0].some(record=>record.id==='other-reply'&&record.status==='resolved'),'The other viewer’s request is preserved.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated support-write checks.');
