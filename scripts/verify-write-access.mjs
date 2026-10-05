// Current staff authorization during delayed writes, on fresh loopback storage only.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
import vm from 'node:vm';
import ts from 'typescript';
import {webcrypto,randomUUID} from 'node:crypto';
if(process.argv.length!==2)throw new Error('Write-access checks accept no live target, credentials or existing storage.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
let checks=0,runtime,db,origin;
const same=(a,b,message)=>{assert.deepEqual(a,b,message);checks++;},check=(a,message)=>{assert.ok(a,message);checks++;};
const identity=(id,email)=>({'oai-authenticated-user-id':'write-access-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),EDITOR=identity('editor','write-editor@example.test');
const uid=user=>user['oai-authenticated-user-id'];
const temp=await mkdtemp(path.join(tmpdir(),'ahsan-stream-write-access-'));
async function request(route,{user=OWNER,method='GET',data,body,headers={}}={}){
 assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const h={Accept:'application/json',Connection:'close',...(user||{}),...headers};if(method!=='GET')h.Origin=origin.origin;
 if(data!==undefined){h['Content-Type']='application/json';body=JSON.stringify(data);}
 const options={method,headers:h,body,redirect:'manual',signal:AbortSignal.timeout(15000)};if(body instanceof ReadableStream)options.duplex='half';
 const response=await fetch(new URL(route,origin),options),text=await response.text();
 return {status:response.status,text,headers:response.headers,json:()=>JSON.parse(text)};
}
async function changeRole(user,role,status='active'){
 const current=await db.prepare('SELECT * FROM members WHERE user_id=?').bind(uid(user)).first();
 for(const [action,value] of [['role',role],['status',status]]){
  const before=await db.prepare('SELECT * FROM members WHERE user_id=?').bind(uid(user)).first();
  const body=new URLSearchParams({action,user_id:uid(user),email:current.email,confirm:'yes',expected_role:before.role,expected_status:before.status,[action]:value});
  same((await request('/api/admin/members',{method:'POST',body})).status,200,'Only the trusted Owner changes actual fixture access.');
 }
}
async function delayed(route,user,content,type,change){
 await db.prepare('UPDATE members SET last_seen_at=0 WHERE user_id=?').bind(uid(user)).run();
 let controller;
 const body=new ReadableStream({start(c){controller=c;c.enqueue(content.subarray(0,1));}});
 const pending=request(route,{method:route.includes('&part=')?'PUT':'POST',user,body,headers:{'Content-Type':type,'Content-Length':String(content.length)}});
 // Observe the real request's authorization write; no timing-only sleep assumes
 // that its permission snapshot or reader has started.
 const deadline=Date.now()+5000;
 try{
  while(!(await db.prepare('SELECT last_seen_at FROM members WHERE user_id=?').bind(uid(user)).first()).last_seen_at){
   if(Date.now()>deadline)throw new Error('The delayed request did not reach actual authorization.');
   await new Promise(resolve=>setTimeout(resolve,10));
  }
  await change();controller.enqueue(content.subarray(1));controller.close();return await pending;
 }catch(error){controller.error(error);await pending.catch(()=>{});throw error;}
}
const encoded=data=>Buffer.from(new URLSearchParams(data).toString());
const actor=user=>({userId:uid(user),email:user['oai-authenticated-user-email']});
async function actualHelpers(files,exports,{storage,afterBatch,beforeRemovalReservation}={}){
 class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const context=vm.createContext({HttpError,crypto:webcrypto,URL,Request,Response,FormData,Uint8Array,ArrayBuffer,TextEncoder,TextDecoder,Date,setTimeout,clearTimeout,
  adminRequest:async()=>actor(EDITOR),responseError:error=>Response.json({error:error.message},{status:error.status||503}),
  now:()=>Math.floor(Date.now()/1000),row:async(sql,...values)=>db.prepare(sql).bind(...values).first(),rows:async(sql,...values)=>(await db.prepare(sql).bind(...values).all()).results,
  database:()=>({prepare:sql=>{const statement=db.prepare(sql);if(beforeRemovalReservation&&sql.startsWith("UPDATE assets SET status='deleting'"))return {bind:(...values)=>({run:async()=>{await beforeRemovalReservation();return statement.bind(...values).run();}})};return statement;},batch:async statements=>{if(afterBatch)await afterBatch();return db.batch(statements);}}),bucket:()=>storage});
 for(const file of files){const source=await readFile(path.join(projectRoot,file),'utf8'),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');vm.runInContext(code,context,{filename:file});}
 return vm.runInContext('({'+exports.join(',')+'})',context);
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temp,'v3'),name:'ahsan-stream-write-access'});origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='members'").all()).results.length,'Only new empty fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const e of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',e.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'The fixture Owner initializes through trusted loopback identity.');
 same((await request('/profile',{user:EDITOR})).status,200,'The separate fixture account initializes.');await changeRole(EDITOR,'editor');
 const bytes=Buffer.from('xxxxftypabcdefgh');
 const started=await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{action:'start',name:'Delayed access.mp4',kind:'video',size:bytes.length,contentType:'video/mp4'}});same(started.status,201,'Authorized staff can start their own upload.');
 const id=started.json().id,before=await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first();
 const result=await delayed('/api/admin/upload?id='+id+'&part=1',EDITOR,bytes,'application/octet-stream',()=>changeRole(EDITOR,'member'));
 console.log('A part authorized before revocation returned '+result.status+' after the Owner removed catalog access.');
 same(result.status,403,'A staff role revoked during body reception cannot record the delayed part.');
 same(await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first(),before,'Refused delayed parts preserve multipart state and fingerprints.');
 await changeRole(EDITOR,'editor');
 same((await request('/api/admin/upload?id='+id+'&part=1',{user:EDITOR,method:'PUT',body:bytes,headers:{'Content-Type':'application/octet-stream'}})).status,200,'A freshly reauthorized original uploader can retry normally.');
 same((await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{action:'complete',id}})).status,200,'The valid retried upload still completes.');
 const ready=await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first();
 same(Buffer.from(await (await (await runtime.getR2Bucket('BUCKET')).get(ready.object_key)).arrayBuffer()),bytes,'The retried object keeps the exact original bytes.');
 const storage=await runtime.getR2Bucket('BUCKET');
 console.log('Checking delayed catalog, episode, upload creation/completion, removal and staff replies.');
 const movie={title:'Delayed catalog fixture',type:'movie',status:'draft',year:'2026',description:'A private fixture description.',genres:'Drama',language:'English'};
 let resultForm=await delayed('/api/admin/catalog',EDITOR,encoded(movie),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'support'));
 same(resultForm.status,403,'Losing catalog access while a form arrives prevents title creation.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM titles').first()).n,0,'A revoked catalog create has no saved title.');
 await changeRole(EDITOR,'editor');
 const saved=await request('/api/admin/catalog',{user:EDITOR,method:'POST',body:new URLSearchParams(movie)});same(saved.status,200,'Freshly authorized catalog saving remains operational.');
 const titleId=saved.json().redirect.match(/^\/admin\/([^?]+)/)[1],titleBefore=await db.prepare('SELECT * FROM titles WHERE id=?').bind(titleId).first();
 resultForm=await delayed('/api/admin/catalog',EDITOR,encoded({...movie,id:titleId,title:'Should not replace'}),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'admin','suspended'));
 same(resultForm.status,403,'Suspension stops a previously authorized catalog edit.');same(await db.prepare('SELECT * FROM titles WHERE id=?').bind(titleId).first(),titleBefore,'Suspended edit preserves the complete saved title.');
 await changeRole(EDITOR,'editor');
 resultForm=await delayed('/api/admin/catalog',EDITOR,encoded({id:titleId,action:'delete',confirm:'yes'}),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'member'));
 same(resultForm.status,403,'Revocation also stops pending catalog removal.');same(await db.prepare('SELECT * FROM titles WHERE id=?').bind(titleId).first(),titleBefore,'Denied removal preserves the title.');
 await changeRole(EDITOR,'editor');
 const series=await request('/api/admin/catalog',{method:'POST',body:new URLSearchParams({...movie,title:'Series access fixture',type:'series'})});same(series.status,200,'Owner catalog access remains operational.');
 const seriesId=series.json().redirect.match(/^\/admin\/([^?]+)/)[1],episode={title_id:seriesId,season:'1',number:'1',title:'Episode access fixture'};
 resultForm=await delayed('/api/admin/episodes',EDITOR,encoded(episode),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'support'));
 same(resultForm.status,403,'Revocation prevents pending episode creation.');same((await db.prepare('SELECT COUNT(*) AS n FROM episodes').first()).n,0,'No denied episode is inserted.');
 await changeRole(EDITOR,'editor');
 const episodeSaved=await request('/api/admin/episodes',{user:EDITOR,method:'POST',body:new URLSearchParams(episode)});same(episodeSaved.status,200,'An authorized episode still saves.');
 const episodeRow=await db.prepare('SELECT * FROM episodes WHERE title_id=?').bind(seriesId).first();
 for(const data of [{...episode,id:episodeRow.id,title:'Should not replace episode'},{title_id:seriesId,id:episodeRow.id,action:'delete',confirm:'yes'}]){
  resultForm=await delayed('/api/admin/episodes',EDITOR,encoded(data),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'member'));
  same(resultForm.status,403,'Revocation stops pending episode edit/deletion.');same(await db.prepare('SELECT * FROM episodes WHERE id=?').bind(episodeRow.id).first(),episodeRow,'Denied episode changes preserve all fields.');await changeRole(EDITOR,'editor');
 }
 const assetsBefore=(await db.prepare('SELECT * FROM assets ORDER BY id').all()).results;
 const startData={action:'start',name:'Should not create.mp4',kind:'video',size:bytes.length,contentType:'video/mp4'};
 resultForm=await delayed('/api/admin/upload',EDITOR,Buffer.from(JSON.stringify(startData)),'application/json',()=>changeRole(EDITOR,'member'));
 same(resultForm.status,403,'Revocation prevents a delayed upload start.');same((await db.prepare('SELECT * FROM assets ORDER BY id').all()).results,assetsBefore,'A denied start adds no recorded multipart session.');
 await changeRole(EDITOR,'editor');
 const next=await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{...startData,name:'Completion access.mp4'}});same(next.status,201,'An active original uploader can start the next session.');const nextId=next.json().id;
 same((await request('/api/admin/upload?id='+nextId+'&part=1',{user:EDITOR,method:'PUT',body:bytes})).status,200,'A valid part is saved before a completion test.');
 const pendingBefore=await db.prepare('SELECT * FROM assets WHERE id=?').bind(nextId).first();
 resultForm=await delayed('/api/admin/upload',EDITOR,Buffer.from(JSON.stringify({action:'complete',id:nextId})),'application/json',()=>changeRole(EDITOR,'admin','suspended'));
 same(resultForm.status,403,'Suspension during a completion request prevents finalization.');same(await db.prepare('SELECT * FROM assets WHERE id=?').bind(nextId).first(),pendingBefore,'Denied completion preserves original parts and unfrozen state.');same(await storage.head(pendingBefore.object_key),null,'No completed object is published by a denied body.');
 await changeRole(EDITOR,'editor');
 same((await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{action:'complete',id:nextId}})).status,200,'Reauthorized completion reuses the saved original session.');
 resultForm=await delayed('/api/admin/assets',EDITOR,encoded({id,confirm:'yes'}),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'member'));
 same(resultForm.status,403,'Revocation prevents an unused-file removal before reservation.');same(await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first(),ready,'Denied removal preserves metadata/fingerprints.');same(Buffer.from(await (await storage.get(ready.object_key)).arrayBuffer()),bytes,'Denied removal preserves the stored bytes.');
 await changeRole(EDITOR,'support');
 const ticketCreated=await request('/api/support',{method:'POST',body:new URLSearchParams({category:'account',subject:'Access fixture',message:'Private conversation for controlled staff access.'})});same(ticketCreated.status,200,'An own support conversation initializes.');
 const ticket=await db.prepare('SELECT * FROM support_tickets ORDER BY rowid DESC LIMIT 1').first(),response={ticket_id:ticket.id,status:'resolved',message:'Controlled staff response.',request_id:randomUUID()};
 resultForm=await delayed('/api/admin/support',EDITOR,encoded(response),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'editor'));
 same(resultForm.status,403,'Losing support permission prevents a pending staff reply.');same(await db.prepare('SELECT * FROM support_tickets WHERE id=?').bind(ticket.id).first(),ticket,'Denied support reply preserves conversation state.');same((await db.prepare('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?').bind(ticket.id).first()).n,0,'A denied staff reply appends no message.');
 await changeRole(EDITOR,'support');same((await request('/api/admin/support',{user:EDITOR,method:'POST',body:new URLSearchParams(response)})).status,200,'Reauthorized staff can send the original refused request once.');
 const replied=await db.prepare('SELECT * FROM support_tickets WHERE id=?').bind(ticket.id).first();
 resultForm=await delayed('/api/admin/support',EDITOR,encoded(response),'application/x-www-form-urlencoded',()=>changeRole(EDITOR,'member'));
 same(resultForm.status,403,'Even a completed retry requires current staff access.');same(await db.prepare('SELECT * FROM support_tickets WHERE id=?').bind(ticket.id).first(),replied,'Denied completed retry preserves later support state.');same((await db.prepare('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?').bind(ticket.id).first()).n,1,'The accepted staff response remains unique.');
 console.log('Checking uncached permission predicates and final transactions after a fresh preflight.');
 const access=await actualHelpers(['lib/server/write-access.ts'],['requireWriteAccess','writePermission']);
 for(const role of ['member','editor','support','admin','unknown'])for(const status of ['active','suspended','unknown']){
  await db.prepare('UPDATE members SET role=?,status=? WHERE user_id=?').bind(role,status,uid(EDITOR)).run();
  for(const permission of ['catalog','support','analytics','staff','owner']){
   const expected=status==='active'&&(permission==='catalog'?['editor','admin'].includes(role):permission==='support'?['support','admin'].includes(role):permission==='analytics'?role==='admin':permission==='staff'?['editor','support','admin'].includes(role):false);
   const a={...actor(EDITOR),email:OWNER['oai-authenticated-user-email']},guard=access.writePermission(a,permission),current=await db.prepare('SELECT '+guard.clause+' AS allowed').bind(...guard.values).first();
   same(current.allowed,expected?1:0,'Current SQL permission depends on stable ID, role and active status, never email.');
   const outcome=await access.requireWriteAccess(a,permission).then(()=>200,e=>e.status);same(outcome,expected?200:403,'Fresh preflight agrees with the atomic predicate.');
  }
 }
 for(const permission of ['catalog','support','analytics','staff','owner'])same(await access.requireWriteAccess(actor(OWNER),permission).then(()=>200,e=>e.status),200,'Verified Owner retains each existing permission.');
 const unknownBefore=(await db.prepare('SELECT COUNT(*) AS n FROM members').first()).n;
 same(await access.requireWriteAccess({userId:'no-such-site-account'}).then(()=>200,e=>e.status),403,'An unknown stable ID cannot appoint itself.');same((await db.prepare('SELECT COUNT(*) AS n FROM members').first()).n,unknownBefore,'Fresh permission checks never create accounts.');
 await db.prepare("UPDATE members SET role='editor',status='active' WHERE user_id=?").bind(uid(EDITOR)).run();
 const publication=await actualHelpers(['lib/server/write-access.ts','lib/server/editor-version.ts','lib/server/publication.ts'],['publicationAudit']);
 await access.requireWriteAccess(actor(EDITOR));const event=publication.publicationAudit(actor(EDITOR),'catalog.update',titleId,{}, {titleState:titleBefore});
 await changeRole(EDITOR,'member');
 const denied=await db.batch([event.statement,db.prepare('UPDATE titles SET title=? WHERE id=? AND '+event.guard).bind('Should never commit',titleId,event.eventId)]);
 same(denied[0].meta.changes,0,'Final catalog audit refuses revocation after earlier checks.');same(denied[1].meta.changes,0,'Final catalog mutation is refused in the same transaction.');same(await db.prepare('SELECT * FROM titles WHERE id=?').bind(titleId).first(),titleBefore,'Atomic denial preserves the original title.');
 await changeRole(EDITOR,'support');
 let revokeOnBatch=true;
 const support=await actualHelpers(['lib/server/write-access.ts','lib/server/support.ts','lib/server/support-writes.ts'],['saveSupportResponse'],{afterBatch:async()=>{if(revokeOnBatch){revokeOnBatch=false;await changeRole(EDITOR,'member');}}});
 const supportBefore=await db.prepare('SELECT * FROM support_tickets WHERE id=?').bind(ticket.id).first(),lateRequest=randomUUID();
 same(await support.saveSupportResponse(actor(EDITOR),ticket.id,'open','A reply denied at transaction commit.',lateRequest,null).then(()=>200,e=>e.status),403,'Staff reply checks current access inside its final transaction too.');
 same(await db.prepare('SELECT * FROM support_tickets WHERE id=?').bind(ticket.id).first(),supportBefore,'A transaction-time denial preserves the conversation.');same(await db.prepare('SELECT id FROM support_messages WHERE id=?').bind(lateRequest).first(),null,'No denied reply is appended.');same(await db.prepare('SELECT id FROM audit_events WHERE id=?').bind(lateRequest).first(),null,'No false staff success audit is recorded.');
 console.log('Injecting revocation during actual multipart I/O and before destructive reservation.');
 const uploadFiles=['lib/server/write-access.ts','lib/server/editor-version.ts','lib/server/publication.ts','lib/server/request-body.ts','lib/server/upload.ts','lib/server/media-integrity.ts','app/api/admin/upload/route.ts'];
 const routeRequest=(method,data,query='')=>new Request(origin.origin+'/api/admin/upload'+query,{method,headers:{'Content-Type':method==='PUT'?'application/octet-stream':'application/json'},body:method==='PUT'?data:JSON.stringify(data)});
 await changeRole(EDITOR,'editor');let starts=0,aborts=0;
 const beforeStart=(await db.prepare('SELECT * FROM assets ORDER BY id').all()).results;
 const lateStart=await actualHelpers(uploadFiles,['POST'],{storage:{createMultipartUpload:async(key,options)=>{
  const multi=await storage.createMultipartUpload(key,options);starts++;await changeRole(EDITOR,'member');
  return {uploadId:multi.uploadId,abort:async()=>{aborts++;await multi.abort();}};
 }}});
 same((await lateStart.POST(routeRequest('POST',startData))).status,403,'Revocation during multipart creation refuses its metadata commit.');same(starts,1,'The controlled provider creation actually ran.');same(aborts,1,'An uncommitted new multipart upload is aborted.');same((await db.prepare('SELECT * FROM assets ORDER BY id').all()).results,beforeStart,'No unconfirmed start is saved after provider-side revocation.');
 await changeRole(EDITOR,'editor');
 const partStart=await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{...startData,name:'Transaction-time part.mp4'}});same(partStart.status,201,'A controlled part-race session starts.');const partRaceId=partStart.json().id,partRaceBefore=await db.prepare('SELECT * FROM assets WHERE id=?').bind(partRaceId).first();let partCalls=0;
 const latePart=await actualHelpers(uploadFiles,['PUT'],{storage:{resumeMultipartUpload:(key,uploadId)=>({uploadPart:async(part,content)=>{
  const received=await storage.resumeMultipartUpload(key,uploadId).uploadPart(part,content);partCalls++;await changeRole(EDITOR,'member');return received;
 }})}});
 same((await latePart.PUT(routeRequest('PUT',bytes,'?id='+partRaceId+'&part=1'))).status,403,'Revocation during provider part I/O refuses final accepted-part state.');same(partCalls,1,'The provider received the controlled part before revocation.');same(await db.prepare('SELECT * FROM assets WHERE id=?').bind(partRaceId).first(),partRaceBefore,'Unconfirmed provider bytes cannot acquire accepted fingerprints/parts.');
 await changeRole(EDITOR,'editor');
 same((await request('/api/admin/upload?id='+partRaceId+'&part=1',{user:EDITOR,method:'PUT',body:bytes})).status,200,'Reauthorized retry safely replaces the unconfirmed part.');same((await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{action:'complete',id:partRaceId}})).status,200,'A retried provider part can still complete exactly once.');
 const partRaceReady=await db.prepare('SELECT * FROM assets WHERE id=?').bind(partRaceId).first();same(Buffer.from(await (await storage.get(partRaceReady.object_key)).arrayBuffer()),bytes,'The final retried object preserves every original byte.');
 const completeStart=await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{...startData,name:'Transaction-time completion.mp4'}});same(completeStart.status,201,'A controlled completion-race session starts.');const completeRaceId=completeStart.json().id;
 same((await request('/api/admin/upload?id='+completeRaceId+'&part=1',{user:EDITOR,method:'PUT',body:bytes})).status,200,'The original completion source is accepted.');const completeRaceBefore=await db.prepare('SELECT * FROM assets WHERE id=?').bind(completeRaceId).first();let completeCalls=0;
 const lateComplete=await actualHelpers(uploadFiles,['POST'],{storage:{head:key=>storage.head(key),resumeMultipartUpload:(key,uploadId)=>({complete:async(parts)=>{
  const object=await storage.resumeMultipartUpload(key,uploadId).complete(parts);completeCalls++;await changeRole(EDITOR,'member');return object;
 }})}});
 same((await lateComplete.POST(routeRequest('POST',{action:'complete',id:completeRaceId}))).status,403,'Revocation during R2 assembly refuses ready/audit publication.');same(completeCalls,1,'The controlled assembly actually completed in R2.');
 const stagedRow=await db.prepare('SELECT * FROM assets WHERE id=?').bind(completeRaceId).first();same(stagedRow.status,'uploading','A physically assembled object stays unpublished after access loss.');same(stagedRow.parts,completeRaceBefore.parts,'Original accepted part hashes remain intact for recovery.');same(stagedRow.upload_id,completeRaceBefore.upload_id,'Pending completion retains its original session.');same(JSON.parse(stagedRow.integrity).state,'completing','The previously authorized snapshot stays frozen.');
 same((await request('/assets/'+completeRaceId,{user:OWNER})).status,404,'Even owner playback cannot expose a non-ready file.');same((await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='media.upload' AND target_id=?").bind(completeRaceId).first()).n,0,'Denied ready publication records no false upload success.');
 await changeRole(EDITOR,'editor');same((await request('/api/admin/upload',{user:EDITOR,method:'POST',data:{action:'complete',id:completeRaceId}})).status,200,'Reauthorization can resume the frozen assembled completion.');
 const completeRaceReady=await db.prepare('SELECT * FROM assets WHERE id=?').bind(completeRaceId).first();same(completeRaceReady.status,'ready','A newly authorized commit finishes the original file.');same(Buffer.from(await (await storage.get(completeRaceReady.object_key)).arrayBuffer()),bytes,'Resumed completion retains original bytes.');same((await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='media.upload' AND target_id=?").bind(completeRaceId).first()).n,1,'Resumed completion records one valid success.');
 let deletes=0;
 const removal=await actualHelpers(['lib/server/write-access.ts','lib/server/media-use.ts','lib/server/media-removal.ts'],['removeUnusedMedia'],{storage:{delete:async key=>{deletes++;await storage.delete(key);}},beforeRemovalReservation:()=>changeRole(EDITOR,'member')});
 same(await removal.removeUnusedMedia(actor(EDITOR),partRaceId).then(()=>200,e=>e.status),403,'Revocation just before removal reservation blocks the destructive decision.');same(deletes,0,'No provider delete starts without an authorized reservation.');same(await db.prepare('SELECT * FROM assets WHERE id=?').bind(partRaceId).first(),partRaceReady,'The refused reservation preserves ready metadata.');same(Buffer.from(await (await storage.get(partRaceReady.object_key)).arrayBuffer()),bytes,'The refused reservation preserves media bytes.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture relations remain intact.');
}finally{await runtime?.dispose();await rm(temp,{recursive:true,force:true});}
console.log('PASS: '+checks+' isolated current-permission, delayed-write and valid-retry checks.');
