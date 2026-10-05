// Fresh local D1 only. Owner review notes never substitute for provider confirmation.
import assert from 'node:assert/strict';
import { createHash,randomUUID } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Owner billing verification accepts no target, credentials or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'billing-review-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','review-viewer@example.test'),OTHER=identity('other','review-other@example.test'),EDITOR=identity('editor','review-editor@example.test'),SUPPORT=identity('support','review-support@example.test'),ADMIN=identity('admin','review-admin@example.test'),SUSPENDED=identity('suspended','review-suspended@example.test');
const userId=user=>user['oai-authenticated-user-id'],actor=user=>({userId:userId(user),email:user['oai-authenticated-user-email']});
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-billing-review-'));
let runtime,db,checks=0,beforeRun=null;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;},check=(value,label)=>{assert.ok(value,label);checks++;};
const rejected=async(promise,status,label)=>{await assert.rejects(promise,error=>error.status===status,label);checks++;};
const plain=value=>JSON.parse(JSON.stringify(value));
const first=(sql,...values)=>db.prepare(sql).bind(...values).first(),query=(sql,...values)=>db.prepare(sql).bind(...values).all().then(result=>result.results);
const fingerprint=value=>createHash('sha256').update(value).digest('hex');
async function request(route,{user=OWNER,method='GET',data,raw,headers:extra={},sourceOrigin,native=false}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{}),...extra};
 if(method!=='GET')headers.Origin=sourceOrigin===null?'':sourceOrigin||origin.origin;
 const options={method,headers,redirect:'manual',signal:AbortSignal.timeout(15000)};
 if(data){options.body=new URLSearchParams(data);headers['Content-Type']='application/x-www-form-urlencoded';}
 if(raw!==undefined)options.body=raw;
 const response=await fetch(new URL(route,origin),options),text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function financialState(){return Promise.all(['billing_orders','billing_events','settings'].map(table=>query('SELECT * FROM '+table+' ORDER BY rowid')));}
const state=(changes={})=>({q:'',environment:'live',status:'',page:1,...changes});
function wrappedStatement(statement){
 return {actual:statement,bind:(...values)=>wrappedStatement(statement.bind(...values)),first:(...values)=>statement.first(...values),all:()=>statement.all(),run:async()=>{const hook=beforeRun;beforeRun=null;if(hook)await hook();return statement.run();}};
}
async function addEvent(id,orderId,kind='review',received=2000){
 await db.prepare("INSERT INTO billing_events (id,provider,environment,event_id,order_id,kind,fingerprint,applied,received_at) SELECT ?,'fixture',environment,?,id,?,?,?,? FROM billing_orders WHERE id=?").bind(id,'event-'+id,kind,fingerprint(id),kind==='paid'?1:0,received,orderId).run();
 return {eventId:id,expected:fingerprint(id)};
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-billing-review-fixture',outboundService:()=>{throw new Error('Owner review verification blocks external requests.');}});db=await runtime.getD1Database('DB');
 check(!(await query("SELECT name FROM sqlite_master WHERE name='billing_orders'")).length,'Owner review initializes only fresh storage.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'The existing owner initializes through hosted-identity handling.');
 for(const user of [VIEWER,OTHER,EDITOR,SUPPORT,ADMIN,SUSPENDED])same((await request('/profile',{user})).status,200,'Existing account handling initializes each isolated identity.');
 await db.batch([
  db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(userId(EDITOR)),
  db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(userId(SUPPORT)),
  db.prepare("UPDATE members SET role='admin' WHERE user_id=?").bind(userId(ADMIN)),
  db.prepare("UPDATE members SET role='admin',status='suspended' WHERE user_id=?").bind(userId(SUSPENDED))
 ]);
 class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const context=vm.createContext({HttpError,URL,URLSearchParams,JSON,now:()=>3000,row:first,database:()=>({prepare:sql=>wrappedStatement(db.prepare(sql)),batch:statements=>db.batch(statements.map(statement=>statement.actual))})});
 for(const file of ['lib/server/write-access.ts','lib/billing-admin.ts','lib/server/billing-orders.ts']){
  const source=await readFile(path.join(projectRoot,file),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(code,context,{filename:file});
 }
 const helper=vm.runInContext('({billingAdminPage,readBillingAdmin,billingOrdersUrl,billingOrderUrl,billingOrderReturn,billingReviewNote,ownerBillingOrders,ownerBillingOrder,ownerBillingEvents,recordBillingReview})',context);
 console.log('Checking owner-only boundaries, draft controls and empty records.');
 const empty=await request('/admin/billing/orders');same(empty.status,200,'The owner can open the payment order list.');check(empty.text.includes('No saved orders')&&!empty.text.includes('mark paid'),'Empty payment activity does not fabricate money or an override.');
 check((await request('/admin/billing')).text.includes('href="/admin/billing/orders"'),'Membership controls link to the complete owner order list.');
 for(const user of [VIEWER,OTHER,EDITOR,SUPPORT,ADMIN,SUSPENDED,null]){
  for(const route of ['/admin/billing/orders','/admin/billing/orders/missing'])same((await request(route,{user})).status,user?404:307,'Private owner pages are hidden before order lookup.');
  same((await request('/api/admin/billing/orders',{user,method:'POST',raw:'malformed',headers:{'Content-Type':'text/plain'}})).status,user?403:401,'Owner-only authorization precedes body parsing.');
 }
 for(const sourceOrigin of [null,'https://outside.example'])same((await request('/api/admin/billing/orders',{method:'POST',sourceOrigin,raw:'malformed',headers:{'Content-Type':'text/plain'}})).status,403,'Owner payment writes require a same-origin form.');
 same((await request('/admin/billing/orders/missing')).status,404,'Unknown orders return not-found to the owner.');
 for(const value of [undefined,['2'],'-1','0','invalid','1e3'])same(helper.billingAdminPage(value),1,'Invalid native page values fall back safely.');
 same(helper.billingAdminPage('999999999'),10000,'Page input is bounded before SQL paging.');
 same(plain(helper.readBillingAdmin({q:'  %_\0\n  ',environment:'wrong',status:'paid&all',page:'2'})),state({q:'%_',page:2}),'Search treats wildcard characters literally and removes control characters.');
 same(helper.readBillingAdmin({q:'x'.repeat(500)}).q.length,200,'Owner search input is bounded.');
 const contextState=state({q:'%_ & اردو',environment:'sandbox',status:'review',page:3}),returnPath=helper.billingOrderUrl('order-001',contextState,2);
 same(helper.billingOrderReturn(returnPath,'order-001'),returnPath,'A native review preserves its exact valid list and event-page context.');
 for(const value of ['https://outside.example','//outside.example','/admin/billing/orders/order-001?next=https://outside.example','/admin/billing/orders/order-001?page=2&page=3','/admin/billing/orders/other','/admin/billing/orders/order-001#x','/\\outside.example','/admin/billing/orders/order-001?'+ 'q=x'.repeat(1000)])same(helper.billingOrderReturn(value,'order-001'),'/admin/billing/orders/order-001','A review return cannot redirect away, switch orders or accept ambiguous fields.');
 for(const raw of [null,'not-json','[]','null','42','{"note":123}'])same(helper.billingReviewNote(raw),'','Malformed historical audit details have a safe fallback.');
 same(helper.billingReviewNote(JSON.stringify({note:'x'.repeat(1500)})).length,1000,'Historical display notes have a length limit.');
 console.log('Checking bounded literal search, environment isolation and stable owner paging.');
 const statuses=['pending','failed','paid','refunded','reversed','cancelled','expired'];
 const orders=Array.from({length:121},(_,i)=>{
  const id='order-'+String(i).padStart(3,'0'),environment=i%4===0?'sandbox':'live',status=statuses[i%statuses.length],owner=i%2?VIEWER:OTHER;
  return {id,user_id:userId(owner),environment,status,created_at:1000+Math.floor(i/9)};
 });
 await db.batch(orders.map(order=>db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,provider_reference,amount_minor,currency,status,created_at,updated_at,paid_at,period_start,period_end) VALUES (?,?,?,'fixture',?,?,12500,'PKR',?,?,?,0,0,0)").bind(order.id,order.user_id,'request-'+order.id,order.environment,'ref-'+order.id,order.status,order.created_at,order.created_at)));
 const main='order-001';for(let i=0;i<56;i++)await addEvent('main-'+String(i).padStart(3,'0'),main,i%3===0?'review':'paid',2000+Math.floor(i/8));
 await addEvent('other-review','order-003');await addEvent('sandbox-review','order-004');
 for(const environment of ['live','sandbox']){
  const expected=await query('SELECT id FROM billing_orders WHERE environment=? ORDER BY created_at DESC,id DESC',environment),seen=[];
  const firstPage=await helper.ownerBillingOrders(state({environment}));
  same(firstPage.total,expected.length,'Owner totals include every account only in the selected environment.');
  for(let page=1;page<=firstPage.pages;page++){
   const result=await helper.ownerBillingOrders(state({environment,page}));
   same(result.page,page,'Owner payment pages retain their requested position.');check(result.items.length<=25,'Order pages have at most 25 rows.');
   same(result.items.map(item=>item.id),expected.slice((page-1)*25,page*25).map(item=>item.id),'Equal creation times use stable descending ID order.');
   seen.push(...result.items.map(item=>item.id));
  }
  same(seen,expected.map(item=>item.id),'Every saved order is reachable exactly once without crossing environments.');
  same((await helper.ownerBillingOrders(state({environment,page:10000}))).page,firstPage.pages,'Oversized list pages clamp to the final matched page.');
 }
 for(const status of statuses){
  const expected=await query("SELECT id FROM billing_orders WHERE environment='live' AND status=? ORDER BY created_at DESC,id DESC",status),result=await helper.ownerBillingOrders(state({status}));
  same(result.total,expected.length,'Payment-status filtering reports the complete matching count.');same(result.items.map(item=>item.id),expected.map(item=>item.id),'Payment-status filtering does not include other statuses or sandbox rows.');
 }
 const reviews=await helper.ownerBillingOrders(state({status:'review'}));same(reviews.items.map(item=>item.id).sort(),[main,'order-003'],'Review filters include unacknowledged events from multiple accounts.');
 same(reviews.items.find(item=>item.id===main).unreviewed,19,'Each order exposes the actual number of unreviewed review events.');
 for(const q of ['ORDER-001',userId(VIEWER).toUpperCase(),'REVIEW-OTHER@EXAMPLE.TEST','ref-order-003']){
  const result=await helper.ownerBillingOrders(state({q}));
  check(result.total>0,'Case-insensitive owner search finds an order, account, contact or provider reference.');
  for(const item of result.items)check((item.id+'\n'+item.user_id+'\n'+(item.email||'')+'\n'+(item.provider_reference||'')).toLowerCase().includes(q.toLowerCase()),'Every matched result contains the literal search term.');
 }
 for(const q of ["%' OR 1=1 --",'a_b','%_'])same((await helper.ownerBillingOrders(state({q}))).total,0,'SQL metacharacters cannot become wildcard or executable search input.');
 await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,amount_minor,currency,status,created_at,updated_at) VALUES ('literal-%_-اردو',?,'literal-request','fixture','live',12500,'PKR','pending',1,1)").bind(userId(VIEWER)).run();
 for(const q of ['%_','اردو'])same((await helper.ownerBillingOrders(state({q}))).items.map(item=>item.id),['literal-%_-اردو'],'Percent, underscore and Unicode terms remain literal searchable data.');
 const allEvents=await query('SELECT id FROM billing_events WHERE order_id=? ORDER BY received_at DESC,id DESC',main),seenEvents=[];
 for(let page=1;page<=3;page++){
  const result=await helper.ownerBillingEvents(main,page);same(result.total,56,'Event totals include more than the first page.');check(result.items.length<=25,'Event rows are bounded to 25.');
  same(result.items.map(item=>item.id),allEvents.slice((page-1)*25,page*25).map(item=>item.id),'Events with equal receive times use stable descending IDs.');seenEvents.push(...result.items.map(item=>item.id));
 }
 same(seenEvents,allEvents.map(item=>item.id),'Every saved event is reachable exactly once.');same((await helper.ownerBillingEvents(main,10000)).page,3,'Oversized event pages clamp to the final actual page.');
 for(const route of ['/admin/billing/orders','/admin/billing/orders?page=10000','/admin/billing/orders?status=review','/admin/billing/orders/'+main+'?event_page=10000']){
  const response=await request(route);same(response.status,200,'The built owner page renders native bounded browsing.');
  check(/\bno-store\b/.test(response.headers.get('Cache-Control')||''),'Private payment HTML cannot become a shared-cache response.');
  same(response.headers.get('X-Content-Type-Options'),'nosniff','Owner payment responses preserve nosniff.');
 }
 same((await request('/membership/checkout?id='+main,{user:OTHER})).status,404,'Owner browsing does not weaken own-account checkout isolation.');
 console.log('Checking provider-independent review notes, consent, native returns and immutable financial state.');
 const baseline=await financialState(),auditBefore=await query('SELECT * FROM audit_events ORDER BY rowid'),eventId='main-054',expected=fingerprint(eventId);
 const reviewForm={action:'review',order_id:main,event_id:eventId,expected_event:expected,note:'Checked in merchant portal; follow-up pending.',confirm_review:'yes',return_to:returnPath};
 for(const [extra,status] of [
  [{confirm_review:'no'},400],[{note:''},400],[{note:' '.repeat(5)},400],[{note:'x'.repeat(1001)},400],[{note:'unsafe\0note'},400],
  [{expected_event:'f'.repeat(64)},409],[{event_id:'other-review',expected_event:fingerprint('other-review')},404],[{event_id:'main-055',expected_event:fingerprint('main-055')},400],
  [{event_id:'missing'},404],[{order_id:'missing'},404],[{status:'paid'},400],[{amount_minor:'1'},400],[{user_id:userId(OTHER)},400],[{action:'mark-paid'},400]
 ])same((await request('/api/admin/billing/orders',{method:'POST',data:{...reviewForm,...extra}})).status,status,'Invalid review fields cannot acknowledge events or alter money.');
 same((await request('/api/admin/billing/orders',{method:'POST',data:new URLSearchParams([...Object.entries(reviewForm),['note','second']])})).status,400,'Repeated operator fields cannot produce ambiguous audit notes.');
 same(await financialState(),baseline,'All rejected owner forms preserve every payment, event and setting.');same(await query('SELECT * FROM audit_events ORDER BY rowid'),auditBefore,'Rejected review attempts append no audit record.');
 const saved=await request('/api/admin/billing/orders',{method:'POST',data:reviewForm,native:true});same(saved.status,303,'Operator review works with a native HTML form.');same(saved.headers.get('Location'),returnPath+'&notice=reviewed','Native review returns to its validated list and event context.');
 const recorded=await first('SELECT * FROM audit_events WHERE id=?','billing-review:'+eventId);
 same(recorded.actor_id,userId(OWNER),'The audit actor is the trusted owner.');same(recorded.target_id,eventId,'The audit note targets the exact saved event.');
 same(JSON.parse(recorded.details),{orderId:main,note:reviewForm.note,changesPayment:false},'The review records its scope and explicitly makes no payment change.');
 same(await financialState(),baseline,'A successful review note leaves payment amounts, states, periods, events and settings unchanged.');
 same((await helper.ownerBillingOrder(main)).unreviewed,18,'Only the acknowledged review stops counting as unreviewed.');
 const repeated=await request('/api/admin/billing/orders',{method:'POST',data:reviewForm});same(repeated.json().changed,false,'An identical form replay is idempotent.');same(await first('SELECT COUNT(*) AS n FROM audit_events WHERE id=?','billing-review:'+eventId),{n:1},'Retries cannot duplicate the audit acknowledgement.');
 same((await request('/api/admin/billing/orders',{method:'POST',data:{...reviewForm,note:'Overwrite an existing review'}})).status,409,'Existing operator notes cannot be silently overwritten.');
 const unsafeReturn=await request('/api/admin/billing/orders',{method:'POST',data:{...reviewForm,return_to:'https://outside.example'}});same(unsafeReturn.json().redirect,'/admin/billing/orders/'+main+'?notice=reviewed','The API rejects an external return destination without exposing an unsafe redirect.');
 const scripted='<script>review_attack()</script> & account follow-up\nSecond line.';
 const escaped=await request('/api/admin/billing/orders',{method:'POST',data:{...reviewForm,event_id:'main-051',expected_event:fingerprint('main-051'),note:scripted}});same(escaped.status,200,'A literal operator note with punctuation and line breaks is saved as data.');
 const detail=await request('/admin/billing/orders/'+main);check(!detail.text.includes('<script>review_attack()')&&detail.text.includes('&lt;script&gt;review_attack()&lt;/script&gt;'),'React escapes operator notes in HTML.');check(detail.text.includes('note does not resolve the provider transaction'),'Acknowledgement does not claim a partial refund or dispute is resolved.');
 await rejected(helper.recordBillingReview(actor(OWNER),main,'main-048','x','No match'),400,'The actual review helper rejects malformed expected fingerprints.');
 const simultaneous=await Promise.all([helper.recordBillingReview(actor(OWNER),main,'main-048',fingerprint('main-048'),'Same review'),helper.recordBillingReview(actor(OWNER),main,'main-048',fingerprint('main-048'),'Same review')]);
 same(simultaneous.filter(result=>result.changed).length,1,'Concurrent identical reviews write exactly one acknowledgement.');
 const competing=await Promise.allSettled(['First operator note','Different operator note'].map(note=>helper.recordBillingReview(actor(OWNER),main,'main-045',fingerprint('main-045'),note)));
 same(competing.filter(result=>result.status==='fulfilled').length,1,'Conflicting concurrent notes accept one audit writer.');same(competing.find(result=>result.status==='rejected').reason.status,409,'The other writer must reload instead of replacing an audit note.');
 beforeRun=()=>db.prepare("UPDATE billing_events SET fingerprint=? WHERE id='main-042'").bind(fingerprint('changed-after-read')).run();
 await rejected(helper.recordBillingReview(actor(OWNER),main,'main-042',fingerprint('main-042'),'Stale review'),409,'A changed event between read and insert cannot be acknowledged from a stale page.');
 same(await first("SELECT id FROM audit_events WHERE id='billing-review:main-042'"),null,'The stale insert creates no acknowledgement.');
 await db.prepare("UPDATE billing_events SET fingerprint=? WHERE id='main-042'").bind(fingerprint('main-042')).run();
 beforeRun=()=>db.prepare("UPDATE billing_events SET kind='paid' WHERE id='main-039'").run();
 await rejected(helper.recordBillingReview(actor(OWNER),main,'main-039',fingerprint('main-039'),'Wrong current kind'),409,'A concurrently changed non-review kind cannot receive a review note.');
 await db.prepare("UPDATE billing_events SET kind='review' WHERE id='main-039'").run();
 await db.prepare("CREATE TRIGGER reject_review_note BEFORE INSERT ON audit_events WHEN NEW.id='billing-review:main-036' BEGIN SELECT RAISE(ABORT,'private audit fixture failure'); END").run();
 const failed=await request('/api/admin/billing/orders',{method:'POST',data:{...reviewForm,event_id:'main-036',expected_event:fingerprint('main-036')}});same(failed.status,503,'A failed audit write returns a retryable server error.');check(!failed.text.includes('private audit fixture failure'),'Write failures disclose no database internals.');
 same(await first("SELECT id FROM audit_events WHERE id='billing-review:main-036'"),null,'Failed audit writes leave no partial review acknowledgement.');
 await db.prepare('DROP TRIGGER reject_review_note').run();
 same(await financialState(),baseline,'Concurrent reviews, stale guards and audit failures preserve all financial records.');
 const full=await request('/api/admin/backup?scope=full&confirm=yes');same(full.status,200,'A complete owner backup still downloads.');check(full.json().tables.audit_events.some(value=>value.id===recorded.id&&value.details===recorded.details),'Full backups preserve review notes and their original audit actor.');
 const catalog=await request('/api/admin/backup');check(!catalog.json().tables.audit_events&&!catalog.json().tables.billing_orders&&!catalog.text.includes(scripted),'Catalog-only copies do not include private payment reviews.');
 const auditReviews=await query("SELECT * FROM audit_events WHERE action='billing-review-note' ORDER BY id");
 same((await request('/api/account/manage',{user:VIEWER,method:'POST',data:{action:'delete-data',confirm:'yes'}})).status,200,'Ordinary profile clearing retains its current account flow.');
 same(await financialState(),baseline,'Profile clearing preserves payment records and settings.');same(await query("SELECT * FROM audit_events WHERE action='billing-review-note' ORDER BY id"),auditReviews,'Profile clearing does not delete financial review notes.');
 await db.prepare('DELETE FROM members WHERE user_id=?').bind(userId(OTHER)).run();
 const orphanContact=await helper.ownerBillingOrder('order-002');same(orphanContact.email,null,'A missing contact row does not hide or delete its financial order.');
 check((await request('/admin/billing/orders/order-002')).text.includes('Unavailable'),'The owner sees a clear fallback for unavailable account contact.');
 check(!(await query('PRAGMA foreign_key_check')).length,'Review fixtures retain valid financial references.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated owner payment browsing, review consent, native paging, concurrency, audit, privacy and financial-preservation checks. No real gateway or browser acceptance is implied.');
