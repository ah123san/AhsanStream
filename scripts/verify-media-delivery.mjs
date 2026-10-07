// Validator/storage-race checks plus the actual immutable local Worker.
// No live URL, account, merchant key or existing storage is accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Media-delivery verification accepts no target or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
let checks=0,runtime,db;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const context=vm.createContext({HttpError,Headers,Request,Response,Date,ReadableStream,Number,BigInt,Uint8Array,setTimeout,clearTimeout});
for(const file of ['ranges','media-http','media-preparation','media-delivery']){
 const source=await readFile(path.join(projectRoot,'lib/server',file+'.ts'),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[^\n]*\n/gm,'').replace(/^export\s+/gm,'');
 vm.runInContext(compiled,context,{filename:file+'.ts'});
}
const helpers=vm.runInContext('({byteRange,httpDateSeconds,mediaPrecondition,rangeVersionMatches,deliverMedia,mediaDownloadName})',context);
const local=value=>JSON.parse(JSON.stringify(value));
console.log('Checking media validators, date precedence and bounded numeric intervals.');
const size=16;
for(const [header,result] of [
 [null,null],['',null],['bytes=0-0',{offset:0,length:1}],['bytes=0-15',{offset:0,length:16}],['bytes=4-9',{offset:4,length:6}],['bytes=8-',{offset:8,length:8}],['bytes=-4',{offset:12,length:4}],['bytes=-16',{offset:0,length:16}],['bytes=-17',{offset:0,length:16}],
 ['Bytes=0-1',{offset:0,length:2}],[' bytes=01-002 ',{offset:1,length:2}],['bytes=0-999999999999999999999999',{offset:0,length:16}],['bytes=-999999999999999999999999',{offset:0,length:16}],
 ['bytes=999999999999999999999999-','invalid'],['bytes=16-','invalid'],['bytes=9-8','invalid'],['bytes=-0','invalid'],['bytes=-','invalid'],['bytes=1.5-9','invalid'],['bytes=0--1','invalid'],['bytes=+0-1','invalid'],['bytes=0-1junk','invalid'],['bytes=0 -1','invalid'],['bytes='+ '9'.repeat(256)+'-','invalid'],
 ['items=0-1',null],['bytes=0-1,4-6',null],['bytes=0-1,malformed',null]
])same(local(helpers.byteRange(header,size)),result,'A single-range boundary has the expected safe result.');
for(const invalidSize of [0,-1,0.5,Number.MAX_SAFE_INTEGER+1,Infinity,NaN])same(helpers.byteRange('bytes=0-1',invalidSize),'invalid','Unsafe storage lengths cannot enter interval arithmetic.');
const date='Wed, 01 Jan 2025 12:00:00 GMT',seconds=Date.parse(date)/1000;
for(const variant of [date,'Wednesday, 01-Jan-25 12:00:00 GMT','Wed Jan  1 12:00:00 2025',' '+date+' '])same(helpers.httpDateSeconds(variant),seconds,'All three HTTP-date formats identify the same UTC instant.');
for(const invalid of [null,'0','2025-01-01','Wed, 01 Jan 2025 12:00:00 +0000','Thu, 01 Jan 2025 12:00:00 GMT','Wed, 31 Apr 2025 12:00:00 GMT','Wed, 01 Jan 2025 24:00:00 GMT','Wed, 01 Jan 2025 12:60:00 GMT','Wed, 01 Jan 2025 12:00:61 GMT','x'.repeat(65)])same(helpers.httpDateSeconds(invalid),null,'Non-HTTP or invalid calendar dates are ignored.');
const oldDate=new Date((seconds-1)*1000).toUTCString(),laterDate=new Date((seconds+1)*1000).toUTCString(),tag='"current-file"';
for(const [headers,result] of [
 [{},null],[{'If-None-Match':tag},304],[{'If-None-Match':'W/'+tag},304],[{'If-None-Match':'"other,with,commas", W/'+tag},304],[{'If-None-Match':'*'},304],[{'If-None-Match':'"other"'},null],
 [{'If-None-Match':', , '+tag+',,'},304],[{'If-None-Match':''},null],[{'If-Match':tag},null],[{'If-Match':'*'},null],[{'If-Match':'"other", '+tag},null],[{'If-Match':'"other"'},412],[{'If-Match':'W/'+tag},412],[{'If-Match':''},412],
 [{'If-Modified-Since':date},304],[{'If-Modified-Since':laterDate},304],[{'If-Modified-Since':oldDate},null],[{'If-Unmodified-Since':oldDate},412],[{'If-Unmodified-Since':date},null],
 [{'If-Match':tag,'If-Unmodified-Since':oldDate},null],[{'If-Match':'"other"','If-None-Match':tag},412],[{'If-Unmodified-Since':oldDate,'If-None-Match':tag},412],[{'If-None-Match':'"other"','If-Modified-Since':laterDate},null],
 [{'If-None-Match':tag,'If-Modified-Since':oldDate},304],[{'If-Modified-Since':'not a date'},null],[{'If-Unmodified-Since':'0'},null],
 [{'If-None-Match':'*, '+tag},400],[{'If-None-Match':'"unterminated'},400],[{'If-Match':'W/ '+tag},400],[{'If-None-Match':'"other" '+tag},400],[{'If-None-Match':'"'+ 'x'.repeat(4096)+'"'},400],
 [{'If-None-Match':Array.from({length:65},(_,i)=>'"'+i+'"').join(',')},400]
])same(helpers.mediaPrecondition(new Headers(headers),tag,seconds),result,'Validators use bounded lists and the prescribed precedence.');
same(helpers.mediaPrecondition(new Headers({'If-None-Match':'"other", W/"comma,slash\\tag"'}),'"comma,slash\\tag"',seconds),304,'Opaque commas/backslashes are compared literally.');
same(helpers.mediaPrecondition(new Headers({'If-None-Match':'W/"\u00ff"'}),'"\u00ff"',seconds),304,'Opaque Latin-1 values use weak comparison.');
for(const [value,result] of [[null,true],[tag,true],[' '+tag+' ',true],['W/'+tag,false],['"other"',false],[date,false],['*',false],['"current-file", "other"',false]])same(helpers.rangeVersionMatches(value,tag),result,'Only a matching strong entity tag enables conditional seeking.');
const asset={id:'file-id',owner_id:'fixture-owner',object_key:'private/key',name:'shared name.mp4',kind:'video',content_type:'video/mp4',size:16,status:'ready',parts:'{}',upload_id:null,created_at:1};
const meta={size:16,etag:'current-file',httpEtag:tag,version:'v1',uploaded:new Date(seconds*1000+500)};
let mode='normal',headCalls=0,getCalls=0,pulls=0,cancellations=0,options;
const storage={
 async head(){headCalls++;return mode==='missing-head'?null:{...meta,...(mode==='size-head'?{size:17}:mode==='invalid-etag'?{httpEtag:'unquoted'}:{})};},
 async get(key,input){
  getCalls++;options=input;same(key,asset.object_key,'A storage read uses only the recorded object key.');same(local(input.onlyIf),{etagMatches:meta.etag},'R2 receives a raw ETag condition binding the stream to the metadata.');
  if(mode==='missing-get')return null;if(mode==='conditional-failed')return {...meta,etag:'new'};if(mode==='conditional-undefined')return {...meta,etag:'new',body:undefined};
  const interval=input.range||{offset:0,length:16};let sent=false;
  const body=new ReadableStream({pull(controller){pulls++;if(sent){controller.close();return;}sent=true;controller.enqueue(Uint8Array.from({length:interval.length},(_,i)=>i+interval.offset));},cancel(){cancellations++;}},{highWaterMark:0});
  return {...meta,...(input.range?{range:input.range}:{}),body,
   ...(mode==='size-get'?{size:17}:mode==='etag-get'?{etag:'changed'}:mode==='version-get'?{version:'v2'}:mode==='range-get'?{range:{offset:7,length:4}}:{}),
   arrayBuffer(){throw new Error('Movie delivery must never buffer through arrayBuffer.');},text(){throw new Error('Movie delivery must never buffer through text.');}
  };
 }
};
function deliver(headers={},settings={},candidate=asset){const request=new Request('http://127.0.0.1/assets/file-id',{method:settings.head?'HEAD':'GET',headers});return helpers.deliverMedia(request,candidate,storage,{head:false,visible:true,download:false,paid:false,...settings});}
console.log('Checking deterministic metadata/body races and unbuffered streaming.');
let response=await deliver({Range:'bytes=4-9'});
same(response.status,206,'An authorized stable partial body is streamed.');same(response.headers.get('Content-Range'),'bytes 4-9/16','A stable partial body describes exactly its returned interval.');same(pulls,0,'The helper exposes the stream before consuming any movie bytes.');
same(Buffer.from(await response.arrayBuffer()),Buffer.from([4,5,6,7,8,9]),'Only the requested bytes are emitted.');same(local(options.range),{offset:4,length:6},'The exact interval is sent to storage.');
for(const headers of [{'If-None-Match':'W/'+tag,Range:'bytes=4-9'},{'If-None-Match':tag,Range:'bytes=900-'},{'If-Modified-Since':date,Range:'bytes=4-9'}]){
 const previous=getCalls;response=await deliver(headers);same(response.status,304,'A satisfied validator takes precedence over even an invalid Range.');same(response.headers.get('Content-Range'),null,'A 304 never advertises a streamed interval.');same(getCalls,previous,'A validator response does not fetch a movie body.');same(await response.text(),'','A 304 has no body.');
}
for(const headers of [{Range:'bytes=4-9'},{Range:'bytes=900-'},{Range:'bytes=0-1','If-Range':'"stale"'}]){
 const previous=getCalls;response=await deliver(headers,{head:true});same(response.status,200,'HEAD ignores every Range value.');same(response.headers.get('Content-Range'),null,'HEAD describes the complete representation.');same(response.headers.get('Content-Length'),'16','HEAD keeps the complete file length.');same(getCalls,previous,'HEAD reads only metadata.');same(await response.text(),'','HEAD has no body.');
}
for(const [headers,status] of [[{'If-Match':'"stale"'},412],[{'If-None-Match':'"broken'},400],[{Range:'bytes=16-'},416]]){
 const previous=getCalls;response=await deliver(headers);same(response.status,status,'A failed precondition or impossible interval fails before the body read.');same(getCalls,previous,'A failed client condition makes no body request.');same(response.headers.get('Cache-Control'),'private, no-store','Failures cannot become cached media.');await response.body?.cancel();
}
for(const state of ['conditional-failed','conditional-undefined','size-get','etag-get','version-get','range-get']){
 mode=state;const cancelled=cancellations;response=await deliver({Range:'bytes=4-9'});same(response.status,503,'A moved/inconsistent storage object fails closed.');same(response.headers.get('Content-Range'),null,'Storage race failures expose no stale interval.');same(response.headers.get('ETag'),null,'Storage race failures expose no stale validator.');same(response.headers.get('Retry-After'),'1','A storage race allows a bounded user retry.');same(response.headers.get('Cache-Control'),'private, no-store','A storage race cannot be cached.');check(!(await response.text()).includes(asset.object_key),'A storage failure does not disclose its private object key.');same(cancellations-cancelled,state.startsWith('conditional-')?0:1,'An inconsistent returned body is cancelled before any bytes escape.');
}
for(const [state,status] of [['missing-head',404],['size-head',503],['invalid-etag',503],['missing-get',404]]){
 mode=state;response=await deliver();same(response.status,status,'A missing or invalid file has the correct safe error.');same(response.headers.get('Content-Range'),null,'Missing/mismatched media never describes a streamed range.');same(response.headers.get('Cache-Control'),'private, no-store','Missing/mismatched media cannot be cached.');await response.body?.cancel();
}
mode='normal';
for(const candidate of [{...asset,size:0},{...asset,size:0.5},{...asset,content_type:'text/html'},{...asset,kind:'subtitle',content_type:'video/mp4'}]){
 const previous=headCalls;const refused=await deliver({}, {},candidate);same(refused.status,503,'Malformed catalog file metadata is refused.');same(refused.headers.get('X-Stream-Media-Error'),'storage-mismatch','Malformed file metadata supplies a safe player diagnosis.');same(headCalls,previous,'Malformed catalog file metadata is rejected before storage.');await refused.body?.cancel();
}
for(const [settings,candidate,cache] of [[{},asset,'private, no-store'],[{}, {...asset,kind:'subtitle',content_type:'text/vtt'},'private, no-store'],[{}, {...asset,kind:'poster',content_type:'image/png'},'private, max-age=300'],[{visible:false},{...asset,kind:'poster',content_type:'image/png'},'private, no-store'],[{download:true},{...asset,kind:'poster',content_type:'image/png'},'private, no-store']]){
 response=await deliver({},settings,candidate);same(response.headers.get('Cache-Control'),cache,'Cache policy follows media type and access/download context.');await response.body?.cancel();
}
same(helpers.mediaDownloadName({...asset,name:'a"\r\nUnsafe.mp4'}),'file-id-a___Unsafe.mp4','Attachment names cannot inject a response header.');
same(helpers.mediaDownloadName({...asset,name:'Unicode 🐱 file.mp4'}),'file-id-Unicode __ file.mp4','Attachment naming preserves the existing UTF-16 sanitizer contract.');
check(helpers.mediaDownloadName({...asset,id:'x'.repeat(100),name:'n'.repeat(300)+'.mp4'}).length<=180,'The existing bounded attachment name remains bounded.');

// Run the real preparation helper with a controlled clock, without waiting
// 30 seconds per failure or replacing its production deadline in source.
console.log('Checking interrupted/stalled storage and late-body cleanup.');
let clock=1000,timerId=0;
const preparationTimers=new Map();
class PreparationDate extends Date{static now(){return clock;}}
context.Date=PreparationDate;
context.setTimeout=(fn,delay)=>{const id=++timerId;preparationTimers.set(id,{fn,at:clock+delay,delay});return id;};
context.clearTimeout=id=>preparationTimers.delete(id);
const flushPreparation=()=>new Promise(resolve=>setImmediate(resolve));
const advancePreparation=async milliseconds=>{clock+=milliseconds;for(const [id,item] of [...preparationTimers])if(item.at<=clock&&preparationTimers.delete(id))item.fn();await flushPreparation();};
function preparationRequest(method='GET'){
 const controller=new AbortController(),request=new Request('http://127.0.0.1/assets/file-id',{method,signal:controller.signal}),listeners=new Set();
 const add=request.signal.addEventListener.bind(request.signal),remove=request.signal.removeEventListener.bind(request.signal);
 request.signal.addEventListener=(type,fn,options)=>{if(type==='abort')listeners.add(fn);return add(type,fn,options);};
 request.signal.removeEventListener=(type,fn,options)=>{if(type==='abort')listeners.delete(fn);return remove(type,fn,options);};
 return {controller,request,listeners};
}
function deferredPreparation(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject};}
function preparationBody({stalledCancel=false,rejectedCancel=false}={}){
 const state={pulls:0,cancels:0};
 const body=new ReadableStream({pull(controller){state.pulls++;controller.enqueue(new Uint8Array(16).fill(42));controller.close();},cancel(){state.cancels++;if(stalledCancel)return new Promise(()=>{});if(rejectedCancel)return Promise.reject(new Error('isolated cancellation failure'));}},{highWaterMark:0});
 return {value:{...meta,body},state};
}
function prepareWith(request,storage){return helpers.deliverMedia(request,asset,storage,{head:request.method==='HEAD',visible:true,download:false,paid:false});}
function preparationReleased(fixture){same(preparationTimers.size,0,'Preparation leaves no timeout behind.');same(fixture.listeners.size,0,'Preparation removes its abort listener.');}
for(const method of ['GET','HEAD']){
 const fixture=preparationRequest(method);fixture.controller.abort();let reads=0;
 const refused=await prepareWith(fixture.request,{head:async()=>{reads++;return meta},get:async()=>{reads++;return null}});
 same(refused.status,408,'An already cancelled media request is refused.');same(refused.headers.get('X-Stream-Media-Error'),'request-aborted','Cancellation has a bounded safe diagnosis.');same(reads,0,'Cancellation before preparation starts no storage request.');
 same(refused.headers.get('Cache-Control'),'private, no-store','Cancelled media does not become a cached reply.');
 if(method==='HEAD')same(await refused.text(),'','Cancelled HEAD remains bodyless.');else await refused.body.cancel();
 preparationReleased(fixture);
}
for(const phase of ['head','get'])for(const outcome of ['abort','timeout','expired-before-timer']){
 const fixture=preparationRequest(),pending=deferredPreparation(),lateBody=preparationBody({stalledCancel:true});let headReads=0,bodyReads=0;
 const task=prepareWith(fixture.request,{head:()=>{headReads++;return phase==='head'?pending.promise:Promise.resolve(meta)},get:()=>{bodyReads++;return pending.promise}});
 await flushPreparation();
 same(headReads,1,'Preparation requests metadata once.');same(bodyReads,phase==='get'?1:0,'A stalled metadata read never starts a body read.');
 if(outcome==='abort')fixture.controller.abort();
 else if(outcome==='timeout')await advancePreparation(30_000);
 else{clock+=30_000;pending.resolve(phase==='head'?meta:lateBody.value);}
 const failed=await task;
 same(failed.status,outcome==='abort'?408:503,'Stalled/interrupted storage returns the finite failure.');
 same(failed.headers.get('X-Stream-Media-Error'),outcome==='abort'?'request-aborted':'storage-timeout','Abort and timeout cannot be confused with a missing movie.');
 same(failed.headers.get('Retry-After'),outcome==='abort'?null:'3','Only a storage timeout suggests the short explicit retry.');
 for(const header of ['ETag','Content-Range','Content-Length','Last-Modified'])same(failed.headers.get(header),null,'A failed preparation does not expose representation metadata.');
 same(failed.headers.get('Cache-Control'),'private, no-store','A preparation failure remains private and uncached.');
 check(!(await failed.text()).includes(asset.object_key),'Preparation guidance exposes no private storage key.');
 preparationReleased(fixture);
 if(outcome!=='expired-before-timer')pending.resolve(phase==='head'?meta:lateBody.value);
 await flushPreparation();
 same(bodyReads,phase==='get'?1:0,'Late metadata cannot resume an expired or cancelled request.');
 same(lateBody.state.pulls,0,'No late body bytes are consumed.');same(lateBody.state.cancels,phase==='get'?1:0,'A late body is discarded without waiting for its stalled cancellation.');
 preparationReleased(fixture);
}
// Head and body share one allowance, rather than each receiving 30 seconds.
{
 const fixture=preparationRequest(),headWait=deferredPreparation(),bodyWait=deferredPreparation(),late=preparationBody({rejectedCancel:true});
 const task=prepareWith(fixture.request,{head:()=>headWait.promise,get:()=>bodyWait.promise});
 await advancePreparation(20_000);headWait.resolve(meta);await flushPreparation();
 same([...preparationTimers.values()].map(item=>item.delay),[10_000],'Body preparation uses only the original remaining allowance.');
 let settled=false;task.then(()=>{settled=true;});await advancePreparation(9_000);same(settled,false,'A pending read remains allowed before the shared deadline.');
 await advancePreparation(1_000);const failed=await task;same(failed.status,503,'The shared deadline bounds the entire storage preparation.');preparationReleased(fixture);
 bodyWait.resolve(late.value);await flushPreparation();same(late.state.cancels,1,'A late cancellation rejection is consumed.');same(late.state.pulls,0,'Late failed-body cleanup never reads bytes.');
}
for(const lateReject of [false,true]){
 const fixture=preparationRequest(),pending=deferredPreparation();
 const task=prepareWith(fixture.request,{head:()=>pending.promise,get:async()=>null});fixture.controller.abort();same((await task).status,408,'Abort releases a pending read immediately.');
 if(lateReject)pending.reject(new Error('isolated late storage rejection'));else pending.resolve(null);
 await flushPreparation();preparationReleased(fixture);
}
for(const cancelled of [false,true]){
 const fixture=preparationRequest(),body=preparationBody({stalledCancel:true}),pending=deferredPreparation();
 const task=prepareWith(fixture.request,{head:async()=>meta,get:()=>pending.promise});await flushPreparation();
 if(cancelled)fixture.controller.abort();
 pending.resolve({...body.value,version:'different-version'});
 const failed=await task;same(failed.status,cancelled?408:503,'Mismatch/cancellation returns without waiting for underlying body cleanup.');
 await flushPreparation();same(body.state.cancels,1,'A discarded object receives one cleanup attempt.');same(body.state.pulls,0,'Discarded objects expose no bytes.');preparationReleased(fixture);await failed.body.cancel();
}
{
 const fixture=preparationRequest(),body=preparationBody();
 const success=await prepareWith(fixture.request,{head:async()=>meta,get:async()=>body.value});same(success.status,200,'Normal preparation still returns a streaming body.');
 preparationReleased(fixture);await advancePreparation(60_000);same(Buffer.from(await success.arrayBuffer()),Buffer.alloc(16,42),'The preparation limit never truncates an already returned playback stream.');
}
for(const phase of ['head','get']){
 const fixture=preparationRequest();let expected;
 try{await prepareWith(fixture.request,{head:()=>{if(phase==='head')throw new Error('isolated storage failure');return Promise.resolve(meta)},get:async()=>{throw new Error('isolated storage failure');}});}catch(error){expected=error.message;}
 same(expected,'isolated storage failure','Ordinary storage errors keep the existing route failure boundary.');preparationReleased(fixture);
}
context.Date=Date;context.setTimeout=setTimeout;context.clearTimeout=clearTimeout;

const identity=(id,email)=>({'oai-authenticated-user-id':'delivery-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','delivery-viewer@example.test'),OTHER=identity('other','delivery-other@example.test'),EDITOR=identity('editor','delivery-editor@example.test'),SUPPORT=identity('support','delivery-support@example.test'),SUSPENDED=identity('suspended','delivery-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-media-delivery-'));
async function request(route,{user=VIEWER,method='GET',headers:extra={},body}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:'application/json',...(user||{}),...extra};if(method==='POST')headers.Origin=origin.origin;
 const result=await fetch(new URL(route,origin),{method,headers,body,redirect:'manual',signal:AbortSignal.timeout(15000)});
 return {status:result.status,headers:result.headers,bytes:Buffer.from(await result.arrayBuffer())};
}
async function snapshot(){
 const tables=['members','profiles','titles','episodes','assets','settings','watch_progress','library_items','support_tickets','support_messages','audit_events','billing_orders','billing_events','catalog_backups','catalog_recoveries'];
 const result=await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')));
 return Object.fromEntries(tables.map((table,i)=>[table,result[i].results]));
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-media-delivery'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all()).results.length,'Only fresh fixture storage is migrated.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(item=>item.trim()).filter(Boolean).map(item=>db.prepare(item)));}
 same((await request('/admin',{user:OWNER})).status,200,'The owner initializes through the existing supported local identity.');
 for(const user of [VIEWER,OTHER,EDITOR,SUPPORT,SUSPENDED])same((await request('/profile',{user})).status,200,'Fixture members initialize through existing profile handling.');
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='admin',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 const storage=await runtime.getR2Bucket('BUCKET'),video=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4')),poster=await readFile(path.join(projectRoot,'public/images/sintel.jpg')),subtitle=Buffer.from('WEBVTT\n\n00:00.000 --> 00:02.000\nCaption اردو\n');
 const files=[['video','video',video,'video/mp4'],['private-video','video',video,'video/mp4'],['poster','poster',poster,'image/jpeg'],['subtitle','subtitle',subtitle,'text/vtt'],['damaged','video',video.subarray(0,20),'video/mp4'],['missing','video',null,'video/mp4']];
 for(const [id,kind,content,type] of files){
  const key='delivery/'+id;if(content)await storage.put(key,content);
  await db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES (?,?,?,?,?,?,?,'ready',1)").bind(id,OWNER['oai-authenticated-user-id'],key,'same name.'+(kind==='video'?'mp4':kind==='poster'?'jpg':'vtt'),kind,type,id==='damaged'||id==='missing'?video.length:content.length).run();
 }
 await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_asset,poster_asset,subtitle_asset,created_at,updated_at) VALUES ('delivery-title','Delivery fixture','movie',2026,'52 sec','Fixture',?,'English','published','video','poster','subtitle',1,1)").bind('["Drama"]').run();
 const before=await snapshot();
 console.log('Checking actual Worker conditional/range responses, caption bytes and authorization precedence.');
 for(const [id,content] of [['video',video],['poster',poster],['subtitle',subtitle]]){
  const base='/assets/'+id,head=await request(base,{method:'HEAD'}),etag=head.headers.get('ETag'),lastModified=head.headers.get('Last-Modified');
  same(head.status,200,'HEAD on a stored media file is available.');same(head.bytes.length,0,'Stored media HEAD has no body.');same(head.headers.get('Content-Length'),String(content.length),'HEAD supplies the entire recorded length.');check(etag&&lastModified,'Stored media supplies ETag and Last-Modified validators.');
  for(const user of [VIEWER,null]){
   for(const method of ['GET','HEAD']){
    for(const headers of [{'If-None-Match':'W/'+etag},{'If-None-Match':'"other", W/'+etag,Range:'bytes=0-7'},{'If-None-Match':'*',Range:'bytes='+content.length+'-'},{'If-Modified-Since':lastModified}]){
     const result=await request(base,{user,method,headers});same(result.status,304,'Authorized cache validators precede Range.');same(result.bytes.length,0,'Not-modified media replies contain no bytes.');same(result.headers.get('Content-Range'),null,'A validator reply has no range.');same(result.headers.get('Cache-Control'),id==='poster'?'private, max-age=300':'private, no-store','Conditional cache policy remains access-aware.');
    }
    const stale=await request(base,{user,method,headers:{'If-Match':'"stale-file"',Range:'bytes=0-7'}});same(stale.status,412,'A stale resumed download cannot select another file version.');same(stale.headers.get('Cache-Control'),'private, no-store','Stale file-version failures cannot be cached.');same(stale.headers.get('Content-Range'),null,'A failed precondition has no range.');
    if(method==='HEAD')same(stale.bytes.length,0,'Failed HEAD preconditions are also bodyless.');
   }
  }
  for(const [range,expected] of [['bytes=0-7',content.subarray(0,8)],['bytes=-8',content.subarray(-8)],['bytes=8-',content.subarray(8)],['bytes=0-999999999999999999999999',content]]){
   const result=await request(base,{headers:{Range:range}});same(result.status,206,'Native seek/resume intervals remain available.');same(result.bytes,expected,'The delivered interval is byte-exact.');check(result.headers.get('Content-Length')===null||result.headers.get('Content-Length')===String(expected.length),'A streaming response never supplies a misleading wire length.');
  }
  for(const value of ['"old-version"','W/'+etag,lastModified]){
   const result=await request(base,{headers:{Range:'bytes=0-7','If-Range':value}});same(result.status,200,'Unusable If-Range validators safely deliver the complete representation.');same(result.bytes,content,'A full fallback never mixes partial versions.');same(result.headers.get('Content-Range'),null,'A full fallback has no partial range.');
  }
  const matched=await request(base,{headers:{Range:'bytes=0-7','If-Range':etag}});same(matched.status,206,'A strong matching If-Range permits seeking.');same(matched.bytes,content.subarray(0,8),'Strong conditional seeking remains byte-exact.');
  const checkedHead=await request(base,{method:'HEAD',headers:{Range:'bytes='+content.length+'-'}});same(checkedHead.status,200,'HEAD ignores an unsatisfiable Range.');same(checkedHead.headers.get('Content-Length'),String(content.length),'HEAD still describes complete bytes.');same(checkedHead.headers.get('Content-Range'),null,'HEAD never advertises a partial body.');
  const impossible=await request(base,{headers:{Range:'bytes='+content.length+'-'}});same(impossible.status,416,'Unsatisfiable GET ranges are explicit.');same(impossible.headers.get('Content-Range'),'bytes */'+content.length,'A 416 identifies only the complete length.');same(impossible.headers.get('Cache-Control'),'private, no-store','Invalid ranges cannot be cached.');
  for(const range of ['items=0-7','bytes=0-7,9-15']){
   const result=await request(base,{headers:{Range:range}});same(result.status,200,'Unsupported units/multipart intervals fall back without claiming multipart support.');same(result.bytes,content,'An unsupported range returns complete bytes.');
  }
  const cachedFile=await request(base,{headers:{'If-None-Match':'"different"','If-Modified-Since':lastModified}});same(cachedFile.status,200,'An ETag condition suppresses the older date condition.');same(cachedFile.bytes,content,'A changed ETag request receives current bytes.');
  const dateBefore=new Date(Date.parse(lastModified)-1000).toUTCString();same((await request(base,{headers:{'If-Unmodified-Since':dateBefore}})).status,412,'Changed modification dates reject stale downloads.');
  const strong=await request(base,{headers:{'If-Match':etag,'If-Unmodified-Since':dateBefore,Range:'bytes=0-7'}});same(strong.status,206,'A strong entity tag supersedes an outdated date precondition.');same(strong.bytes,content.subarray(0,8),'Superseding strong validators preserve exact seek bytes.');
  const ownerDownload=await request(base+'?download=1',{user:OWNER,headers:{'If-Match':etag,Range:'bytes=0-7'}});same(ownerDownload.status,206,'Owner resumed backups use the same delivery checks.');same(ownerDownload.bytes,content.subarray(0,8),'Owner backup intervals preserve original bytes.');check(ownerDownload.headers.get('Content-Disposition')?.startsWith('attachment; filename="'+id+'-same name.'),'Distinct Owner attachment naming is preserved.');
  for(const encoding of ['gzip','br','identity']){
   const encoded=await request(base,{headers:{Range:'bytes=0-7','Accept-Encoding':encoding}});same(encoded.status,206,'Accepted encodings do not disable valid seeking.');same(encoded.bytes,content.subarray(0,8),'Transport encodings preserve original interval bytes.');
  }
 }
 for(const user of [VIEWER,OTHER,SUPPORT,SUSPENDED,null])for(const method of ['GET','HEAD']){
  const denied=await request('/assets/private-video',{user,method,headers:{'If-None-Match':'*','If-Match':'"broken',Range:'bytes=0-7'}});same(denied.status,404,'Private access denial precedes attacker-supplied cache validators.');same(denied.headers.get('ETag'),null,'Denied draft requests reveal no file validator.');same(denied.headers.get('Content-Range'),null,'Denied draft requests reveal no interval.');same(denied.headers.get('X-Stream-Media-Error'),'unavailable','Private/missing files share a generic player diagnosis.');
 }
 for(const method of ['GET','HEAD']){
  const suspended=await request('/assets/video',{user:SUSPENDED,method,headers:{'If-None-Match':'*',Range:'bytes=0-7'}});same(suspended.status,403,'Suspension takes precedence over conditional delivery.');same(suspended.headers.get('ETag'),null,'Suspension reveals no validator.');same(suspended.headers.get('X-Stream-Media-Error'),'restricted','A suspended viewer receives an own-access diagnosis.');
  const damaged=await request('/assets/damaged',{user:OWNER,method,headers:{'If-None-Match':'*',Range:'bytes=0-7'}});same(damaged.status,503,'A mismatched stored file cannot masquerade as ready.');same(damaged.headers.get('ETag'),null,'A damaged file cannot validate an old cached copy.');same(damaged.headers.get('Content-Range'),null,'A damaged file cannot serve a seek interval.');same(damaged.headers.get('X-Stream-Media-Error'),'storage-mismatch','A permitted file mismatch is distinguished from a network outage.');
  same((await request('/assets/missing',{user:OWNER,method,headers:{'If-None-Match':'*'}})).status,404,'A missing stored file is not reported as not-modified.');
 }
 same(await snapshot(),before,'Every media request preserves all fifteen fixture datasets, including members and previews.');
 // Change only local fixtures to exercise pause/revocation. No live Site is used.
 const pause=await request('/api/admin/operations',{user:OWNER,method:'POST',body:new URLSearchParams({site_notice:'Local delivery fixture',playback_paused:'yes',confirm_pause:'yes'})});
 same(pause.status,200,'The real Owner operation confirms a viewing pause in local fixtures.');
 for(const user of [VIEWER,null])for(const id of ['video','subtitle'])for(const method of ['GET','HEAD']){
  const paused=await request('/assets/'+id,{user,method,headers:{'If-None-Match':'*',Range:'bytes=0-7'}});same(paused.status,503,'Paused viewing blocks every new video/caption request before validators.');same(paused.headers.get('ETag'),null,'Paused viewing leaks no file validator.');same(paused.headers.get('Retry-After'),'300','Pause preserves its existing operator retry interval.');same(paused.headers.get('X-Stream-Media-Error'),'paused','The player can distinguish a deliberate viewing pause.');
 }
 const staffPreview=await request('/assets/private-video',{user:EDITOR,headers:{Range:'bytes=0-7'}});same(staffPreview.status,206,'Staff can continue investigation during a viewer pause.');same(staffPreview.bytes,video.subarray(0,8),'Paused staff previews remain byte-exact.');
 same((await request('/assets/poster',{user:null,method:'HEAD'})).status,200,'Catalog posters remain visible during a playback pause.');
 await db.prepare("UPDATE members SET role='member' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']).run();
 same((await request('/assets/private-video',{user:EDITOR,headers:{'If-None-Match':'*'}})).status,404,'A revoked editor loses preview access before a validator can return 304.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture references remain consistent.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' local media-validator, byte-range, storage-race, unbuffered delivery and fifteen-dataset preservation checks. Real devices/hosted capacity remain separate.');
