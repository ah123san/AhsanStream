// Disposable D1 only. Exercises actual billing helpers and built-Worker routes.
// Provider transport/signatures and real merchant sandbox journeys are separate.
import assert from 'node:assert/strict';
import { randomUUID,webcrypto } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Billing verification accepts no target, account or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'billing-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','billing-viewer@example.test'),OTHER=identity('other','billing-other@example.test'),EDITOR=identity('editor','billing-editor@example.test');
const actor=user=>({userId:user['oai-authenticated-user-id'],email:user['oai-authenticated-user-email']});
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-billing-'));
let runtime,db,checks=0,clock=Math.floor(Date.now()/1000),beforeBatch=null;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
const rejected=async(promise,status,label)=>{await assert.rejects(promise,error=>error.status===status,label);checks++;};
const plain=value=>JSON.parse(JSON.stringify(value));
async function request(route,{user=VIEWER,method='GET',data,native=false,sourceOrigin}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};
 if(method!=='GET'){headers.Origin=sourceOrigin===null?'':sourceOrigin||origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
const query=(sql,...values)=>db.prepare(sql).bind(...values).all().then(result=>result.results);
const first=(sql,...values)=>db.prepare(sql).bind(...values).first();
async function financialState(){return Promise.all(['billing_orders','billing_events','audit_events','settings'].map(table=>query('SELECT * FROM '+table+' ORDER BY rowid')));}
function planForm(price,token){const value=new FormData();value.set('annual_price',price);value.set('expected_plan',token);value.set('confirm_draft','yes');return value;}
function dualPlanForm(token,{monthly='1.00',yearly='10.00',currency='USD'}={}){const form=planForm(yearly,token);form.set('monthly_price',monthly);form.set('currency',currency);return form;}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-billing-fixture'});db=await runtime.getD1Database('DB');
 check(!(await query("SELECT name FROM sqlite_master WHERE name='titles'")).length,'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin',{user:OWNER})).status,200,'Existing owner identity initializes normally.');
 for(const user of [VIEWER,OTHER,EDITOR])same((await request('/profile',{user})).status,200,'Existing viewer identity initializes normally.');
 await db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(actor(EDITOR).userId).run();
 class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const context=vm.createContext({env:{},HttpError,TextEncoder,Date,FormData,crypto:webcrypto,cache:fn=>fn,now:()=>clock,row:first,rows:query,database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const hook=beforeBatch;beforeBatch=null;if(hook)await hook();return db.batch(statements);}})});
 for(const file of ['lib/billing.ts','lib/server/write-access.ts','lib/server/billing-plan.ts','lib/server/billing-ledger.ts','lib/server/billing-config.ts','lib/server/membership.ts']){
  const source=await readFile(path.join(projectRoot,file),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(code,context,{filename:file});
 }
 const helper=vm.runInContext('({priceMinor,priceInput,annualEnd,membershipEnd,membershipPlans,annualSaving,billingPlanId,periodLabel,billingPage,annualPlan,saveAnnualPlan,createBillingOrder,attachPaymentReference,recordConfirmedBillingEvent,ownMembership,ownPaymentRecord,billingCounts})',context);
 async function order({user=VIEWER,environment='live',provider='fixture',requestId=randomUUID(),planId='yearly'}={}){
  const saved=await helper.createBillingOrder(actor(user).userId,requestId,provider,environment,(await helper.annualPlan()).token,planId);
  return helper.attachPaymentReference(saved.id,'track-'+saved.id);
 }
 const event=(order,kind='paid',changes={})=>({provider:order.provider,environment:order.environment,eventId:randomUUID(),orderId:order.id,reference:order.provider_reference,kind,amountMinor:order.amount_minor,currency:order.currency,...changes});
 const getOrder=id=>first('SELECT * FROM billing_orders WHERE id=?',id);

 console.log('Checking exact annual amounts, dates, owner boundaries and stale pricing.');
 for(const [value,amount] of [['0.01',1],['1250',125000],['1250.5',125050],['1000000.00',100000000]])same(helper.priceMinor(value),amount,'Decimal prices use exact integer minor units.');
 for(const value of ['0','-1','1.001','1e3','1,000','01','1000000.01','','Infinity']){assert.throws(()=>helper.priceMinor(value));checks++;}
 same(helper.priceInput(125050),'1250.50','Price inputs retain both minor digits.');
 for(const [start,end] of [['2024-02-29T12:13:14Z','2025-02-28T12:13:14Z'],['2025-03-01T01:02:03Z','2026-03-01T01:02:03Z']])same(helper.annualEnd(Date.parse(start)/1000),Date.parse(end)/1000,'A year uses a UTC calendar anniversary, including leap days.');
 for(const invalid of [-1,0,1.5,Infinity]){assert.throws(()=>helper.annualEnd(invalid));checks++;}
 for(const invalid of ['0','-1','2x',['2'],'1e3']){assert.throws(()=>helper.billingPage(invalid));checks++;}
 const empty=await request('/api/membership');same(empty.status,200,'An existing viewer can open own membership.');
 same(empty.json().viewing,'free','Viewing defaults to free.');same(empty.json().records,[],'No demonstration payment records are created.');
 same((await request('/api/membership',{user:null})).status,401,'Anonymous payment history is protected.');
 for(const user of [VIEWER,EDITOR])same((await request('/admin/billing',{user})).status,404,'Billing settings are owner-only.');
 const initial=await helper.annualPlan(),emptyState=await financialState();
 same(plain(initial.plan),{amountMinor:1000,currency:'USD',renewal:'manual',status:'draft'},'The requested yearly starting draft is exactly ten US dollars.');
 same(plain(initial.monthlyPlan),{amountMinor:100,currency:'USD',renewal:'manual',status:'draft'},'The requested monthly starting draft is exactly one US dollar.');
 const freePreview=await request('/membership');check(freePreview.text.includes('$1.00 USD')&&freePreview.text.includes('$10.00 USD')&&freePreview.text.includes('Draft price')&&!freePreview.text.includes('name="confirm_purchase"'),'Free viewers can read both draft prices without a purchase control.');
 same(await financialState(),emptyState,'Reading the starting drafts does not create a setting or a financial record.');
 await rejected(helper.createBillingOrder(actor(VIEWER).userId,randomUUID(),'fixture','live',initial.token),409,'No order opens before a price is configured.');
 for(const [user,sourceOrigin,status] of [[null,undefined,401],[VIEWER,undefined,403],[EDITOR,undefined,403],[OWNER,'https://foreign.example',403],[OWNER,null,403]]){
  same((await request('/api/admin/billing',{user,method:'POST',sourceOrigin,data:{annual_price:'1200',expected_plan:initial.token,confirm_draft:'yes'}})).status,status,'Identity and origin are checked before a price write.');
 }
 same(await financialState(),emptyState,'Unauthorized price attempts preserve billing and existing settings.');
 const ownerPage=await request('/admin/billing',{user:OWNER});
 check(ownerPage.text.includes('name="expected_plan"')&&ownerPage.text.includes('name="confirm_draft"')&&ownerPage.text.includes('Not connected'),'Owner form makes draft/free state and confirmation visible.');
 for(const extra of [new URLSearchParams([['annual_price','1250'],['expected_plan',initial.token],['confirm_draft','yes'],['mode','paid']]),new URLSearchParams([['annual_price','1250'],['annual_price','2500'],['expected_plan',initial.token],['confirm_draft','yes']])]){
  same((await request('/api/admin/billing',{user:OWNER,method:'POST',data:extra})).status,400,'Unknown activation and repeated fields cannot write a plan.');
 }
 const saved=await request('/api/admin/billing',{user:OWNER,method:'POST',data:{annual_price:'1250.50',expected_plan:initial.token,confirm_draft:'yes'},native:true});
 same(saved.status,303,'The native price form works without client JavaScript.');same(saved.headers.get('Location'),'/admin/billing?notice=saved','Native save returns an explicit notice.');
 let plan=await helper.annualPlan();same(plan.plan.amountMinor,125050,'Only the exact saved server amount configures an order.');
 same(plan.monthlyPlan,null,'An earlier annual-only PKR draft does not invent a monthly price.');
 await rejected(helper.createBillingOrder(actor(VIEWER).userId,randomUUID(),'fixture','live',plan.token,'monthly'),409,'An annual-only legacy draft cannot create a monthly invoice.');
 const unchangedState=await financialState();await helper.saveAnnualPlan(actor(OWNER),planForm('1250.50',plan.token));same(await financialState(),unchangedState,'Identical draft saves do not append audit records.');
 await rejected(helper.saveAnnualPlan(actor(OWNER),planForm('1300',initial.token)),409,'Stale forms cannot overwrite the current price.');
 const overlapping=await Promise.allSettled(['1300','1400'].map(price=>helper.saveAnnualPlan(actor(OWNER),planForm(price,plan.token))));
 same(overlapping.filter(result=>result.status==='fulfilled').length,1,'Concurrent forms accept one price update.');
 same(overlapping.find(result=>result.status==='rejected').reason.status,409,'The other concurrent form gets a stale-price conflict.');
 plan=await helper.annualPlan();const goodRaw=plan.raw;
 await db.prepare("UPDATE settings SET value='{}' WHERE key='annual_membership_plan'").run();
 await rejected(helper.annualPlan(),503,'Malformed saved pricing needs owner review and cannot silently reset.');
 same((await first("SELECT value FROM settings WHERE key='annual_membership_plan'")).value,'{}','Malformed pricing is preserved for review.');
 await db.prepare("UPDATE settings SET value=? WHERE key='annual_membership_plan'").bind(goodRaw).run();

 console.log('Checking concurrent order retries, immutable prices and reference assignment.');
 const retryId=randomUUID(),created=await Promise.all(Array.from({length:16},()=>helper.createBillingOrder(actor(VIEWER).userId,retryId,'fixture','live',plan.token)));
 same(new Set(created.map(value=>value.id)).size,1,'Concurrent retries create one order for one viewer request.');
 same((await first('SELECT COUNT(*) AS n FROM billing_orders WHERE user_id=? AND request_id=?',actor(VIEWER).userId,retryId)).n,1,'The retry ID is enforced in saved D1 records.');
 const original=created[0];same(original.amount_minor,plan.plan.amountMinor,'Order price comes from the saved plan.');
 await helper.saveAnnualPlan(actor(OWNER),planForm('1500.99',plan.token));
 same((await helper.createBillingOrder(actor(VIEWER).userId,retryId,'fixture','live','old-token')).amount_minor,original.amount_minor,'A retry keeps its original price after plan changes.');
 await rejected(helper.createBillingOrder(actor(VIEWER).userId,retryId,'fixture','sandbox',plan.token),409,'A saved live request cannot change environment.');
 await rejected(helper.createBillingOrder(actor(VIEWER).userId,randomUUID(),'fixture','live',plan.token),409,'A new order requires review of the latest price.');
 const bound=await helper.attachPaymentReference(original.id,'shared-reference');
 same((await helper.attachPaymentReference(original.id,'shared-reference')).provider_reference,'shared-reference','Reference attachment is idempotent.');
 await rejected(helper.attachPaymentReference(original.id,'different-reference'),409,'A bound reference cannot be replaced.');
 const second=await helper.createBillingOrder(actor(VIEWER).userId,randomUUID(),'fixture','live',(await helper.annualPlan()).token);
 await rejected(helper.attachPaymentReference(second.id,'shared-reference'),409,'Two orders in one environment cannot share a provider reference.');
 const sandbox=await helper.createBillingOrder(actor(VIEWER).userId,randomUUID(),'fixture','sandbox',(await helper.annualPlan()).token);
 await helper.attachPaymentReference(sandbox.id,'shared-reference');
 same((await getOrder(sandbox.id)).provider_reference,'shared-reference','Provider references are independent across sandbox/live environments.');

 console.log('Checking one-time grants, provider value mismatches, renewal races and refunds.');
 const paidEvent=event(bound),outcomes=await Promise.all(Array.from({length:16},()=>helper.recordConfirmedBillingEvent(paidEvent)));
 same(outcomes.filter(value=>value.applied).length,1,'Concurrent duplicate payment deliveries grant one period.');
 same((await first('SELECT COUNT(*) AS n FROM billing_events WHERE provider=? AND environment=? AND event_id=?',paidEvent.provider,paidEvent.environment,paidEvent.eventId)).n,1,'A duplicate delivery has one saved event.');
 same((await first("SELECT COUNT(*) AS n FROM audit_events WHERE action='billing-event' AND target_id=?",bound.id)).n,1,'Duplicate deliveries create one billing audit.');
 const firstPaid=await getOrder(bound.id);same(firstPaid.period_end,helper.annualEnd(firstPaid.period_start),'The grant is exactly one calendar year.');
 const stable=await financialState();clock+=10;
 check((await helper.recordConfirmedBillingEvent(paidEvent)).duplicate,'A later retry without paidAt has the same semantic fingerprint.');
 same(await financialState(),stable,'A completed retry never changes the period, event or audit.');
 await rejected(helper.recordConfirmedBillingEvent({...paidEvent,kind:'refunded'}),409,'Reusing an event ID with changed contents is rejected.');
 await helper.recordConfirmedBillingEvent(event(bound));same((await getOrder(bound.id)).period_end,firstPaid.period_end,'Another paid event for the same order cannot grant a second year.');
 const mismatched=await financialState();
 for(const changes of [{amountMinor:bound.amount_minor+1},{currency:'USD'},{reference:'wrong-reference'},{provider:'another-provider'},{environment:'sandbox'},{orderId:randomUUID()},{paidAt:clock+301},{paidAt:bound.created_at-301}]){
  await assert.rejects(helper.recordConfirmedBillingEvent(event(bound,'paid',changes)));checks++;
 }
 same(await financialState(),mismatched,'Incorrect values and dates cannot append events or change billing.');
 const renewals=await Promise.all(Array.from({length:4},()=>order()));
 const renewalOutcomes=await Promise.allSettled(renewals.map(value=>helper.recordConfirmedBillingEvent(event(value))));
 check(renewalOutcomes.every(value=>value.status==='fulfilled'),'Distinct overlapping annual renewals retry safely against the saved tail.');
 const periods=await query("SELECT id,period_start,period_end FROM billing_orders WHERE user_id=? AND environment='live' AND status='paid' ORDER BY period_start",actor(VIEWER).userId);
 for(let i=1;i<periods.length;i++)same(periods[i].period_start,periods[i-1].period_end,'Concurrent renewals remain contiguous, without overlaps or lost years.');
 same((await helper.ownMembership(actor(VIEWER).userId)).membership.expiresAt,periods.at(-1).period_end,'Continuous renewal periods display the complete paid coverage.');
 const middle=await getOrder(periods[1].id);
 await helper.recordConfirmedBillingEvent(event(middle,'refunded'));
 const gap=await helper.ownMembership(actor(VIEWER).userId);
 same(gap.membership.expiresAt,firstPaid.period_end,'Refunding a middle period leaves a real gap in current coverage.');
 same(gap.membership.nextStartsAt,periods[2].period_start,'Later paid periods remain scheduled beyond a refund gap.');
 clock=firstPaid.period_end+1;
 const inGap=await helper.ownMembership(actor(VIEWER).userId);same(inGap.membership.status,'scheduled','A paid future period does not cover the refund gap.');
 clock=Math.floor(Date.now()/1000);
 const neverPaid=await order({user:OTHER});await helper.recordConfirmedBillingEvent(event(neverPaid,'refunded'));
 await helper.recordConfirmedBillingEvent(event(neverPaid));same((await getOrder(neverPaid.id)).status,'refunded','Refund-before-success cannot later resurrect membership.');
 same((await getOrder(neverPaid.id)).period_end,0,'A refunded-before-payment order never grants a period.');
 const failure=await order({user:OTHER});await helper.recordConfirmedBillingEvent(event(failure,'failed'));
 same((await getOrder(failure.id)).status,'failed','A confirmed failed attempt is recorded.');
 await helper.recordConfirmedBillingEvent(event(failure));const recovered=await getOrder(failure.id);
 same(recovered.status,'paid','A later confirmed successful attempt can recover a failed order.');
 await helper.recordConfirmedBillingEvent(event(failure,'failed'));same((await getOrder(failure.id)).period_end,recovered.period_end,'A late failed attempt cannot erase a captured payment.');
 const refundState=await financialState();await rejected(helper.recordConfirmedBillingEvent(event(failure,'refunded',{amountMinor:100})),409,'Partial refunds cannot be mistaken for a full refund.');
 same(await financialState(),refundState,'An unsupported partial refund leaves existing payment coverage intact.');
 await helper.recordConfirmedBillingEvent(event(failure,'reversed'));await helper.recordConfirmedBillingEvent(event(failure));
 same((await getOrder(failure.id)).status,'reversed','Reversal is terminal even after another successful delivery.');
 await helper.recordConfirmedBillingEvent(event(await getOrder(sandbox.id)));
 check(!(await helper.ownMembership(actor(VIEWER).userId)).records.some(value=>value.id===sandbox.id),'Sandbox orders never enter viewer live history.');
 const sandboxOnly=await order({user:EDITOR,environment:'sandbox'});await helper.recordConfirmedBillingEvent(event(sandboxOnly));
 same((await helper.ownMembership(actor(EDITOR).userId)).membership.status,'none','Sandbox payment cannot grant live membership.');

 console.log('Checking atomic rollback, bounded private history, receipts and preservation.');
 const rollbackOrder=await order({user:OTHER}),rollbackEvent=event(rollbackOrder),rollbackState=await financialState();
 await db.prepare("CREATE TRIGGER fail_billing_write BEFORE UPDATE ON billing_orders WHEN NEW.id='"+rollbackOrder.id+"' BEGIN SELECT RAISE(ABORT,'Injected billing transaction failure'); END").run();
 await assert.rejects(helper.recordConfirmedBillingEvent(rollbackEvent));checks++;
 same(await financialState(),rollbackState,'A failed order write rolls back its event and audit in the same transaction.');
 await db.prepare('DROP TRIGGER fail_billing_write').run();check((await helper.recordConfirmedBillingEvent(rollbackEvent)).applied,'The same verified event can retry after transaction recovery.');
 await db.batch(Array.from({length:125},(_,index)=>db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,provider_reference,amount_minor,currency,status,created_at,updated_at) VALUES (?,?,?,'fixture','live',?,10000,'PKR','pending',?,?)").bind('history-'+String(index).padStart(3,'0'),actor(VIEWER).userId,randomUUID(),'private-ref-'+index,clock+index,clock+index)));
 const expectedTotal=(await first("SELECT COUNT(*) AS n FROM billing_orders WHERE user_id=? AND environment='live'",actor(VIEWER).userId)).n;
 const allIds=[],pages=Math.ceil(expectedTotal/20);
 for(let page=1;page<=pages;page++){
  const response=await request('/api/membership?page='+page+'&user_id='+actor(OTHER).userId);same(response.status,200,'Payment history has a working bounded page.');
  const data=response.json();same(data.total,expectedTotal,'A forged user_id cannot change the history owner.');check(data.records.length<=20,'Each payment page returns at most twenty records.');
  for(const record of data.records){same(Object.keys(record).sort(),['id','provider','amount_minor','currency','period_months','status','created_at','paid_at','period_start','period_end'].sort(),'Only safe own record fields are returned.');allIds.push(record.id);}
  check(/no-store/.test(response.headers.get('Cache-Control')||''),'Payment history is private and no-store.');
 }
 same(new Set(allIds).size,expectedTotal,'Every own live order is reachable exactly once through stable pages.');
 same((await request('/api/membership?page=999999999')).json().page,pages,'Oversized page requests clamp to the final existing page.');
 for(const suffix of ['?page=0','?page=1&page=2','?page=-1','?page=bad'])same((await request('/api/membership'+suffix)).status,400,'Ambiguous or invalid API pages are rejected.');
 const receipt=await request('/api/membership/receipt?id='+bound.id);same(receipt.status,200,'A completed own live record downloads.');
 same(receipt.json().payment.id,bound.id,'The downloaded record belongs to the requested own order.');
 check(!receipt.text.includes('shared-reference')&&!receipt.text.includes('request_id')&&!receipt.text.includes('fingerprint'),'Receipts expose no provider binding or raw event fields.');
 check(/no-store/.test(receipt.headers.get('Cache-Control')||''),'Receipt downloads are not cached.');same(receipt.headers.get('X-Content-Type-Options'),'nosniff','Payment JSON cannot be content-sniffed.');
 for(const id of [rollbackOrder.id,'history-000',sandbox.id])same((await request('/api/membership/receipt?id='+id)).status,404,'Other-account, pending and sandbox receipts stay private/unavailable.');
 same((await request('/api/membership/receipt?id='+bound.id+'&id='+bound.id)).status,400,'Repeated receipt identifiers are rejected.');
 const friendly=await request('/api/membership/receipt?id=missing',{native:true});same(friendly.status,404,'Native receipt links retain a real not-found status.');
 check(friendly.text.includes('Could not download this payment record')&&friendly.text.includes('href="/membership"'),'Receipt errors explain how to return to membership.');
 const ownExport=await request('/api/account/export');same(ownExport.status,200,'Account downloads include complete own payment history.');
 same(ownExport.json().paymentRecords.length,expectedTotal,'The account export includes all live pages, not just the first twenty.');
 check(!ownExport.text.includes('private-ref-')&&!ownExport.text.includes('shared-reference')&&!ownExport.json().paymentRecords.some(value=>value.id===sandbox.id||value.id===rollbackOrder.id),'Exports omit sandbox, another account and private provider references.');
 const full=await request('/api/admin/backup?scope=full&confirm=yes',{user:OWNER});
 same(full.status,200,'Owner full backup includes financial datasets.');
 check(full.json().tables.billing_orders.some(value=>value.id===bound.id)&&full.json().tables.billing_events.some(value=>value.event_id===paidEvent.eventId),'Financial recovery keeps actual orders and event deduplication records.');
 const catalog=await request('/api/admin/backup',{user:OWNER});same(Object.keys(catalog.json().tables),['titles','episodes','assets','settings'],'Public catalog copies do not gain financial or identity tables.');
 await db.prepare("INSERT INTO profiles (user_id,display_name,preferences,created_at,updated_at) VALUES (?,?,'{}',1,1) ON CONFLICT(user_id) DO NOTHING").bind(actor(VIEWER).userId,'Billing viewer').run();
 same((await request('/api/account/preferences',{method:'POST',data:{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'}})).status,200,'Preferences save through the existing account API.');
 const translated=await request('/membership');check(translated.text.includes('Membership aur payments')&&translated.text.includes('Aap ke payment records'),'Membership and payment navigation supports Roman Urdu.');
 const beforeDeletion=await Promise.all(['billing_orders','billing_events'].map(table=>query('SELECT * FROM '+table+' ORDER BY id')));
 same((await request('/api/account/manage',{method:'POST',data:{action:'delete-data',confirm:'yes'}})).status,200,'Clearing the ordinary viewing profile still works.');
 same(await Promise.all(['billing_orders','billing_events'].map(table=>query('SELECT * FROM '+table+' ORDER BY id'))),beforeDeletion,'Clearing a viewing profile retains financial reconciliation and event records.');
 await db.prepare("UPDATE members SET status='suspended' WHERE user_id=?").bind(actor(VIEWER).userId).run();
 same((await request('/api/membership')).status,200,'Suspended users can review their own payments.');
 same((await request('/api/membership/receipt?id='+bound.id)).status,200,'Suspended users can download their own completed records.');
 same((await request('/api/account/export')).status,200,'Suspended users can export their own payment history.');
 const counts=await helper.billingCounts();same(counts.liveOrders,(await first("SELECT COUNT(*) AS n FROM billing_orders WHERE environment='live'")).n,'Owner live totals are separate from sandbox records.');
 same(counts.sandboxOrders,2,'Sandbox activity is counted separately and is not live income.');

 console.log('Checking monthly/yearly USD snapshots, calendar boundaries and mixed renewals.');
 for(const [start,end] of [['2027-01-31T12:13:14Z','2027-02-28T12:13:14Z'],['2028-01-31T01:02:03Z','2028-02-29T01:02:03Z'],['2026-12-31T23:59:59Z','2027-01-31T23:59:59Z'],['2028-02-29T12:00:00Z','2028-03-29T12:00:00Z'],['2026-04-30T00:00:00Z','2026-05-30T00:00:00Z']])same(helper.membershipEnd(Date.parse(start)/1000,1),Date.parse(end)/1000,'Monthly expiry preserves UTC time and clamps to the target calendar month.');
 for(const duration of [0,2,6,24,1.5,'1',NaN]){assert.throws(()=>helper.membershipEnd(clock,duration));checks++;}
 for(const value of [null,'annual','weekly','Monthly',1]){assert.throws(()=>helper.billingPlanId(value));checks++;}
 const legacyState=await query('SELECT * FROM billing_orders ORDER BY id'),previousPlan=await helper.annualPlan();
 const dualSave=await request('/api/admin/billing',{user:OWNER,method:'POST',data:dualPlanForm(previousPlan.token)});
 same(dualSave.status,200,'Owner saves both reviewed dollar prices through the actual route.');
 let dual=await helper.annualPlan();same(plain(helper.membershipPlans(dual)).map(({id,amountMinor,currency,periodMonths})=>({id,amountMinor,currency,periodMonths})),[{id:'monthly',amountMinor:100,currency:'USD',periodMonths:1},{id:'yearly',amountMinor:1000,currency:'USD',periodMonths:12}],'Both real order choices have exact prices and explicit calendar durations.');
 same(helper.annualSaving(helper.membershipPlans(dual)),200,'Yearly savings compare exactly against twelve monthly purchases.');
 same(await query('SELECT * FROM billing_orders ORDER BY id'),legacyState,'Adding dollar plans preserves every original PKR invoice and annual period.');
 const unchangedDual=await financialState();await helper.saveAnnualPlan(actor(OWNER),dualPlanForm(dual.token));same(await financialState(),unchangedDual,'An identical two-price draft save does not append another audit.');
 for(const form of [dualPlanForm(dual.token,{monthly:'0'}),dualPlanForm(dual.token,{yearly:'1.001'}),dualPlanForm(dual.token,{currency:'EUR'}),planForm('10',dual.token)])await assert.rejects(helper.saveAnnualPlan(actor(OWNER),form)).then(()=>checks++);
 same(await financialState(),unchangedDual,'Malformed prices, unsupported currency and old annual-only forms cannot erase either configured plan.');
 const monthlyId=randomUUID(),overlap=await Promise.allSettled(['monthly','yearly'].map(planId=>helper.createBillingOrder(actor(OTHER).userId,monthlyId,'fixture','live',dual.token,planId)));
 same(overlap.filter(result=>result.status==='fulfilled').length,1,'The same request ID cannot become both a monthly and yearly order.');
 same(overlap.find(result=>result.status==='rejected').reason.status,409,'A concurrent plan switch gets a conflict instead of a mismatched duration.');
 const monthly=await order({user:OTHER,planId:'monthly'}),yearly=await order({user:OTHER,planId:'yearly'});
 same([monthly.amount_minor,monthly.currency,monthly.period_months],[100,'USD',1],'A monthly order snapshots one dollar and one calendar month.');
 same([yearly.amount_minor,yearly.currency,yearly.period_months],[1000,'USD',12],'A yearly order snapshots ten dollars and twelve calendar months.');
 await helper.saveAnnualPlan(actor(OWNER),dualPlanForm(dual.token,{monthly:'2.00',yearly:'20.00'}));
 await helper.recordConfirmedBillingEvent(event(monthly));
 const paidMonthly=await getOrder(monthly.id);same(paidMonthly.period_end,helper.membershipEnd(paidMonthly.period_start,1),'Confirmation uses the purchased month despite a later price change.');
 same([paidMonthly.amount_minor,paidMonthly.currency,paidMonthly.period_months],[100,'USD',1],'Price changes cannot rewrite a paid monthly quote.');
 await helper.recordConfirmedBillingEvent(event(yearly));
 const paidYearly=await getOrder(yearly.id);same(paidYearly.period_start,paidMonthly.period_end,'Switching to yearly starts after the paid monthly period.');same(paidYearly.period_end,helper.annualEnd(paidYearly.period_start),'The purchased yearly quote still grants twelve calendar months.');
 const receiptMonth=await request('/api/membership/receipt?id='+monthly.id,{user:OTHER});same(receiptMonth.status,200,'An own confirmed monthly receipt downloads through the built Worker.');same([receiptMonth.json().version,receiptMonth.json().payment.period_months,receiptMonth.json().payment.amount_minor,receiptMonth.json().payment.currency],[2,1,100,'USD'],'A receipt records the purchased month and original dollar quote.');
 const monthlyExport=await request('/api/account/export',{user:OTHER});same(monthlyExport.json().paymentRecords.find(record=>record.id===monthly.id).period_months,1,'Own-account exports preserve monthly duration.');
 const preservedReceipt=await request('/api/membership/receipt?id='+bound.id);same(preservedReceipt.json().payment.period_months,12,'Earlier annual PKR records retain the explicit twelve-month migration default.');
 const mixed=await Promise.all(['monthly','yearly','monthly','yearly'].map(planId=>order({user:OTHER,planId})));
 check((await Promise.allSettled(mixed.map(value=>helper.recordConfirmedBillingEvent(event(value))))).every(result=>result.status==='fulfilled'),'Concurrent mixed-duration renewals confirm against the same protected tail.');
 const mixedPeriods=await query('SELECT * FROM billing_orders WHERE id IN (SELECT value FROM json_each(?)) ORDER BY period_start',JSON.stringify(mixed.map(value=>value.id)));
 for(let i=0;i<mixedPeriods.length;i++){same(mixedPeriods[i].period_end,helper.membershipEnd(mixedPeriods[i].period_start,mixedPeriods[i].period_months),'Each mixed renewal retains its own calendar duration.');if(i>0)same(mixedPeriods[i].period_start,mixedPeriods[i-1].period_end,'Mixed renewals are contiguous without overlapping grants.');}
 const monthlyRefund=event(monthly,'refunded');await helper.recordConfirmedBillingEvent(monthlyRefund);await helper.recordConfirmedBillingEvent(event(monthly));same((await getOrder(monthly.id)).status,'refunded','A historical success cannot revive a refunded dollar month.');
 const invalidDuration=await order({user:OTHER,planId:'monthly'});await db.prepare('UPDATE billing_orders SET period_months=3 WHERE id=?').bind(invalidDuration.id).run();const invalidPeriodState=await financialState();await rejected(helper.recordConfirmedBillingEvent(event(invalidDuration)),409,'An unsupported stored duration requires review rather than a grant.');same(await financialState(),invalidPeriodState,'Invalid duration cannot create events or change financial state.');await db.prepare('UPDATE billing_orders SET period_months=1 WHERE id=?').bind(invalidDuration.id).run();
 const dualFull=await request('/api/admin/backup?scope=full&confirm=yes',{user:OWNER});same(dualFull.json().version,3,'Financial backups explicitly declare the duration-aware version.');const backedMonthly=dualFull.json().tables.billing_orders.find(record=>record.id===monthly.id);same([backedMonthly.period_months,backedMonthly.amount_minor,backedMonthly.currency],[1,100,'USD'],'Full backup retains the original monthly quote and duration after refund.');
 const ownerDraft=await helper.annualPlan(),ownerRace=await financialState();
 beforeBatch=()=>db.prepare("UPDATE settings SET value=? WHERE key='owner_user_id'").bind(actor(OTHER).userId).run();
 await rejected(helper.saveAnnualPlan(actor(OWNER),dualPlanForm(ownerDraft.token,{monthly:'3.00'})),403,'Ownership changing immediately before commit refuses the old owner’s draft write.');
 same((await first("SELECT value FROM settings WHERE key='annual_membership_plan'")).value,ownerDraft.raw,'A lost owner permission cannot change either membership price.');
 same((await query("SELECT * FROM audit_events ORDER BY rowid")),ownerRace[2],'A denied price mutation creates no billing audit.');
 await db.prepare("UPDATE settings SET value=? WHERE key='owner_user_id'").bind(actor(OWNER).userId).run();
 same(await financialState(),ownerRace,'The denied transaction preserves all financial data after restoring the fixture owner.');
 check(!(await query('PRAGMA foreign_key_check')).length,'Billing fixtures leave no orphan references.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated billing amount, concurrency, renewal, refund, privacy, recovery and preservation checks. Real gateway sandbox acceptance remains required.');
