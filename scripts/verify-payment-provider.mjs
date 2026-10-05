// Built Worker + fresh D1/R2 + blocked external network. Provider responses are
// local protocol fixtures, not real Safepay sandbox acceptance.
import assert from 'node:assert/strict';
import { createHash,createHmac,randomUUID } from 'node:crypto';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Payment verification accepts no URL, merchant credentials or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'provider-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','provider-viewer@example.test'),OTHER=identity('other','provider-other@example.test'),EDITOR=identity('editor','provider-editor@example.test'),SUPPORT=identity('support','provider-support@example.test'),SUSPENDED=identity('suspended','provider-suspended@example.test');
const userId=user=>user['oai-authenticated-user-id'];
const synthetic={
 SAFEPAY_ENVIRONMENT:'sandbox',SAFEPAY_PUBLIC_KEY:'sec_00000000000000000000000000000000',
 SAFEPAY_SECRET_KEY:'fixture-merchant-key-not-a-real-key',SAFEPAY_WEBHOOK_SECRET:'fixture-webhook-key-not-a-real-key',
 SAFEPAY_WEBHOOK_SECRET_PREVIOUS:'fixture-previous-key-not-a-real-key',STREAM_BILLING_ORIGIN:'https://ahsan-stream.example.test'
};
const approvedPlan=JSON.stringify({amountMinor:12500,currency:'PKR',renewal:'manual',status:'draft'});
const approvedHash=createHash('sha256').update(approvedPlan).digest('hex');
const approvedLive={...synthetic,SAFEPAY_ENVIRONMENT:'live',STREAM_VIEWING_MODE:'paid',STREAM_PAID_RELEASE_APPROVED:'yes',STREAM_ACTIVE_PLAN_HASH:approvedHash};
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-provider-'));
let runtime,db,checks=0,trackers=new Map(),calls=[],setupOverride=null,reportOverride=null,passportOverride=null,setupUnavailable=false;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;},check=(value,label)=>{assert.ok(value,label);checks++;};
const first=(sql,...values)=>db.prepare(sql).bind(...values).first(),query=(sql,...values)=>db.prepare(sql).bind(...values).all().then(result=>result.results);
async function state(){return Promise.all(['billing_orders','billing_events','audit_events','settings'].map(table=>query('SELECT * FROM '+table+' ORDER BY rowid')));}
async function request(route,{user=OWNER,method='GET',data,raw,headers:extra={},sourceOrigin,native=false}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 // Early body/signature refusals can close Miniflare's HTTP/1 connection.
 // Each fixture exchange owns its connection; never reuse a closing socket.
 const headers={Accept:native?'text/html':'application/json',Connection:'close',...(user||{}),...extra};
 if(method!=='GET'&&!route.startsWith('/api/billing/'))headers.Origin=sourceOrigin===null?'':sourceOrigin||origin.origin;
 const options={method,headers,redirect:'manual',signal:AbortSignal.timeout(15000)};
 if(data){options.body=new URLSearchParams(data);headers['Content-Type']='application/x-www-form-urlencoded';}
 if(raw!==undefined){options.body=raw;if(raw instanceof ReadableStream)options.duplex='half';}
 let response;try{response=await fetch(new URL(route,origin),options);}catch(error){throw new Error('Local provider-fixture transport failed: '+method+' '+route,{cause:error});}
 const text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
function fixtureTracker(reference){const item=trackers.get(reference);if(!item)throw new Error('An unseeded local provider tracker was requested.');return {token:reference,client:synthetic.SAFEPAY_PUBLIC_KEY,environment:item.environment,state:item.state,metadata:{order_id:item.id},purchase_totals:{quote_amount:{amount:item.amount,currency:item.currency||'PKR'}}};}
function providerMock(){
 return async request=>{
  const url=new URL(request.url),route=url.pathname,method=request.method;
  if(!['https://sandbox.api.getsafepay.com','https://api.getsafepay.com'].includes(url.origin))throw new Error('External networking is blocked by the local provider fixture.');
  if(route==='/order/payments/v3/'&&method==='POST'){
   const data=await request.json();calls.push({path:route,method,amount:data.amount,currency:data.currency,periodMonths:data.metadata.period_months,orderId:data.metadata.order_id});
   if(setupUnavailable){setupUnavailable=false;return Response.json({error:'fixture setup unavailable'},{status:503});}
   const reference='track_'+randomUUID();trackers.set(reference,{id:data.metadata.order_id,amount:data.amount,currency:data.currency,environment:url.hostname.startsWith('sandbox.')?'sandbox':'production',state:'TRACKER_STARTED'});
   const tracker=fixtureTracker(reference);if(setupOverride){Object.assign(tracker,setupOverride);setupOverride=null;}
   return Response.json({data:{tracker},status:{errors:[],message:'success'}});
  }
  if(route==='/client/passport/v1/token'&&method==='POST'){
   calls.push({path:route,method});const data=passportOverride??'fixture-authentication-token-only';passportOverride=null;
   return Response.json({data});
  }
  if(/^\/reporter\/api\/v1\/payments\/track_[A-Za-z0-9_-]+$/.test(route)&&method==='GET'){
   calls.push({path:route,method});const reference=route.split('/').at(-1),tracker=fixtureTracker(reference);
   if(reportOverride){Object.assign(tracker,reportOverride);reportOverride=null;}
   return Response.json({data:{tracker},status:{errors:[],message:'success'}});
  }
  throw new Error('An unexpected outbound request was blocked by the local provider fixture.');
 };
}
async function open(bindings){
 trackers=new Map();calls=[];setupOverride=null;reportOverride=null;passportOverride=null;setupUnavailable=false;
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,randomUUID()),name:'ahsan-stream-provider-fixture',runtimeBindings:bindings,outboundService:providerMock()});db=await runtime.getD1Database('DB');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'The owner initializes through the built Worker.');
 for(const user of [VIEWER,OTHER,EDITOR,SUPPORT,SUSPENDED])same((await request('/profile',{user})).status,200,'Viewer identities use the existing account flow.');
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(userId(EDITOR)),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(userId(SUPPORT)),db.prepare("UPDATE members SET role='admin',status='suspended' WHERE user_id=?").bind(userId(SUSPENDED))]);
}
async function close(){if(runtime){await runtime.dispose();runtime=null;}}
async function delayedCustomerCheckout(data,{native=false}={}){
 await db.prepare('UPDATE members SET last_seen_at=0 WHERE user_id=?').bind(userId(VIEWER)).run();
 const content=Buffer.from(new URLSearchParams(data).toString());let controller;
 const body=new ReadableStream({start(c){controller=c;c.enqueue(content.subarray(0,1));}});
 const pending=request('/api/membership/checkout',{user:VIEWER,method:'POST',raw:body,native,headers:{'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(content.length)}});
 const access=async status=>{
  const member=await first('SELECT * FROM members WHERE user_id=?',userId(VIEWER));
  same((await request('/api/admin/members',{method:'POST',data:{action:'status',user_id:member.user_id,email:member.email,expected_role:member.role,expected_status:member.status,status,confirm:'yes'}})).status,200,'The real fixture Owner changes customer access.');
 };
 try{
  const deadline=Date.now()+5000;
  while(!(await first('SELECT last_seen_at FROM members WHERE user_id=?',userId(VIEWER))).last_seen_at){if(Date.now()>deadline)throw new Error('Customer entry authorization was not observed.');await new Promise(r=>setTimeout(r,10));}
  await access('suspended');const before=await state(),beforeCalls=calls.length;
  controller.enqueue(content.subarray(1));controller.close();const result=await pending;
  same(result.status,403,'Suspension before the body finishes denies customer checkout '+data.action);same(await state(),before,'Denied pending checkout preserves all financial records/settings/audits.');same(calls.length,beforeCalls,'A denied customer request starts no provider I/O.');
  if(native)check(result.headers.get('Content-Type').startsWith('text/html'),'Native late-checkout denial retains the real form error.');
  await access('active');
 }catch(error){controller.error(error);await pending.catch(()=>{});throw error;}
}
async function savePrice(price='125.00'){
 const token=(await request('/admin/billing')).text.match(/name="expected_plan"[^>]*value="([^"]+)"/)[1];
 same((await request('/api/admin/billing',{method:'POST',data:{annual_price:price,expected_plan:token,confirm_draft:'yes'}})).status,200,'The owner saves a draft price without enabling a checkout.');
}
const purchase=(requestId=randomUUID(),planId='yearly',token=approvedHash)=>({action:'start',plan_id:planId,request_id:requestId,expected_plan:token,confirm_purchase:'yes'});
async function newLive(user=VIEWER,{native=false,requestId=randomUUID(),planId='yearly',token=approvedHash}={}){
 const result=await request('/api/membership/checkout',{user,method:'POST',native,data:purchase(requestId,planId,token)});
 same(result.status,native?303:200,'A reviewed own live checkout uses the native/enhanced form contract.');
 const location=native?result.headers.get('Location'):result.json().redirect;
 const id=new URL(location,'https://fixture.test').searchParams.get('id'),order=await first('SELECT * FROM billing_orders WHERE id=?',id);
 same(order.user_id,userId(user),'The checkout derives account ownership from trusted sign-in.');return order;
}
async function newTest(planId='yearly'){
 const page=await request('/admin/billing');same(page.status,200,'The sandbox control renders for the owner.');
 const token=page.text.match(/name="expected_plan"[^>]*value="([^"]+)"/)?.[1];check(token,'The saved price review token is rendered.');
 const response=await request('/api/admin/billing/checkout',{method:'POST',data:{action:'start',plan_id:planId,request_id:randomUUID(),expected_plan:token,confirm_sandbox:'yes'}});
 same(response.status,200,'A confirmed owner sandbox order starts: '+response.text+'; local transport calls: '+calls.length);return first('SELECT * FROM billing_orders WHERE id=?',new URL(response.json().redirect,'https://fixture.test').searchParams.get('id'));
}
function payload(order,type='payment.succeeded',changes={}){
 return {token:'evt_'+randomUUID(),version:'2.0.0',merchant_api_key:synthetic.SAFEPAY_PUBLIC_KEY,type,
  data:{tracker:order.provider_reference,intent:'CYBERSOURCE',state:'TRACKER_ENDED',amount:order.amount_minor,currency:order.currency,metadata:{order_id:order.id},charged_at:{seconds:Math.floor(Date.now()/1000),nanos:0},...changes}};
}
async function event(value,{key=synthetic.SAFEPAY_WEBHOOK_SECRET,raw=JSON.stringify(value),...options}={}){
 const signature=createHmac('sha512',key).update(raw).digest('hex');
 return request('/api/billing/safepay',{user:null,method:'POST',raw,headers:{'Content-Type':'application/json','X-SFPY-SIGNATURE':signature},...options});
}
async function seedOrder(id,user,{environment='production',paidAt=Math.floor(Date.now()/1000),state:status='TRACKER_STARTED'}={}){
 const reference='track_'+randomUUID(),time=paidAt-30;
 await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,provider_reference,amount_minor,currency,status,created_at,updated_at) VALUES (?,?,?,'safepay',?, ?,12500,'PKR','pending',?,?)").bind(id,userId(user),randomUUID(),environment==='production'?'live':'sandbox',reference,time,time).run();
 trackers.set(reference,{id,amount:12500,environment,state:status});return first('SELECT * FROM billing_orders WHERE id=?',id);
}
try{
 console.log('Checking disabled configuration and owner-only sandbox order creation.');
 await open({});
 const disabled=await state();same((await request('/api/admin/billing/checkout',{method:'POST',data:{action:'start'}})).status,503,'Incomplete provider settings do not open an order.');
 same((await request('/api/billing/safepay',{user:null,method:'POST',raw:'{}',headers:{'Content-Type':'application/json'}})).status,503,'Unconfigured events cannot change records.');
 same(await state(),disabled,'Unconfigured payment requests preserve all billing data.');same(calls.length,0,'Unconfigured requests make no provider calls.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase()})).status,503,'Unconfigured customer purchases cannot create an order.');
 check(!(await request('/membership',{user:VIEWER})).text.includes('name="confirm_purchase"'),'Free membership pages do not display a purchase form.');
 await close();await open(synthetic);
 const planPage=await request('/admin/billing'),token=planPage.text.match(/name="expected_plan"[^>]*value="([^"]+)"/)[1];
 same((await request('/api/admin/billing',{method:'POST',data:{annual_price:'125.00',expected_plan:token,confirm_draft:'yes'}})).status,200,'The owner prepares an exact sandbox price.');
 const plan=JSON.parse((await first("SELECT value FROM settings WHERE key='annual_membership_plan'")).value);same(plan.amountMinor,12500,'Sandbox price is in integer minor units.');
 const protectedState=await state();
 for(const user of [VIEWER,EDITOR,SUPPORT,SUSPENDED,null])same((await request('/api/admin/billing/checkout',{user,method:'POST',raw:'malformed',headers:{'Content-Type':'text/plain'}})).status,user?403:401,'Sandbox role enforcement precedes body parsing and provider calls.');
 for(const sourceOrigin of ['https://outside.example',null])same((await request('/api/admin/billing/checkout',{method:'POST',sourceOrigin,data:{action:'start'}})).status,403,'Sandbox checkout requires same-origin submission.');
 same(await state(),protectedState,'Denied sandbox starts preserve current records.');same(calls.length,0,'Denied starts never contact the provider.');
 const order=await newTest();same(order.amount_minor,12500,'The provider order retains the reviewed price.');same(order.environment,'sandbox','An owner test cannot become a live order.');
 same(calls[0].amount,12500,'The adapter sends the server price to the fixed sandbox endpoint.');
 const urlPage=await request('/admin/billing/checkout?id='+order.id);same(urlPage.status,200,'The owner can open the bound sandbox checkout page.');
 const href=urlPage.text.match(/href="([^"]+)"[^>]*>Open Safepay test checkout/)?.[1];check(href,'A usable top-level checkout link renders.');
 const checkout=new URL(href.replaceAll('&amp;','&'));same(checkout.origin,'https://sandbox.api.getsafepay.com','Hosted checkout uses the official fixed sandbox host.');
 same(checkout.pathname,'/embedded/','Hosted checkout uses the official SDK URL path.');same(checkout.searchParams.get('tracker'),order.provider_reference,'Only the immutable bound tracker is exposed.');
 same(new URL(checkout.searchParams.get('redirect_url')).origin,'https://ahsan-stream.example.test','The return address uses configured canonical origin, not an incoming Host header.');
 check(urlPage.text.includes('target="_top"')&&urlPage.text.includes('rel="noreferrer"'),'The checkout opens outside the Site iframe without referring its token.');
 check(!urlPage.text.includes(synthetic.SAFEPAY_SECRET_KEY)&&!urlPage.text.includes(synthetic.SAFEPAY_WEBHOOK_SECRET),'Merchant and webhook secrets never appear in owner HTML.');
 const returned=await request('/admin/billing/checkout?id='+order.id+'&returned=success&status=paid');
 check(returned.text.includes('does not confirm payment')&&returned.text.includes('<strong>pending</strong>'),'A fabricated success return never claims a paid order.');
 same((await first('SELECT status FROM billing_orders WHERE id=?',order.id)).status,'pending','Browser return parameters cannot write a payment.');
 const checkPending=await request('/api/admin/billing/checkout',{method:'POST',data:{action:'check',order_id:order.id}});
 same(checkPending.json().confirmed,false,'An unfinished tracker does not grant membership.');
 same((await request('/admin/billing/checkout?id='+order.id,{user:VIEWER})).status,404,'Viewers cannot open owner test records.');
 same((await request('/api/admin/billing/checkout',{method:'POST',data:{action:'check',order_id:randomUUID()}})).status,404,'A test status check cannot use an unknown order.');
 const retryToken=(await request('/admin/billing')).text.match(/name="expected_plan"[^>]*value="([^"]+)"/)[1],retryId=randomUUID();
 const retries=await Promise.all(Array.from({length:8},()=>request('/api/admin/billing/checkout',{method:'POST',data:{action:'start',plan_id:'yearly',request_id:retryId,expected_plan:retryToken,confirm_sandbox:'yes'}})));
 check(retries.every(value=>value.status===200),'Concurrent sandbox starts converge on a bound saved order.');
 same(new Set(retries.map(value=>value.json().redirect)).size,1,'No second checkout order is exposed across retries.');
 same((await first('SELECT COUNT(*) AS n FROM billing_orders WHERE user_id=? AND request_id=?',userId(OWNER),retryId)).n,1,'Concurrent starts persist one owner request.');
 setupOverride={purchase_totals:{quote_amount:{amount:1,currency:'PKR'}}};
 const badStart=await request('/api/admin/billing/checkout',{method:'POST',data:{action:'start',plan_id:'yearly',request_id:randomUUID(),expected_plan:retryToken,confirm_sandbox:'yes'}});
 same(badStart.status,409,'Wrong provider amounts cannot expose a hosted checkout URL.');
 same((await query("SELECT * FROM billing_orders WHERE provider_reference IS NULL")).length,1,'A mismatched provider response stays unbound and unpaid.');
 passportOverride={private:'unexpected'};
 const badToken=await request('/admin/billing/checkout?id='+order.id);check(badToken.text.includes('temporarily unavailable')&&!badToken.text.includes('Open Safepay test checkout'),'Malformed passport responses keep the saved order and offer confirmation.');

 console.log('Checking raw signatures, rotation, bounds, wrong values and ordered events.');
 const beforeInvalid=await state(),providerCalls=calls.length;
 for(const signature of ['', '0'.repeat(128),'g'.repeat(128),'0'.repeat(128)+', '+ '0'.repeat(128)]){
  same((await request('/api/billing/safepay',{user:null,method:'POST',raw:'{}',headers:{'Content-Type':'application/json','X-SFPY-SIGNATURE':signature}})).status,401,'Missing, forged and ambiguous event signatures are rejected.');
 }
 same(calls.length,providerCalls,'Invalid signatures cannot trigger merchant API requests.');
 same(await state(),beforeInvalid,'Invalid signatures cannot touch financial records.');
 const notification=payload(order),raw=JSON.stringify(notification,null,2);
 same((await event(notification,{raw})).status,503,'A valid historical capture still needs a currently confirmed provider state.');
 same(await state(),beforeInvalid,'An unconfirmed capture cannot append any event or entitlement.');
 for(const changed of [
  {...notification,merchant_api_key:'sec_other_merchant_key'}, {...notification,version:'1.0.0'},
  {...notification,data:{...notification.data,amount:1}}, {...notification,data:{...notification.data,currency:'USD'}},
  {...notification,data:{...notification.data,tracker:'track_'+randomUUID()}},
  {...notification,data:{...notification.data,metadata:{order_id:'another-order'}}},
  {...notification,data:{...notification.data,charged_at:{seconds:Math.floor(Date.now()/1000)+301}}}
 ])check((await event(changed)).status>=400,'Signed wrong merchant, amount, currency, date and reference values are rejected.');
 same(await state(),beforeInvalid,'Mismatched signed values preserve saved orders and events.');
 const changedBytes=await request('/api/billing/safepay',{user:null,method:'POST',raw:raw+'\n',headers:{'Content-Type':'application/json','X-SFPY-SIGNATURE':createHmac('sha512',synthetic.SAFEPAY_WEBHOOK_SECRET).update(raw).digest('hex')}});
 same(changedBytes.status,401,'Signature verification uses exact received bytes, including whitespace.');
 const huge='x'.repeat(65537),hugeSignature=createHmac('sha512',synthetic.SAFEPAY_WEBHOOK_SECRET).update(huge).digest('hex');
 same((await request('/api/billing/safepay',{user:null,method:'POST',raw:huge,headers:{'Content-Type':'application/json','X-SFPY-SIGNATURE':hugeSignature}})).status,413,'Signed bodies are bounded before parsing.');
 const chunked=new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode(huge));controller.close();}});
 same((await request('/api/billing/safepay',{user:null,method:'POST',raw:chunked,headers:{'Content-Type':'application/json','X-SFPY-SIGNATURE':hugeSignature}})).status,413,'Chunked events with no Content-Length retain the same bound.');
 trackers.get(order.provider_reference).state='TRACKER_ENDED';
 const paid=await event(notification,{raw,key:synthetic.SAFEPAY_WEBHOOK_SECRET_PREVIOUS});same(paid.status,200,'The configured previous HMAC key works during rotation.');
 same((await first('SELECT paid_at FROM billing_orders WHERE id=?',order.id)).paid_at,notification.data.charged_at.seconds,'A newly signed capture retains its provider timestamp.');
 const completed=await state();same((await event(notification,{raw})).json().duplicate,true,'A replay of the same signed event deduplicates.');
 same(await state(),completed,'Replays preserve the recorded grant and audit.');
 same((await request('/api/membership',{user:OWNER})).json().membership.status,'none','Sandbox payment never grants live membership.');
 const partial=payload(order,'payment.refunded',{state:'TRACKER_PARTIAL_REFUND',refund_amount:100,balance:12400});
 trackers.get(order.provider_reference).state='TRACKER_PARTIAL_REFUND';
 same((await event(partial)).status,200,'A partial refund is accepted for review.');
 same((await first('SELECT status FROM billing_orders WHERE id=?',order.id)).status,'paid','A partial refund cannot revoke a whole annual membership.');
 trackers.get(order.provider_reference).state='TRACKER_REFUNDED';
 same((await event(payload(order,'payment.refunded',{state:'TRACKER_REFUNDED',refund_amount:12400,balance:0}))).status,200,'The reporter confirms a cumulative full refund.');
 same((await first('SELECT status FROM billing_orders WHERE id=?',order.id)).status,'refunded','A full refund updates the saved order.');
 same((await event(notification)).status,200,'A late historical success remains safely acknowledged after refund.');
 same((await first('SELECT status FROM billing_orders WHERE id=?',order.id)).status,'refunded','A late success cannot resurrect a refunded payment.');
 for(const trackerState of ['TRACKER_CANCELLED','TRACKER_EXPIRED']){
  const item=await newTest();trackers.get(item.provider_reference).state=trackerState;
  same((await request('/api/admin/billing/checkout',{method:'POST',data:{action:'check',order_id:item.id}})).json().confirmed,true,'The server confirms cancelled or expired checkout.');
  same((await first('SELECT status FROM billing_orders WHERE id=?',item.id)).status,trackerState==='TRACKER_CANCELLED'?'cancelled':'expired','Cancellation/expiry are provider-confirmed saved states.');
 }
 reportOverride={client:'sec_wrong_merchant_reference'};
 const mismatchState=await state();same((await request('/api/admin/billing/checkout',{method:'POST',data:{action:'check',order_id:order.id}})).status,409,'Reporter merchant values must match the saved merchant.');
 same(await state(),mismatchState,'Wrong reporter values cannot modify records.');
 same((await event({...notification,token:'evt_'+randomUUID(),type:'authorization.succeeded'})).json().ignored,true,'Authorization or unrelated signed events do not grant membership.');
 check(!(await query('PRAGMA foreign_key_check')).length,'Sandbox provider processing keeps references consistent.');
 await close();

 console.log('Checking customer checkout, reviewed live pricing, account isolation and native forms.');
 await open(approvedLive);await savePrice();
 const membershipPage=await request('/membership',{user:VIEWER});same(membershipPage.status,200,'The approved live membership page renders for its viewer.');
 check(membershipPage.text.includes('PKR 125.00')&&membershipPage.text.includes('no automatic future charge')&&membershipPage.text.includes('name="confirm_purchase"'),'The offer explains the exact reviewed price and manual renewal before purchase.');
 const deniedState=await state(),deniedCalls=calls.length;
 for(const user of [null,SUSPENDED])same((await request('/api/membership/checkout',{user,method:'POST',raw:'malformed',headers:{'Content-Type':'text/plain'}})).status,user?403:401,'Customer authentication/suspension precede body parsing.');
 for(const sourceOrigin of [null,'https://outside.example'])same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',sourceOrigin,data:purchase()})).status,403,'Customer purchases reject cross-origin and missing-origin writes.');
 for(const data of [{...purchase(),confirm_purchase:'no'},{...purchase(),amount_minor:'1'},{...purchase(),user_id:userId(OTHER)},new URLSearchParams([...Object.entries(purchase()),['confirm_purchase','yes']])])same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data})).status,400,'Consent, duplicate fields and supplied price/user values cannot bypass the reviewed form.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:{...purchase(),expected_plan:'0'.repeat(64)}})).status,409,'A stale reviewed offer cannot start a payment.');
 same(await state(),deniedState,'Rejected live purchases preserve every payment, setting and audit record.');same(calls.length,deniedCalls,'Rejected live purchases make no provider call.');
 await delayedCustomerCheckout(purchase());
 const live=await newLive(VIEWER,{native:true});same(live.environment,'live','A customer checkout is recorded in the live namespace.');same(live.amount_minor,12500,'The customer cannot choose a different invoice price.');
 await delayedCustomerCheckout(purchase(live.request_id));
 await delayedCustomerCheckout({action:'check',order_id:live.id},{native:true});
 const livePage=await request('/membership/checkout?id='+live.id,{user:VIEWER}),liveHref=livePage.text.match(/href="([^"]+)"[^>]*>Open Safepay checkout/)?.[1];check(liveHref,'A pending customer can open its own hosted checkout.');
 const liveUrl=new URL(liveHref.replaceAll('&amp;','&'));same(liveUrl.origin,'https://getsafepay.com','Live checkout uses the official production checkout host.');same(liveUrl.searchParams.get('environment'),'production','Production checkout does not accidentally target the sandbox.');
 same(new URL(liveUrl.searchParams.get('redirect_url')).pathname,'/membership/checkout','Customer return goes to its own review page.');same(new URL(liveUrl.searchParams.get('redirect_url')).origin,synthetic.STREAM_BILLING_ORIGIN,'The customer return origin is protected runtime configuration.');
 check(livePage.text.includes('target="_top"')&&livePage.text.includes('rel="noreferrer"'),'Customer checkout uses a top-level, non-referring anchor.');
 check(!livePage.text.includes(synthetic.SAFEPAY_SECRET_KEY)&&!livePage.text.includes(synthetic.SAFEPAY_WEBHOOK_SECRET),'Customer HTML contains no merchant or webhook secret.');
 for(const user of [OTHER,EDITOR,SUPPORT,OWNER])same((await request('/membership/checkout?id='+live.id,{user})).status,404,'Even staff cannot open another customer checkout through the own-account page.');
 same((await request('/api/membership/checkout',{user:OTHER,method:'POST',data:{action:'check',order_id:live.id}})).status,404,'A different viewer cannot reconcile another account order.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:{action:'check',order_id:live.id,tracker:'track_forged'}})).status,400,'A browser cannot supply a tracker for payment confirmation.');
 const fakeReturn=await request('/membership/checkout?id='+live.id+'&returned=success&status=paid',{user:VIEWER});check(fakeReturn.text.includes('not payment confirmation')&&fakeReturn.text.includes('Awaiting confirmation'),'A fabricated customer return cannot claim payment.');
 same((await first('SELECT status FROM billing_orders WHERE id=?',live.id)).status,'pending','A fabricated customer return cannot write membership.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:{action:'check',order_id:live.id}})).json().confirmed,false,'Pending customer payment does not grant access.');
 same((await request('/api/admin/billing/orders',{method:'POST',data:{action:'check',order_id:live.id,return_to:'/admin/billing/orders/'+live.id+'?q=provider'}})).json().confirmed,false,'The owner can check a customer order through the same verified provider contract.');
 const currentHistory=(await request('/api/membership',{user:VIEWER})).json();check(currentHistory.records.some(record=>record.id===live.id),'Customer order appears in its own private payment history.');
 same((await request('/api/membership/receipt?id='+live.id,{user:VIEWER})).status,404,'An unfinished checkout cannot produce a completed-payment record.');
 const display=language=>({section:'display',language,theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'});
 same((await request('/api/account/preferences',{user:VIEWER,method:'POST',data:display('ur-Latn')})).status,200,'Customer language changes use the existing preferences route.');
 const urMembership=await request('/membership',{user:VIEWER}),urCheckout=await request('/membership/checkout?id='+live.id,{user:VIEWER});
 check(urMembership.text.includes('manual renewal ki terms samajhta hoon')&&urMembership.text.includes('Aap ke payment records'),'Roman Urdu explains purchase terms and own payment records.');
 check(urCheckout.text.includes('Safepay checkout kholein')&&urCheckout.text.includes('Payment status check karein'),'Roman Urdu checkout retains actionable provider and status controls.');
 same((await request('/api/account/preferences',{user:VIEWER,method:'POST',data:display('en')})).status,200,'Customer display preferences can return to English.');
 console.log('Checking interrupted live checkout recovery without a new order or price rewrite.');
 const interruptedRequest=randomUUID();setupUnavailable=true;
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase(interruptedRequest)})).status,503,'A provider setup failure reports temporary unavailability.');
 const interrupted=await first('SELECT * FROM billing_orders WHERE user_id=? AND request_id=?',userId(VIEWER),interruptedRequest);
 check(interrupted&&!interrupted.provider_reference&&interrupted.status==='pending','A failed setup retains its original unbound invoice for recovery.');
 const interruptedPage=await request('/membership/checkout?id='+interrupted.id,{user:VIEWER});
 check(interruptedPage.text.includes('Retry this checkout')&&interruptedPage.text.includes('name="confirm_purchase"'),'The own checkout page offers an explicitly reviewed retry of the saved order.');
 check(!interruptedPage.text.includes('Check payment status'),'An unbound order has no unusable provider-status button.');
 same((await request('/api/account/preferences',{user:VIEWER,method:'POST',data:display('ur-Latn')})).status,200,'Recovery honors existing language settings.');
 check((await request('/membership/checkout?id='+interrupted.id,{user:VIEWER})).text.includes('Isi checkout ko dobara tayyar karein'),'Roman Urdu explains interrupted checkout recovery.');
 await request('/api/account/preferences',{user:VIEWER,method:'POST',data:display('en')});
 const resume={action:'resume',order_id:interrupted.id,expected_plan:approvedHash,confirm_purchase:'yes'};
 await delayedCustomerCheckout(resume,{native:true});
 const resumeState=await state(),resumeCalls=calls.length;
 for(const user of [OTHER,EDITOR,SUPPORT,OWNER])same((await request('/api/membership/checkout',{user,method:'POST',data:resume})).status,404,'A saved-order retry remains confined to its signed-in customer.');
 for(const user of [null,SUSPENDED])same((await request('/api/membership/checkout',{user,method:'POST',data:resume})).status,user?403:401,'Suspended and anonymous customers cannot retry checkout.');
 for(const sourceOrigin of [null,'https://outside.example'])same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',sourceOrigin,data:resume})).status,403,'Checkout recovery requires a same-origin form.');
 for(const data of [{...resume,confirm_purchase:'no'},{...resume,amount_minor:'1'},{...resume,user_id:userId(OTHER)},new URLSearchParams([...Object.entries(resume),['order_id',interrupted.id]])])same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data})).status,400,'Recovery rejects missing consent, browser prices, foreign ownership and repeated fields.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:{...resume,expected_plan:'0'.repeat(64)}})).status,409,'A stale reviewed recovery offer cannot contact the provider.');
 same(await state(),resumeState,'Rejected recovery requests preserve financial and configuration records.');same(calls.length,resumeCalls,'Rejected recovery requests do not make outbound provider calls.');
 const resumed=await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:resume,native:true});same(resumed.status,303,'Interrupted checkout resumes with a native HTML form.');
 same(resumed.headers.get('Location'),'/membership/checkout?id='+interrupted.id+'&notice=prepared','The retry returns to the same saved order.');
 const recovered=await first('SELECT * FROM billing_orders WHERE id=?',interrupted.id);
 for(const key of ['id','user_id','request_id','amount_minor','currency','period_months','created_at','status','paid_at','period_start','period_end'])same(recovered[key],interrupted[key],'Preparing a retry preserves saved ownership, price and financial state.');
 check(!!recovered.provider_reference,'The recovered order stores a verified provider reference.');
 same((await first('SELECT COUNT(*) AS n FROM billing_orders WHERE user_id=? AND request_id=?',userId(VIEWER),interruptedRequest)).n,1,'Recovery cannot add a second order for the interrupted request.');
 const preparedCalls=calls.filter(item=>item.path==='/order/payments/v3/').length;
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:resume})).status,200,'A replayed recovery form safely returns its already prepared order.');
 same(calls.filter(item=>item.path==='/order/payments/v3/').length,preparedCalls,'A bound retry does not create another provider tracker.');
 await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,amount_minor,currency,status,created_at,updated_at) VALUES ('old-price-unbound',?,'old-price-request','safepay','live',12400,'PKR','pending',1,1)").bind(userId(VIEWER)).run();
 const oldPriceState=await state(),oldPriceCalls=calls.length;
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:{...resume,order_id:'old-price-unbound'}})).status,409,'A different approved price cannot rewrite or prepare an older unbound invoice.');
 const oldPricePage=await request('/membership/checkout?id=old-price-unbound',{user:VIEWER});check(!oldPricePage.text.includes('Retry this checkout')&&oldPricePage.text.includes('Contact support'),'An unmatched saved price leads to support without a misleading retry button.');
 same(await state(),oldPriceState,'A price mismatch preserves the older saved invoice.');same(calls.length,oldPriceCalls,'A saved price mismatch makes no merchant request.');
 console.log('Checking live entitlement guards on watch pages, files, ranges and cache validators.');
 const r2=await runtime.getR2Bucket('BUCKET'),video=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4'));
 await r2.put('paid-video-object',video);await r2.put('paid-poster-object','fixture poster bytes');
 await db.batch([
  db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES ('paid-video',?,'paid-video-object','Protected.mp4','video','video/mp4',?,'ready',1)").bind(userId(OWNER),video.length),
  db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES ('paid-poster',?,'paid-poster-object','Poster.png','poster','image/png',20,'ready',1)").bind(userId(OWNER)),
  db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_asset,poster_asset,created_at,updated_at) VALUES ('paid-title','Protected fixture','movie',2026,'52 sec','Protected test','[]','English','published','paid-video','paid-poster',1,1)")
 ]);
 for(const user of [null,VIEWER,OTHER,SUPPORT]){
  same((await request('/watch/paid-title',{user})).headers.get('Location'),'/membership?notice=required','Watch pages redirect viewers without current live membership.');
  for(const method of ['GET','HEAD']){
   const denied=await request('/assets/paid-video',{user,method,headers:{Range:'bytes=0-31','If-None-Match':'"previously-cached"'}});
   same(denied.status,user?403:401,'Direct GET/HEAD/range/validator requests cannot bypass membership.');
   same(denied.headers.get('X-Stream-Media-Error'),user?'membership':'signed-out','The player can distinguish verified own membership from signed-out access.');
  }
 }
 same((await request('/assets/paid-poster',{user:null})).status,200,'Posters remain available for catalog browsing.');
 for(const user of [OWNER,EDITOR]){same((await request('/watch/paid-title',{user})).status,200,'Catalog staff can preview playback.');same((await request('/assets/paid-video',{user,headers:{Range:'bytes=0-31'}})).status,206,'Catalog staff preview delivery stays authorized.');}
 same((await request('/assets/paid-video?download=1',{user:OWNER})).status,200,'Owner media backup downloads preserve their permissions.');
 same((await request('/assets/paid-video',{user:SUSPENDED})).status,403,'Suspension cannot be bypassed by a staff role.');
 same((await request('/watch/sintel',{user:null})).status,200,'Public sample previews remain free.');
 trackers.get(live.provider_reference).state='TRACKER_ENDED';
 same((await event(payload(live))).status,200,'A matching authenticated live fixture grants a recorded annual period.');
 const confirmedState=await first('SELECT period_start,period_end,amount_minor,user_id FROM billing_orders WHERE id=?',live.id);
 const ownerCheck=await request('/api/admin/billing/orders',{method:'POST',native:true,data:{action:'check',order_id:live.id,return_to:'/admin/billing/orders/'+live.id+'?status=paid'}});
 same(ownerCheck.status,303,'The owner can verify a customer outcome with a native form.');same(ownerCheck.headers.get('Location'),'/admin/billing/orders/'+live.id+'?status=paid&notice=checked','Owner confirmation preserves the validated filter context.');
 same(await first('SELECT period_start,period_end,amount_minor,user_id FROM billing_orders WHERE id=?',live.id),confirmedState,'Owner rechecking an already confirmed charge cannot extend its period or change its price/account.');
 same((await request('/watch/paid-title',{user:VIEWER})).status,200,'A current live member can open the player.');
 const bytes=await request('/assets/paid-video',{user:VIEWER,headers:{Range:'bytes=0-31'}});
 same(bytes.status,206,'A member can seek through an uploaded video.');same(bytes.headers.get('Cache-Control'),'private, no-store','Paid delivery cannot reuse cached authorization.');
 const head=await request('/assets/paid-video',{user:VIEWER,method:'HEAD'});same(head.status,200,'Members can read video headers.');
 same((await request('/assets/paid-video',{user:VIEWER,headers:{'If-None-Match':head.headers.get('ETag')}})).status,304,'Authorized members retain ordinary validators.');
 same((await request('/assets/paid-video?download=1',{user:VIEWER})).status,403,'A membership does not grant owner file-download permissions.');
 same((await request('/api/membership/receipt?id='+live.id,{user:VIEWER})).status,200,'A confirmed customer can download its own completed record.');
 same((await request('/api/membership/receipt?id='+live.id,{user:OTHER})).status,404,'Another viewer cannot download the customer record.');
 const renewal=await newLive();trackers.get(renewal.provider_reference).state='TRACKER_ENDED';same((await event(payload(renewal))).status,200,'A second real customer flow records a renewal.');
 const periods=await query('SELECT period_start,period_end FROM billing_orders WHERE id IN (?,?) ORDER BY period_start',live.id,renewal.id);same(periods[1].period_start,periods[0].period_end,'A confirmed renewal begins after the existing paid calendar-year period.');
 const old=await seedOrder('live-expired',OTHER,{paidAt:Math.floor(Date.now()/1000)-370*86400,state:'TRACKER_ENDED'});
 same((await event(payload(old,'payment.succeeded',{charged_at:{seconds:old.created_at+30,nanos:0}}))).status,200,'A delayed historical capture records its actual past period.');
 same((await request('/assets/paid-video',{user:OTHER})).status,403,'An expired annual period cannot play a protected file.');
 const sandboxOrder=await seedOrder('sandbox-not-live',OTHER,{environment:'sandbox',state:'TRACKER_ENDED'});
 await db.prepare("UPDATE billing_orders SET status='paid',period_start=?,period_end=? WHERE id=?").bind(Math.floor(Date.now()/1000)-60,Math.floor(Date.now()/1000)+86400,sandboxOrder.id).run();
 same((await request('/assets/paid-video',{user:OTHER})).status,403,'Sandbox periods cannot grant live video delivery.');
 trackers.get(live.provider_reference).state='TRACKER_REFUNDED';
 same((await event(payload(live,'payment.refunded',{state:'TRACKER_REFUNDED',refund_amount:12500,balance:0}))).status,200,'An authenticated full refund revokes the live order.');
 same((await request('/assets/paid-video',{user:VIEWER,headers:{'If-None-Match':head.headers.get('ETag'),Range:'bytes=0-31'}})).status,403,'Refund revocation is checked before ranges or cached validators.');
 same((await request('/api/membership',{user:VIEWER})).json().membership.status,'scheduled','Refunding the current year preserves a separately paid future renewal without bridging the gap.');
 const failedOrder=await newLive();trackers.get(failedOrder.provider_reference).state='TRACKER_FAILED';
 same((await event(payload(failedOrder,'payment.failed',{state:'TRACKER_FAILED'}))).status,200,'A failed attempt is recorded against its saved customer order.');same((await first('SELECT status FROM billing_orders WHERE id=?',failedOrder.id)).status,'failed','Failure cannot grant a period.');
 trackers.get(failedOrder.provider_reference).state='TRACKER_ENDED';same((await event(payload(failedOrder))).status,200,'The same saved tracker may later confirm a successful retry.');
 same((await event(payload(failedOrder,'payment.failed',{state:'TRACKER_FAILED'}))).status,200,'A delayed failure notification remains safely acknowledged.');same((await first('SELECT status FROM billing_orders WHERE id=?',failedOrder.id)).status,'paid','A late failure cannot erase an independently confirmed success.');
 trackers.get(failedOrder.provider_reference).state='TRACKER_VOIDED';
 same((await event(payload(failedOrder,'void.succeeded',{state:'TRACKER_VOIDED',void_type:'CAPTURE'}))).status,200,'A provider-confirmed capture void is recorded.');same((await first('SELECT status FROM billing_orders WHERE id=?',failedOrder.id)).status,'reversed','A capture void revokes that paid period.');
 const disputed=await newLive();trackers.get(disputed.provider_reference).state='TRACKER_DISPUTED';const disputedEvent=payload(disputed);
 const review=await event(disputedEvent);same(review.status,200,'A historical success in a currently disputed tracker is accepted for review.');same(review.json().reviewRequired,true,'A dispute remains an explicit review rather than a payment grant.');same((await first('SELECT status FROM billing_orders WHERE id=?',disputed.id)).status,'pending','A disputed unconfirmed order gains no membership.');same((await event(disputedEvent)).json().duplicate,true,'A repeated dispute review deduplicates without a grant.');
 console.log('Checking atomic checkout limits, saved-request retries and price approval changes.');
 const attempts=Array.from({length:20},()=>randomUUID()),starts=await Promise.all(attempts.map(id=>request('/api/membership/checkout',{user:OTHER,method:'POST',data:purchase(id)})));
 same(starts.filter(item=>item.status===200).length,10,'Overlapping distinct checkout starts admit ten new orders per rolling hour.');same(starts.filter(item=>item.status===429).length,10,'Excess concurrent starts receive a limit error rather than creating more orders.');
 const hourlyOrders=await query("SELECT * FROM billing_orders WHERE user_id=? AND environment='live' AND created_at>=?",userId(OTHER),Math.floor(Date.now()/1000)-3600);same(hourlyOrders.length,10,'The quota is enforced inside the database insert.');
 const retryAt=starts.findIndex(item=>item.status===200),beforeRetry=calls.filter(item=>item.path==='/order/payments/v3/').length;
 const retry=await newLive(OTHER,{requestId:attempts[retryAt]});check(hourlyOrders.some(order=>order.id===retry.id),'A saved request remains resumable when the new-order quota is exhausted.');same(calls.filter(item=>item.path==='/order/payments/v3/').length,beforeRetry,'A bound checkout retry does not create a new provider tracker.');
 const interruptedAtQuota=hourlyOrders.find(order=>order.id!==retry.id);
 await db.prepare('UPDATE billing_orders SET provider_reference=NULL WHERE id=?').bind(interruptedAtQuota.id).run();
 const quotaResume={action:'resume',order_id:interruptedAtQuota.id,expected_plan:approvedHash,confirm_purchase:'yes'};
 const overlapping=await Promise.all([request('/api/membership/checkout',{user:OTHER,method:'POST',data:quotaResume}),request('/api/membership/checkout',{user:OTHER,method:'POST',data:quotaResume})]);
 check(overlapping.every(item=>item.status===200),'Concurrent recovery can reuse an existing unbound order even when the new-order quota is exhausted.');
 const quotaRecovered=await first('SELECT * FROM billing_orders WHERE id=?',interruptedAtQuota.id);check(!!quotaRecovered.provider_reference,'Concurrent recovery exposes only the winning stored tracker.');
 same((await first("SELECT COUNT(*) AS n FROM billing_orders WHERE user_id=? AND environment='live' AND created_at>=?",userId(OTHER),Math.floor(Date.now()/1000)-3600)).n,10,'Resuming an order does not consume or evade the new-order quota.');
 same(quotaRecovered.request_id,interruptedAtQuota.request_id,'Concurrent retries preserve the original saved request identity.');
 for(let i=0;i<20;i++)await seedOrder('older-daily-'+i,OTHER,{paidAt:Math.floor(Date.now()/1000)-7200});
 await db.prepare("UPDATE billing_orders SET created_at=created_at-3601 WHERE user_id=? AND environment='live' AND created_at>=?").bind(userId(OTHER),Math.floor(Date.now()/1000)-3600).run();
 same((await request('/api/membership/checkout',{user:OTHER,method:'POST',data:purchase()})).status,429,'Thirty recent orders also enforce the rolling-day quota after the hourly window clears.');
 await newLive(EDITOR);check((await query("SELECT id FROM billing_orders WHERE user_id=? AND environment='live'",userId(EDITOR))).length===1,'A different active account retains its own quota.');
 await savePrice('126.00');const priceState=await state(),priceCalls=calls.length;
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase()})).status,503,'Changing the draft price pauses new checkout until a new protected approval is supplied.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:{...resume,order_id:'old-price-unbound'}})).status,503,'Unbound recovery also pauses when the current draft lacks protected approval.');
 check(!(await request('/membership',{user:VIEWER})).text.includes('name="confirm_purchase"'),'An unapproved new price is not offered for purchase.');same(await state(),priceState,'A missing new price approval preserves existing invoices and grants.');same(calls.length,priceCalls,'An unapproved price cannot contact the provider.');
 same((await first('SELECT amount_minor FROM billing_orders WHERE id=?',live.id)).amount_minor,12500,'Changing the draft does not rewrite an existing paid invoice.');
 check((await request('/membership/checkout?id='+retry.id,{user:OTHER})).text.includes('Open Safepay checkout'),'An already bound old-price invoice remains resumable.');
 await savePrice();
 await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_url,created_at,updated_at) VALUES ('public-url','Unprotected external source','movie',2026,'1 min','Fixture','[]','English','published','https://video.example.test/public.mp4',1,1)").run();
 same((await request('/assets/paid-video',{user:OTHER})).status,503,'Paid mode refuses a catalog containing unprotected external movie URLs.');
 const unsafeCatalog=await state(),unsafeCalls=calls.length;
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase()})).status,503,'An unprotected paid catalog cannot start a new customer checkout.');
 check(!(await request('/membership',{user:VIEWER})).text.includes('name="confirm_purchase"'),'An unprotected paid catalog hides the purchase offer.');same(await state(),unsafeCatalog,'A catalog-delivery refusal preserves existing financial records.');same(calls.length,unsafeCalls,'A catalog-delivery refusal makes no merchant request.');
 check(!(await query('PRAGMA foreign_key_check')).length,'Paid delivery fixtures leave no orphan references.');
 await close();await open({...synthetic,SAFEPAY_ENVIRONMENT:'live',STREAM_VIEWING_MODE:'paid'});
 const blockedState=await state();same((await request('/api/admin/billing/checkout',{method:'POST',data:{action:'start'}})).status,503,'Live checkout cannot open before deliberate release approval.');
 same(await state(),blockedState,'Missing live approval cannot create orders.');same(calls.length,0,'Missing live approval cannot contact a real provider.');
 same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase()})).status,503,'Missing release approval blocks the customer purchase flow as well.');
 await close();await open({...approvedLive,STREAM_ACTIVE_PLAN_HASH:''});await savePrice();
 const hashState=await state();same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase()})).status,503,'Live runtime keys alone cannot approve an annual price.');same(await state(),hashState,'A missing price approval cannot write a new customer order.');same(calls.length,0,'A missing price approval cannot contact the provider.');

 {
 console.log('Checking both USD plan purchases, saved duration, renewals and legacy invoice coexistence.');
 const dualRaw=JSON.stringify({version:2,monthlyAmountMinor:100,annualAmountMinor:1000,currency:'USD',renewal:'manual',status:'draft'}),dualHash=createHash('sha256').update(dualRaw).digest('hex');
 await close();await open({...approvedLive,STREAM_ACTIVE_PLAN_HASH:dualHash});
 const initialDual=(await request('/admin/billing')).text.match(/name="expected_plan"[^>]*value="([^"]+)"/)[1];
 same((await request('/api/admin/billing',{method:'POST',native:true,data:{monthly_price:'1.00',annual_price:'10.00',currency:'USD',expected_plan:initialDual,confirm_draft:'yes'}})).status,303,'Both dollar prices save without client JavaScript.');
 same((await first("SELECT value FROM settings WHERE key='annual_membership_plan'")).value,dualRaw,'The reviewed runtime hash identifies the exact two-price draft.');
 const dualPage=await request('/membership',{user:VIEWER});
 for(const [id,price] of [['monthly','$1.00 USD'],['yearly','$10.00 USD']])check(dualPage.text.includes('data-membership-plan="'+id+'"')&&dualPage.text.includes('name="plan_id" value="'+id+'"')&&dualPage.text.includes(price),'Each actual purchase card has a named plan and exact USD price.');
 check(dualPage.text.includes('Save $2.00 USD compared with 12 monthly purchases')&&dualPage.text.includes('No automatic future charges'),'Price comparison and manual renewal are clear before purchase.');
 const invalidDual=await state(),invalidCalls=calls.length;
 for(const data of [{...purchase(randomUUID(),'weekly',dualHash)},{...purchase(randomUUID(),'monthly',dualHash),period_months:'12'},{...purchase(randomUUID(),'monthly',dualHash),currency:'PKR'},{...purchase(randomUUID(),'monthly',dualHash),amount_minor:'1000'},new URLSearchParams([...Object.entries(purchase(randomUUID(),'monthly',dualHash)),['plan_id','yearly']])])same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data})).status,400,'A browser cannot supply currency, amount, duration or ambiguous plan selection.');
 const missingPlan=purchase(randomUUID(),'monthly',dualHash);delete missingPlan.plan_id;same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:missingPlan})).status,400,'A purchase requires an explicit valid plan.');
 same(await state(),invalidDual,'Invalid dual-plan forms preserve all records.');same(calls.length,invalidCalls,'Invalid plan selection makes no provider request.');
 await delayedCustomerCheckout(purchase(randomUUID(),'monthly',dualHash));
 await delayedCustomerCheckout(purchase(randomUUID(),'yearly',dualHash));
 const sharedRequest=randomUUID(),monthly=await newLive(VIEWER,{native:true,planId:'monthly',token:dualHash,requestId:sharedRequest});
 same([monthly.amount_minor,monthly.currency,monthly.period_months],[100,'USD',1],'The actual adapter snapshots one dollar and one month.');
 same([calls.find(call=>call.orderId===monthly.id).amount,calls.find(call=>call.orderId===monthly.id).currency,calls.find(call=>call.orderId===monthly.id).periodMonths],[100,'USD',1],'The provider receives exact minor units and matching server duration metadata.');
 const switchState=await state(),switchCalls=calls.length;same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase(sharedRequest,'yearly',dualHash)})).status,409,'A saved monthly request cannot be reused as a yearly checkout.');same(await state(),switchState,'A request-plan mismatch cannot rewrite a monthly order.');same(calls.length,switchCalls,'A request-plan mismatch cannot create another provider tracker.');
 const monthlyPage=await request('/membership/checkout?id='+monthly.id,{user:VIEWER});check(monthlyPage.text.includes('$1.00 USD')&&monthlyPage.text.includes('one month')&&!monthlyPage.text.includes('one year</h2>'),'The checkout reviews the purchased monthly duration.');
 const monthlyCapture=payload(monthly),calendarStart=Date.parse('2024-01-31T12:13:14Z')/1000;
 await db.prepare('UPDATE billing_orders SET created_at=?,updated_at=? WHERE id=?').bind(calendarStart,calendarStart,monthly.id).run();monthlyCapture.data.charged_at.seconds=calendarStart;
 trackers.get(monthly.provider_reference).state='TRACKER_ENDED';
 const signatureState=await state();same((await event({...monthlyCapture,token:'evt_'+randomUUID(),data:{...monthlyCapture.data,currency:'PKR'}})).status,409,'A signed PKR notification cannot settle a USD order.');same((await event({...monthlyCapture,token:'evt_'+randomUUID(),data:{...monthlyCapture.data,metadata:{order_id:monthly.id,period_months:12}}})).status,409,'Signed metadata cannot change a purchased month into a year.');same(await state(),signatureState,'Mismatched currency and duration metadata preserve the saved payment.');
 same((await event(monthlyCapture)).status,200,'An exactly matched signed dollar capture confirms.');
 const paidMonth=await first('SELECT * FROM billing_orders WHERE id=?',monthly.id);same(paidMonth.period_end,Date.parse('2024-02-29T12:13:14Z')/1000,'The built Worker grants the purchased calendar month across a leap-year January boundary.');
 const monthReceipt=await request('/api/membership/receipt?id='+monthly.id,{user:VIEWER});same([monthReceipt.json().payment.amount_minor,monthReceipt.json().payment.currency,monthReceipt.json().payment.period_months],[100,'USD',1],'The own receipt keeps the exact USD monthly quote.');
 const monthExport=await request('/api/account/export',{user:VIEWER});same(monthExport.json().paymentRecords.find(order=>order.id===monthly.id).period_months,1,'Own-account downloads include the purchased month.');
 const yearly=await newLive(VIEWER,{planId:'yearly',token:dualHash});same([yearly.amount_minor,yearly.currency,yearly.period_months],[1000,'USD',12],'The yearly purchase snapshots ten dollars for one year.');
 await db.prepare('UPDATE billing_orders SET created_at=?,updated_at=? WHERE id=?').bind(calendarStart,calendarStart,yearly.id).run();const yearlyCapture=payload(yearly);yearlyCapture.data.charged_at.seconds=calendarStart;trackers.get(yearly.provider_reference).state='TRACKER_ENDED';same((await event(yearlyCapture)).status,200,'A yearly renewal can follow a monthly purchase.');const paidYear=await first('SELECT * FROM billing_orders WHERE id=?',yearly.id);same([paidYear.period_start,paidYear.period_end],[paidMonth.period_end,Date.parse('2025-02-28T12:13:14Z')/1000],'The built Worker appends a year after the paid month with leap-day clamping.');
 const fullDuration=await request('/api/admin/backup?scope=full&confirm=yes');same(fullDuration.json().version,3,'The actual full export declares duration-aware records.');same(fullDuration.json().tables.billing_orders.find(order=>order.id===monthly.id).period_months,1,'Financial backups retain monthly duration.');
 const oldInvoice=await seedOrder('legacy-after-dollar-plans',OTHER,{state:'TRACKER_ENDED'});same((await request('/api/membership/checkout',{user:OTHER,method:'POST',data:{action:'check',order_id:oldInvoice.id}})).status,200,'A previously bound annual PKR invoice still confirms beside the new USD plans.');const oldPaid=await first('SELECT * FROM billing_orders WHERE id=?',oldInvoice.id);same([oldPaid.currency,oldPaid.amount_minor,oldPaid.period_months],['PKR',12500,12],'Legacy currency, price and duration remain intact.');
 trackers.get(monthly.provider_reference).state='TRACKER_REFUNDED';same((await event(payload(monthly,'payment.refunded',{state:'TRACKER_REFUNDED',refund_amount:100,balance:0}))).status,200,'A confirmed full dollar-month refund is applied.');same((await event(monthlyCapture)).status,200,'A historical success remains acknowledged after the monthly refund.');same((await first('SELECT status FROM billing_orders WHERE id=?',monthly.id)).status,'refunded','Refunded USD membership cannot be revived by a replay.');
 const priceBefore=await state(),oldQuote=await first('SELECT * FROM billing_orders WHERE id=?',yearly.id);same((await request('/api/admin/billing',{method:'POST',data:{monthly_price:'2.00',annual_price:'20.00',currency:'USD',expected_plan:dualHash,confirm_draft:'yes'}})).status,200,'An owner changes both dollar drafts without changing paid records.');same(await first('SELECT * FROM billing_orders WHERE id=?',yearly.id),oldQuote,'The purchased yearly record retains its original quote and duration.');const changedPriceState=await state(),changedPriceCalls=calls.length;same((await request('/api/membership/checkout',{user:VIEWER,method:'POST',data:purchase(randomUUID(),'monthly',dualHash)})).status,503,'Changing either plan requires a new exact price approval.');same(await state(),changedPriceState,'An outdated two-price approval cannot create a new order.');same(calls.length,changedPriceCalls,'An outdated two-price approval makes no provider call.');check(priceBefore[0].length===changedPriceState[0].length,'Saving drafts does not invent payments.');
 await close();await open(synthetic);
 const sandboxInitial=(await request('/admin/billing')).text.match(/name="expected_plan"[^>]*value="([^"]+)"/)[1];same((await request('/api/admin/billing',{method:'POST',data:{monthly_price:'1.00',annual_price:'10.00',currency:'USD',expected_plan:sandboxInitial,confirm_draft:'yes'}})).status,200,'Both owner sandbox choices use the saved dollar draft.');
 const monthTest=await newTest('monthly'),yearTest=await newTest('yearly');same([monthTest.amount_minor,monthTest.period_months,yearTest.amount_minor,yearTest.period_months],[100,1,1000,12],'Owner tests use each selected duration and quote separately.');
 setupUnavailable=true;const interruptedId=randomUUID(),interruptedResult=await request('/api/admin/billing/checkout',{method:'POST',data:{action:'start',plan_id:'monthly',request_id:interruptedId,expected_plan:dualHash,confirm_sandbox:'yes'}});same(interruptedResult.status,503,'A provider interruption leaves an unpaid, recoverable owner test.');const interruptedTest=await first('SELECT * FROM billing_orders WHERE user_id=? AND request_id=?',userId(OWNER),interruptedId);check(interruptedTest&&!interruptedTest.provider_reference&&interruptedTest.period_months===1,'The interrupted sandbox month keeps its original saved order.');const interruptedPage=await request('/admin/billing/checkout?id='+interruptedTest.id);check(interruptedPage.text.includes('Retry this test checkout')&&!interruptedPage.text.includes('>Check with Safepay</button>'),'An unbound test offers preparation rather than a nonfunctional status check.');
 const testResume={action:'resume',order_id:interruptedTest.id,expected_plan:dualHash,confirm_sandbox:'yes'};same((await request('/api/admin/billing/checkout',{method:'POST',native:true,data:testResume})).status,303,'The owner resumes the same interrupted test without JavaScript.');const recoveredTest=await first('SELECT * FROM billing_orders WHERE id=?',interruptedTest.id);check(!!recoveredTest.provider_reference,'Recovered owner test is bound to a provider tracker.');same([recoveredTest.id,recoveredTest.amount_minor,recoveredTest.currency,recoveredTest.period_months,recoveredTest.status],[interruptedTest.id,100,'USD',1,'pending'],'Owner test recovery preserves identity, quote, duration and unpaid state.');same((await first('SELECT COUNT(*) AS n FROM billing_orders WHERE user_id=? AND request_id=?',userId(OWNER),interruptedId)).n,1,'Owner test recovery creates no second invoice.');
 for(const order of [monthTest,yearTest]){trackers.get(order.provider_reference).state='TRACKER_ENDED';same((await event(payload(order))).status,200,'Each selected sandbox duration can confirm through the signed fixture.');}
 same((await request('/api/membership')).json().membership.status,'none','Monthly and yearly sandbox successes never grant live access.');
 check(!(await query('PRAGMA foreign_key_check')).length,'Both dollar durations and recovery leave no orphan references.');
 }
}finally{try{await close();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated provider-contract, exact-HMAC, owner checkout, return, refund, paid-delivery and preservation checks. No real gateway/device acceptance is implied.');
