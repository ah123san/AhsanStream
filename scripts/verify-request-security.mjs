// Request bounds/authorization on actual readers and a fresh built local Worker.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import { mkdtemp,readFile,readdir,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Request-security verification accepts no target or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
let checks=0,runtime,db;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const source=await readFile(path.join(projectRoot,'lib/server/request-body.ts'),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
const context=vm.createContext({HttpError,Uint8Array,ArrayBuffer,Request,Response,FormData,TextDecoder,Number,setTimeout,clearTimeout});
vm.runInContext(compiled,context);
const uploadSource=await readFile(path.join(projectRoot,'lib/server/upload.ts'),'utf8');
const uploadCompiled=ts.transpileModule(uploadSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
vm.runInContext(uploadCompiled,context);
const readerNames='({readForm,readJson,readLimited,boundedBytes,FORM_BODY_LIMIT,JSON_BODY_LIMIT,BODY_READ_TIMEOUT_MS,FILE_BODY_READ_TIMEOUT_MS})';
const readers=vm.runInContext(readerNames,context);
function streamRequest(bytes,{type='application/json',declared,chunk=4096}={}){
 let position=0,cancelled=false,pulls=0;
 const body=new ReadableStream({pull(controller){pulls++;if(position>=bytes.length){controller.close();return;}controller.enqueue(bytes.slice(position,position+=chunk));},cancel(){cancelled=true;}});
 const headers={'Content-Type':type};if(declared!==undefined)headers['Content-Length']=String(declared);
 const request=new Request('http://127.0.0.1/test',{method:'POST',headers,body,duplex:'half'});
 return {request,get cancelled(){return cancelled},get pulls(){return pulls}};
}
const bytes=text=>new TextEncoder().encode(text);
async function rejection(promise,status,label){
 await assert.rejects(promise,error=>error.status===status&&typeof error.message==='string'&&error.message.length>0,label);checks++;
}
console.log('Checking byte-stream bounds, structured errors and legitimate form types.');
for(const value of ['',null,[],1,'text']){
 const content=value===''?'':JSON.stringify(value);await rejection(readers.readJson(new Request('http://127.0.0.1/test',{method:'POST',headers:{'Content-Type':'application/json'},body:content})),400,'Invalid JSON/top-level values receive a client error.');
}
for(const content of ['{','{"x":}','{"x":"unterminated}'])await rejection(readers.readJson(streamRequest(bytes(content)).request),400,'Malformed JSON does not look like a database outage.');
await rejection(readers.readJson(streamRequest(Uint8Array.from([123,34,120,34,58,34,255,34,125])).request),400,'Invalid UTF-8 JSON is rejected.');
const valid=await readers.readJson(streamRequest(bytes('{"titleId":"fixture","position":12,"duration":52}'),{chunk:1}).request);same(JSON.parse(JSON.stringify(valid)),{titleId:'fixture',position:12,duration:52},'Chunked valid JSON parses unchanged.');
const exact=bytes('{"padding":"'+ 'x'.repeat(readers.JSON_BODY_LIMIT-14)+'"}');
same(exact.length,readers.JSON_BODY_LIMIT,'The exact JSON byte-boundary fixture is well formed.');
same((await readers.readJson(streamRequest(exact).request)).padding.length,readers.JSON_BODY_LIMIT-14,'A JSON object at the byte limit is accepted.');
for(const declared of [undefined,1]){
 const oversized=streamRequest(bytes('{"padding":"'+ 'x'.repeat(readers.JSON_BODY_LIMIT+4096)+'"}'),{declared,chunk:1024});
 await rejection(readers.readJson(oversized.request),413,'Unknown or under-declared sizes are still bounded while reading.');
 check(oversized.cancelled,'The oversized stream is cancelled after crossing the limit.');
}
const declaredLarge=streamRequest(bytes('{}'),{declared:readers.JSON_BODY_LIMIT+1});await rejection(readers.readJson(declaredLarge.request),413,'A too-large declared size rejects before parsing.');
for(const declared of ['-1','1.5','abc','1,2','9007199254740992'])await rejection(readers.readJson(streamRequest(bytes('{}'),{declared}).request),400,'Invalid declared sizes receive a client error.');
for(const type of ['text/plain','application/x-www-form-urlencoded','application/json-extra',''])await rejection(readers.readJson(streamRequest(bytes('{}'),{type}).request),415,'Unsupported JSON media types receive a client error.');
const urlForm=new URLSearchParams();urlForm.set('message','اردو text + & <script>');urlForm.append('favoriteGenres','Drama');urlForm.append('favoriteGenres','Comedy');
const parsed=await readers.readForm(streamRequest(bytes(urlForm.toString()),{type:'application/x-www-form-urlencoded; charset=UTF-8',chunk:2}).request);
same(parsed.get('message'),'اردو text + & <script>','Unicode/special-character form values are preserved.');
same(parsed.getAll('favoriteGenres'),['Drama','Comedy'],'Intentional repeated genre choices are preserved.');
const exactForm=streamRequest(bytes('pad='+ 'x'.repeat(readers.FORM_BODY_LIMIT-4)),{type:'application/x-www-form-urlencoded'});same((await readers.readForm(exactForm.request)).get('pad').length,readers.FORM_BODY_LIMIT-4,'An exact-limit URL form is accepted.');
const hugeForm=streamRequest(bytes('pad='+ 'x'.repeat(readers.FORM_BODY_LIMIT+8192)),{type:'application/x-www-form-urlencoded',declared:1});await rejection(readers.readForm(hugeForm.request),413,'A form cannot evade the byte limit with a smaller declared size.');check(hugeForm.cancelled,'The too-large form stream is cancelled.');
const many=new URLSearchParams(Array.from({length:129},(_,i)=>['field'+i,'x']));await rejection(readers.readForm(new Request('http://127.0.0.1/test',{method:'POST',body:many})),413,'Too many small fields are also bounded.');
for(const type of ['application/json','text/plain','multipart/form-data-extra'])await rejection(readers.readForm(streamRequest(bytes('{}'),{type}).request),415,'Unsupported form media types receive a client error.');
await rejection(readers.readForm(streamRequest(bytes('--broken\r\n'),{type:'multipart/form-data; boundary=expected'}).request),400,'Malformed multipart forms receive a client error.');
const multipart=new FormData();multipart.set('display_name','Ordinary multipart name');
same((await readers.readForm(new Request('http://127.0.0.1/test',{method:'POST',body:multipart}))).get('display_name'),'Ordinary multipart name','Enhanced browser text forms are accepted.');
const fileForm=new FormData();fileForm.set('backup',new File(['{"format":"fixture"}'],'fixture.json',{type:'application/json'}));
await rejection(readers.readForm(new Request('http://127.0.0.1/test',{method:'POST',body:fileForm})),400,'Ordinary text forms reject uploaded files.');
same((await readers.readForm(new Request('http://127.0.0.1/test',{method:'POST',body:fileForm}),{max:6*1024*1024,allowFiles:true})).get('backup').name,'fixture.json','Only the explicit backup reader accepts a file.');
const failedStream=new ReadableStream({pull(controller){controller.error(new Error('private transport details'));}});
await rejection(readers.readJson(new Request('http://127.0.0.1/test',{method:'POST',headers:{'Content-Type':'application/json'},body:failedStream,duplex:'half'})),400,'Interrupted streams return a safe client message.');
console.log('Checking shared media-part reads, stalled cancellation and finite read deadlines.');
for(const declared of ['-1','1.5','abc','1,2','9007199254740992'])await rejection(readers.readLimited(streamRequest(bytes('part'),{declared}).request,4),400,'Media parts reject invalid declared lengths too.');
for(const size of [1,31,8192,8*1024*1024]){
 const content=new Uint8Array(size).fill(0x61),read=await readers.readLimited(streamRequest(content,{chunk:16384}).request,size);
 same(Buffer.from(read),Buffer.from(content),'Exact media bytes survive arbitrary transport boundaries.');
}
await rejection(readers.readLimited(new Request('http://127.0.0.1/test',{method:'PUT'}),8),400,'Missing media bodies retain a safe client error.');
for(const declared of [undefined,1]){
 const large=streamRequest(new Uint8Array(128),{declared,chunk:7});
 await rejection(readers.readLimited(large.request,64),413,'Media parts enforce consumed bytes despite unknown/smaller declared size.');
 check(large.cancelled&&!large.request.body.locked,'Oversized media releases its reader and cancels input.');
}
const brokenPart=new ReadableStream({pull(controller){controller.error(new Error('PRIVATE-PART-TRANSPORT'));}});
const brokenResult=await readers.readLimited(new Request('http://127.0.0.1/test',{method:'PUT',body:brokenPart,duplex:'half'}),8).catch(error=>error);
same(brokenResult.status,400,'Broken part transport is not misreported as a database outage.');
check(!brokenResult.message.includes('PRIVATE'),'Transport details stay out of the client message.');
async function promptRejection(promise,status,label){
 let timer;
 try{
  const result=await Promise.race([promise.then(()=>({status:'accepted'}),error=>error),new Promise(resolve=>{timer=setTimeout(()=>resolve({status:'stalled'}),1000);})]);
  same(result.status,status,label);check(typeof result.message==='string'&&!result.message.includes('PRIVATE'),'The refusal has safe retry guidance.');
 }finally{clearTimeout(timer);}
}
for(const read of [request=>readers.boundedBytes(request,4),request=>readers.readLimited(request,4)]){
 let cancelled=false;
 const input=new ReadableStream({start(controller){controller.enqueue(bytes('large'));},cancel(){cancelled=true;return new Promise(()=>{});}});
 const request=new Request('http://127.0.0.1/test',{method:'PUT',body:input,duplex:'half'});
 await promptRejection(read(request),413,'Stalled underlying cancellation cannot hold an oversized-body response.');
 check(cancelled&&!request.body.locked,'A cancelled oversized body has no held reader.');
}
function clockReaders(){
 const timers=new Map();let created=0;
 const local=vm.createContext({HttpError,Uint8Array,ArrayBuffer,Request,Response,FormData,TextDecoder,Number,
  setTimeout(callback,ms){const id=++created;timers.set(id,{callback,ms});return id;},clearTimeout(id){timers.delete(id);}});
 vm.runInContext(compiled+'\n'+uploadCompiled,local);
 return {readers:vm.runInContext(readerNames,local),timers,get created(){return created;}};
}
function heldRequest({type='application/json',signal,prefix='{'}={}){
 let streamController,cancelled=0;
 const body=new ReadableStream({start(controller){streamController=controller;controller.enqueue(bytes(prefix));},cancel(){cancelled++;return new Promise(()=>{});}});
 return {request:new Request('http://127.0.0.1/test',{method:'PUT',headers:{'Content-Type':type},body,duplex:'half',signal}),get cancelled(){return cancelled;},finish(text){streamController.enqueue(bytes(text));streamController.close();}};
}
for(const [name,call,type,ms] of [
 ['bounded bytes',(r,q)=>r.boundedBytes(q,16),'application/json',60000],
 ['JSON',(r,q)=>r.readJson(q),'application/json',60000],
 ['text form',(r,q)=>r.readForm(q),'application/x-www-form-urlencoded',60000],
 ['backup form',(r,q)=>r.readForm(q,{max:6*1024*1024,allowFiles:true}),'application/x-www-form-urlencoded',300000],
 ['media part',(r,q)=>r.readLimited(q,16),'application/octet-stream',300000]
]){
 const clock=clockReaders(),input=heldRequest({type}),pending=call(clock.readers,input.request);
 same(clock.timers.size,1,'An incomplete '+name+' has a single whole-read deadline.');
 const deadline=[...clock.timers.values()][0];same(deadline.ms,ms,'Small writes and large files have their intended separate allowance.');
 deadline.callback();await promptRejection(pending,408,'A stalled '+name+' returns a retryable timeout without waiting five real minutes.');
 same(clock.timers.size,0,'The timed-out read clears its deadline.');check(input.cancelled===1&&!input.request.body.locked,'Timeout cancels input once and releases its reader.');
}
for(const alreadyAborted of [false,true]){
 const clock=clockReaders(),controller=new AbortController();if(alreadyAborted)controller.abort(new Error('PRIVATE ABORT REASON'));
 const input=heldRequest({signal:controller.signal}),pending=clock.readers.readLimited(input.request,16);
 if(!alreadyAborted)controller.abort(new Error('PRIVATE ABORT REASON'));
 await promptRejection(pending,400,'Before/during-read client abort prevents part acceptance.');
 same(clock.timers.size,0,'Aborted reads do not retain deadlines.');check(input.cancelled===1&&!input.request.body.locked,'Aborted reads release input without awaiting its cancellation.');
}
{
 const clock=clockReaders(),controller=new AbortController(),first=heldRequest({signal:controller.signal,prefix:'a'}),second=heldRequest({prefix:'b'});
 const rejected=clock.readers.readLimited(first.request,2),accepted=clock.readers.readLimited(second.request,2);
 same(clock.timers.size,2,'Independent in-flight bodies own independent deadlines.');controller.abort();
 await promptRejection(rejected,400,'Cancelling one body refuses that body.');same(clock.timers.size,1,'Another simultaneous read remains active.');
 second.finish('c');same(Buffer.from(await accepted),Buffer.from('bc'),'Another read can still complete with exact bytes.');same(clock.timers.size,0,'Successful completion clears the remaining deadline.');
}
{
 const clock=clockReaders(),request=streamRequest(bytes('x'.repeat(512)),{chunk:1}).request;
 same((await clock.readers.readLimited(request,512)).length,512,'Many tiny chunks remain bounded and complete.');
 same(clock.created,1,'Tiny chunks do not accumulate per-chunk timers.');same(clock.timers.size,0,'Successful tiny-chunk read clears its timer.');check(!request.body.locked,'Successful reads release their reader.');
}
const identity=(id,email)=>({'oai-authenticated-user-id':'security-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','security-viewer@example.test'),OTHER=identity('other','security-other@example.test'),EDITOR=identity('editor','security-editor@example.test'),SUPPORT=identity('support','security-support@example.test'),SUSPENDED=identity('suspended','security-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-request-security-'));
async function request(route,{method='GET',user=OWNER,body,contentType,origin:sourceOrigin,native=false,headers:extraHeaders={}}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 // Rejected request bodies can close the loopback HTTP/1 socket. Own one
 // connection per exchange instead of racing a stale pooled connection.
 const headers={Accept:native?'text/html':'application/json',Connection:'close',...(user||{}),...extraHeaders};
 if(method!=='GET'){if(sourceOrigin!==null)headers.Origin=sourceOrigin||origin.origin;if(contentType)headers['Content-Type']=contentType;}
 const options={method,headers,body,redirect:'manual',signal:AbortSignal.timeout(15000)};if(body instanceof ReadableStream)options.duplex='half';
 let response;try{response=await fetch(new URL(route,origin),options);}catch(error){throw new Error('Local fixture transport failed: '+method+' '+route,{cause:error});}
 const text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function declaredBodyRejection(route='/api/admin/recovery',length=6*1024*1024+1,method='POST'){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');
 // Read the early response before sending a rejected multi-megabyte body.
 // Undici can otherwise report ECONNRESET while still writing that body to
 // Miniflare's closing loopback connection. This is one request, never a retry.
 return new Promise((resolve,reject)=>{
  const client=http.request(new URL(route,origin),{method,headers:{...OWNER,Accept:'application/json',Origin:origin.origin,'Content-Type':'application/x-www-form-urlencoded','Content-Length':String(length),Connection:'close'}},incoming=>{
   const chunks=[];let length=0;
   incoming.on('data',chunk=>{length+=chunk.length;if(length>65536)client.destroy(new Error('Oversized local refusal response.'));else chunks.push(chunk);});
   incoming.on('error',reject);
   incoming.on('end',()=>{
    const headers=new Headers(Object.entries(incoming.headers).filter(([,value])=>value!==undefined).map(([name,value])=>[name,Array.isArray(value)?value.join(','):value]));
    resolve({status:incoming.statusCode,headers,text:Buffer.concat(chunks).toString('utf8')});client.destroy();
   });
  });
  client.setTimeout(15000,()=>client.destroy(new Error('Local early-refusal request timed out.')));client.on('error',reject);client.flushHeaders();
 });
}
async function snapshot(){
 const tables=['titles','episodes','assets','profiles','settings','library_items','watch_progress','support_tickets','support_messages','audit_events','catalog_recoveries','catalog_backups','billing_orders','billing_events'];
 const result=await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')));
 return Object.fromEntries(tables.map((table,i)=>[table,result[i].results]));
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-request-security'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh security fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'The fresh local owner initializes through existing sign-in handling.');
 for(const user of [VIEWER,OTHER,EDITOR,SUPPORT,SUSPENDED])same((await request('/profile',{user})).status,200,'Fixture accounts initialize through existing profile handling.');
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='admin',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 console.log('Checking actual JSON/form endpoints and preservation after rejected bodies.');
 const baseline=await snapshot();
 for(const route of ['/api/progress','/api/admin/upload']){
  for(const payload of ['{','null','[]','"scalar"']){const result=await request(route,{method:'POST',body:payload,contentType:'application/json',user:route.includes('/admin/')?OWNER:VIEWER});same(result.status,400,'Malformed/top-level JSON receives a client error at '+route);check(!result.text.includes('temporarily unavailable'),'A malformed request is not reported as a storage outage.');}
  const large=await request(route,{method:'POST',body:JSON.stringify({padding:'x'.repeat(17000)}),contentType:'application/json',user:route.includes('/admin/')?OWNER:VIEWER});same(large.status,413,'The actual endpoint rejects oversized metadata JSON.');
  same((await request(route,{method:'POST',body:'{}',contentType:'text/plain',user:route.includes('/admin/')?OWNER:VIEWER})).status,415,'The actual endpoint rejects unsupported JSON types.');
 }
 const formRoutes=['/api/account/profile','/api/account/preferences','/api/account/manage','/api/library','/api/support','/api/admin/catalog','/api/admin/episodes','/api/admin/assets','/api/admin/settings','/api/admin/operations','/api/admin/members','/api/admin/backups','/api/admin/support','/api/admin/billing','/api/admin/billing/checkout','/api/admin/billing/orders','/api/membership/checkout'];
 for(const route of formRoutes){
  const user=route.startsWith('/api/admin/')?OWNER:VIEWER;
  const large=await request(route,{method:'POST',user,body:new URLSearchParams({padding:'x'.repeat(132000)})});same(large.status,413,'The actual form endpoint applies byte limits at '+route);
  same((await request(route,{method:'POST',user,body:'{}',contentType:'application/json'})).status,415,'The actual form endpoint rejects unsupported media types.');
  check(/\bno-store\b/.test(large.headers.get('Cache-Control')||''),'Rejected request responses cannot be cached.');
 }
 const uploadFile=new FormData();uploadFile.set('display_name',new File(['unexpected file contents'],'file.txt'));
 same((await request('/api/account/profile',{method:'POST',user:VIEWER,body:uploadFile})).status,400,'A profile request cannot upload a file instead of a text value.');
 const malformed=await request('/api/account/profile',{method:'POST',user:VIEWER,body:'--invalid\r\n',contentType:'multipart/form-data; boundary=expected',native:true});same(malformed.status,400,'Native malformed forms render a client error.');check(malformed.text.includes('Keep a copy')&&!malformed.text.includes('Error:'),'Native error pages have safe recovery guidance.');
 const chunked=streamRequest(bytes('padding='+ 'x'.repeat(132000)),{type:'application/x-www-form-urlencoded'});
 same((await request('/api/account/profile',{method:'POST',user:VIEWER,body:chunked.request.body,contentType:'application/x-www-form-urlencoded'})).status,413,'Chunked HTTP forms without Content-Length remain bounded.');
 const early=await declaredBodyRejection();same(early.status,413,'Backup transport rejects an oversized declared length before reading its body.');check(/no-store/.test(early.headers.get('Cache-Control')||''),'An early backup refusal cannot be cached.');
 const backupChunked=streamRequest(bytes('padding='+ 'x'.repeat(6*1024*1024)),{type:'application/x-www-form-urlencoded',chunk:16384});
 same((await request('/api/admin/recovery',{method:'POST',body:backupChunked.request.body,contentType:'application/x-www-form-urlencoded'})).status,413,'Unknown-length backup transport remains bounded while consuming actual bytes.');
 const backup=new FormData();backup.set('action','preview');backup.set('backup',new File([JSON.stringify({format:'ahsan-stream-backup',version:1,tables:{titles:[],episodes:[],assets:[]}})],'catalog.json',{type:'application/json'}));
 const preview=await request('/api/admin/recovery',{method:'POST',body:backup});same(preview.status,200,'A legitimate small backup file still previews.');check(preview.json().redirect.startsWith('/admin/recovery/'),'The backup preview retains the existing workflow.');
 await db.prepare('DELETE FROM catalog_recoveries WHERE owner_id=?').bind(OWNER['oai-authenticated-user-id']).run();
 same(await snapshot(),baseline,'Rejected body requests and the discarded test preview preserve catalog, files, settings and private data.');
 console.log('Checking server-side role enforcement before request parsing.');
 const gated=['/api/admin/catalog','/api/admin/episodes','/api/admin/assets','/api/admin/upload','/api/admin/support','/api/admin/settings','/api/admin/operations','/api/admin/members','/api/admin/backups','/api/admin/recovery','/api/admin/billing','/api/admin/billing/checkout','/api/admin/billing/orders'];
 for(const route of gated){
  for(const user of [VIEWER,SUSPENDED,null]){
   const result=await request(route,{method:'POST',user,body:'malformed',contentType:'text/plain'});same(result.status,user?403:401,'Unauthorized metadata/body is rejected before parsing at '+route);check(!result.text.includes('private transport'),'Denials disclose no parser internals.');
  }
 }
 for(const route of ['/api/admin/settings','/api/admin/operations','/api/admin/members','/api/admin/backups','/api/admin/recovery','/api/admin/billing','/api/admin/billing/checkout','/api/admin/billing/orders']){
  for(const user of [EDITOR,SUPPORT])same((await request(route,{method:'POST',user,body:'malformed',contentType:'text/plain'})).status,403,'Owner operations stay separate from catalog/support permissions.');
 }
 for(const route of ['/api/admin/catalog','/api/admin/episodes','/api/admin/assets','/api/admin/upload'])same((await request(route,{method:'POST',user:SUPPORT,body:'malformed',contentType:'text/plain'})).status,403,'Support staff cannot manage the catalog.');
 same((await request('/api/admin/support',{method:'POST',user:EDITOR,body:'malformed',contentType:'text/plain'})).status,403,'Catalog editors cannot read or change support requests.');
 for(const route of ['/api/account/profile','/api/account/preferences','/api/library','/api/progress','/api/support','/api/membership/checkout']){
  for(const sourceOrigin of ['https://outside.example.test',null])same((await request(route,{method:'POST',user:VIEWER,origin:sourceOrigin,body:'malformed',contentType:'text/plain'})).status,403,'Cross-origin/missing-origin writes reject before parsing.');
  same((await request(route,{method:'POST',user:null,body:'malformed',contentType:'text/plain'})).status,401,'Anonymous private writes require sign-in.');
 }
 same(await snapshot(),baseline,'Role and origin denials preserve existing data.');
 console.log('Checking privacy headers, form compatibility and supplied user-ID isolation.');
 const profile=await request('/api/account/profile',{method:'POST',user:VIEWER,body:new URLSearchParams({display_name:'Updated safe profile',avatar_color:'emerald',avatar_style:'initials',user_id:OTHER['oai-authenticated-user-id']})});same(profile.status,200,'A legitimate URL-encoded profile form still saves.');
 const updated=await snapshot();check(updated.profiles.some(record=>record.user_id===VIEWER['oai-authenticated-user-id']&&record.display_name==='Updated safe profile'),'The profile changes the trusted signed-in user.');
 same(updated.profiles.find(record=>record.user_id===OTHER['oai-authenticated-user-id']),baseline.profiles.find(record=>record.user_id===OTHER['oai-authenticated-user-id']),'A supplied foreign user ID cannot modify another profile.');
 const multipartProfile=new FormData();multipartProfile.set('display_name','Multipart safe profile');multipartProfile.set('avatar_color','emerald');multipartProfile.set('avatar_style','initials');same((await request('/api/account/profile',{method:'POST',user:VIEWER,body:multipartProfile})).status,200,'Enhanced multipart profile forms still save.');
 for(const route of ['/profile','/settings','/admin/support','/admin/billing/orders','/api/account/export','/api/admin/backup']){
  const result=await request(route);same(result.status,200,'Protected fixture read succeeds at '+route);
  check(/\bno-store\b/.test(result.headers.get('Cache-Control')||''),'Private HTML/API responses cannot be shared-cache entries.');
  same(result.headers.get('X-Content-Type-Options'),'nosniff','Built Worker applies the existing nosniff response header.');
  same(result.headers.get('Referrer-Policy'),'strict-origin-when-cross-origin','Built Worker retains the existing referrer policy.');
  check((result.headers.get('Content-Security-Policy')||'').includes("object-src 'none'")&&(result.headers.get('Content-Security-Policy')||'').includes("form-action 'self'"),'Existing object/form policies remain intact.');
 }
 for(const route of ['/api/account/export','/api/admin/backup','/api/admin/handover'])same((await request(route,{user:null})).status,401,'Private exports require authentication.');
 same((await request('/api/admin/backup',{user:VIEWER})).status,403,'Private database exports require owner access.');
 console.log('Checking private-media caching, owner downloads and deployed source boundaries.');
 const storage=await runtime.getR2Bucket('BUCKET'),video=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4')),poster=await readFile(path.join(projectRoot,'public/images/sintel.jpg'));
 for(const [id,kind,content,contentType] of [['private-video','video',video,'video/mp4'],['published-video','video',video,'video/mp4'],['published-poster','poster',poster,'image/jpeg']]){
  const key='security-fixture/'+id;await storage.put(key,content);
  await db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES (?,?,?,?,?,?,?,'ready',1)").bind(id,OWNER['oai-authenticated-user-id'],key,id+'.'+(kind==='video'?'mp4':'jpg'),kind,contentType,content.length).run();
 }
 await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_asset,poster_asset,created_at,updated_at) VALUES ('security-published','Published security fixture','movie',2026,'52 sec','Local fixture',?,'English','published','published-video','published-poster',1,1)").bind(JSON.stringify(['Drama'])).run();
 const mediaBefore=await snapshot();
 for(const user of [OWNER,EDITOR]){
  const preview=await request('/assets/private-video',{user});same(preview.status,200,'Active catalog staff can preview a private completed video.');
  same(preview.headers.get('Cache-Control'),'private, no-store','Private previews never keep a reusable browser cache entry.');
  const etag=preview.headers.get('ETag');check(etag,'Private previews retain an ETag for valid range handling.');
  const conditional=await request('/assets/private-video',{user,headers:{'If-None-Match':etag}});same(conditional.status,304,'Private conditional responses retain existing ETag behavior.');same(conditional.headers.get('Cache-Control'),'private, no-store','Private conditional responses are also no-store.');
  for(const method of ['GET','HEAD']){
   const range=await request('/assets/private-video',{user,method,headers:{Range:'bytes=0-9'}});same(range.status,method==='HEAD'?200:206,'Private GET seeking and complete HEAD metadata stay available.');same(range.headers.get('Cache-Control'),'private, no-store','Private media responses cannot be cached.');same(range.headers.get('Content-Range'),method==='HEAD'?null:'bytes 0-9/'+video.length,'GET boundaries are exact; HEAD ignores Range.');
   if(method==='HEAD'){same(range.text,'','Private HEAD responses contain no body.');same(range.headers.get('Content-Length'),String(video.length),'HEAD describes the entire representation.');}
  }
  const invalid=await request('/assets/private-video',{user,headers:{Range:'bytes='+video.length+'-'}});same(invalid.status,416,'Invalid private ranges retain the correct error.');same(invalid.headers.get('Cache-Control'),'private, no-store','Private range errors cannot be cached.');
 }
 for(const user of [VIEWER,OTHER,SUPPORT,SUSPENDED,null]){
  for(const method of ['GET','HEAD']){
   const denied=await request('/assets/private-video',{user,method});same(denied.status,404,'Private preview access stays hidden from non-catalog '+method+' callers.');same(denied.headers.get('Cache-Control'),'private, no-store','Private access denials cannot be cached.');
  }
 }
 for(const id of ['private-video','published-video','published-poster']){
  for(const method of ['GET','HEAD']){
   const download=await request('/assets/'+id+'?download=1',{method});same(download.status,200,'Owner '+method+' downloads stay available for '+id);same(download.headers.get('Cache-Control'),'private, no-store','Every owner download is no-store.');check(download.headers.get('Content-Disposition')?.startsWith('attachment;'),'Owner downloads retain attachment filenames.');
  }
 }
 for(const user of [EDITOR,VIEWER,SUPPORT,null]){
  const denial=await request('/assets/published-video?download=1',{user});same(denial.status,403,'Other users cannot request an owner download.');check(/\bno-store\b/.test(denial.headers.get('Cache-Control')||''),'Owner-download denials cannot be cached.');
 }
 const published=await request('/assets/published-poster',{user:null,method:'HEAD'});same(published.status,200,'Ordinary public poster access is retained.');same(published.headers.get('Cache-Control'),'private, max-age=300','Ordinary published poster caching is preserved.');
 const missing=await request('/assets/no-such-file',{user:null});same(missing.status,404,'Missing assets retain an ordinary not-found status.');same(missing.headers.get('Cache-Control'),'private, no-store','Missing asset responses cannot be cached.');
 for(const route of ['/package.json','/pnpm-lock.yaml','/.openai/hosting.json','/db/schema.ts','/docs/OPERATIONS.md','/.env','/.git/config','/dist/server/index.js','/@vite/client','/@fs/etc/passwd','/__vite_ping']){
  const result=await request(route,{user:null});same(result.status,404,'The built Worker does not publish internal source at '+route);
  check(!result.text.includes('appgprj_6abcde70173c81918780f19e2248bbf6')&&!result.text.includes('sqliteTable')&&!result.text.includes('root:x:0:'),'Internal source/configuration values are absent from the response.');
 }
 const privateChunks=(await readdir(path.join(projectRoot,'dist/server/_next/static'))).filter(file=>/^(access|request-body|support-writes|backup-export|library|saved-list|support-list|billing-admin|billing-plan|billing-ledger|billing-config|billing-offer|billing-orders|safepay|viewing-access|membership)-.*\.js$/.test(file));
 check(privateChunks.length>0,'The current build supplies emitted private helper chunks for source-boundary verification.');
 for(const file of privateChunks){
  const result=await request('/_next/static/'+file,{user:null});same(result.status,404,'A server-only helper chunk cannot be downloaded as a client asset.');
  check(!result.text.includes('ahsanhameed451@gmail.com')&&!result.text.includes('SELECT ')&&!result.text.includes('support_messages'),'Server-only authentication/query code is absent from the response.');
 }
 same(await snapshot(),mediaBefore,'Private-media reads and source-boundary probes preserve all records.');
 console.log('Checking rejected part writes, intact multipart state and a successful retry on the built Worker.');
 const partBytes=Buffer.from('xxxxftypabcdefgh'),started=await request('/api/admin/upload',{method:'POST',body:JSON.stringify({action:'start',name:'Read-boundary.mp4',kind:'video',size:partBytes.length,contentType:'video/mp4'}),contentType:'application/json'});
 same(started.status,201,'A legitimate upload session still starts.');
 const partId=started.json().id,partRoute='/api/admin/upload?id='+encodeURIComponent(partId)+'&part=1',pendingBefore=await snapshot();
 const refused=await declaredBodyRejection(partRoute,partBytes.length+1,'PUT');same(refused.status,413,'Declared oversized parts reject before the client sends bytes.');check(/no-store/.test(refused.headers.get('Cache-Control')||''),'Part refusals remain private/no-store.');
 const tooMany=streamRequest(new Uint8Array(32),{type:'application/octet-stream',chunk:7});
 same((await request(partRoute,{method:'PUT',body:tooMany.request.body,contentType:'application/octet-stream'})).status,413,'Unknown-length oversized parts are rejected by the real upload endpoint.');
 same((await request(partRoute,{method:'PUT',body:partBytes.subarray(0,5),contentType:'application/octet-stream'})).status,400,'A short part cannot be recorded as complete.');
 same((await request(partRoute,{method:'PUT',body:Buffer.alloc(partBytes.length,0x61),contentType:'application/octet-stream'})).status,400,'An incorrect first-part signature cannot be recorded.');
 for(const user of [VIEWER,SUPPORT,SUSPENDED,null,EDITOR]){
  same((await request(partRoute,{method:'PUT',user,body:'bad'})).status,user===EDITOR?404:user?403:401,'Part writes retain role and original-uploader boundaries before consuming data.');
 }
 for(const sourceOrigin of ['https://outside.example.test',null])same((await request(partRoute,{method:'PUT',origin:sourceOrigin,body:'bad'})).status,403,'Part writes still reject cross/missing-origin requests first.');
 same(await snapshot(),pendingBefore,'Rejected part writes preserve accepted parts, fingerprints, metadata, catalog and all private records.');
 same((await request('/api/admin/upload',{method:'POST',body:JSON.stringify({action:'complete',id:partId}),contentType:'application/json'})).status,400,'Rejected parts cannot make an incomplete upload ready.');
 const retried=await request(partRoute,{method:'PUT',body:partBytes,contentType:'application/octet-stream'});same(retried.status,200,'The original session can accept a valid retry after refusal.');
 same(retried.json().sha256,createHash('sha256').update(partBytes).digest('hex'),'Server fingerprint still matches every accepted byte.');
 same((await request('/api/admin/upload',{method:'POST',body:JSON.stringify({action:'complete',id:partId}),contentType:'application/json'})).status,200,'A valid retried part still completes normally.');
 const completed=await db.prepare('SELECT * FROM assets WHERE id=?').bind(partId).first();same(completed.status,'ready','Retried completion retains ready publication state.');
 same(Buffer.from(await (await storage.get(completed.object_key)).arrayBuffer()),partBytes,'The final stored object contains the exact original bytes.');
 await storage.delete(completed.object_key);await db.batch([db.prepare('DELETE FROM assets WHERE id=?').bind(partId),db.prepare('DELETE FROM audit_events WHERE target_id=?').bind(partId)]);
 same(await snapshot(),mediaBefore,'Removing only the fresh test fixture leaves all earlier records exact.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture references remain consistent.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' local request-bound, role/origin, privacy-header and data-preservation checks. Hosted dispatch and browser QA remain separate.');
