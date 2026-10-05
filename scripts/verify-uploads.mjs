// Verify refresh-resume, byte matching and retry in a mocked DOM, never a live Site.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash,webcrypto } from 'node:crypto';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/admin.js',import.meta.url),'utf8');let checks=0;
const check=(value,message)=>{assert.ok(value,message);checks++};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function setup({resume=false,mismatch=false,legacy=false,completionStarted=false,failOnce=false,alreadyReady=false,transientOnce=false,networkOnce=false,alwaysTransient=false,holdOnce=false,offlineOnce=false,completeOnce=false,startNetwork=false,timeoutOnce=false}={}){
 class Node{constructor(id){this.id=id;this.events={};this.hidden=false;this.disabled=false;this.dataset={};this.value='';this.textContent='';this.selectedOptions=[{dataset:{kind:'video'}}];}addEventListener(name,fn){this.events[name]=fn}async emit(name){await this.events[name]?.({preventDefault(){},target:this})}append(){}querySelector(){return elements.get('bar')}}
 const names=['upload-form','upload-kind','upload-file','start-upload','retry-upload','pause-upload','cancel-upload','upload-progress','upload-status','upload-details','upload-error','resume-upload','bar'],elements=new Map(names.map(name=>[name,new Node(name)])),calls=[];
 const bytes=new Uint8Array(mismatch?[9,9,9,9,5,6,7,8]:[1,2,3,4,5,6,7,8]),file=new Blob([bytes],{type:'video/mp4'});Object.defineProperty(file,'name',{value:'fixture.mp4'});
 elements.get('upload-file').files=[file];elements.get('upload-kind').value='video';elements.get('resume-upload').value=resume?'saved-upload':'';
 let failed=false,completionFailed=false,timeoutInjected=false;const navigator={onLine:true};
 const abortable=signal=>new Promise((resolve,reject)=>{const stop=()=>reject(new DOMException('Aborted','AbortError'));if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});});
 async function fetch(url,options={}){calls.push({url,...options});const payload=options.body&&typeof options.body==='string'?JSON.parse(options.body):null;
  if(!options.method)return {ok:true,status:200,json:async()=>({id:'saved-upload',name:'fixture.mp4',size:8,kind:'video',status:alreadyReady?'ready':'uploading',completionStarted,chunkSize:4,uploadedParts:[{part:1,sha256:legacy?null:digest(new Uint8Array([1,2,3,4]))},...(completionStarted?[{part:2,sha256:legacy?null:digest(new Uint8Array([5,6,7,8]))}]:[])]})};
  if(options.method==='PUT'){
   if(timeoutOnce&&!failed&&url.endsWith('part=1')){failed=true;return abortable(options.signal);}
   if(url.endsWith('part=2')){
    if(alwaysTransient)return {ok:false,status:503,json:async()=>({error:'Temporary network problem'})};
    if(!failed&&(failOnce||transientOnce||networkOnce||holdOnce||offlineOnce)){failed=true;
     if(holdOnce)return abortable(options.signal);
     if(offlineOnce){navigator.onLine=false;await window.emit('offline');return abortable(options.signal);}
     if(networkOnce)throw new TypeError('Temporary connection failure');
     return {ok:false,status:transientOnce?503:400,json:async()=>({error:'Temporary network problem'})};
    }
   }
   return {ok:true,status:200,json:async()=>({part:1,sha256:digest(new Uint8Array(await options.body.arrayBuffer()))})};
  }
  if(payload.action==='start'&&startNetwork)throw new TypeError('Lost start response');
  if(payload.action==='complete'&&completeOnce&&!completionFailed){completionFailed=true;return {ok:false,status:503,json:async()=>({error:'Completion response interrupted'})};}
  return {ok:true,status:200,json:async()=>payload.action==='start'?{id:'new-upload',chunkSize:4}:{saved:true}};
 }
 const document={getElementById:id=>elements.get(id),createElement:id=>new Node(id)},window=new Node('window');
 const quickTimer=(fn,ms)=>{if(timeoutOnce&&ms===300000&&!timeoutInjected){timeoutInjected=true;return setTimeout(fn,0);}return setTimeout(fn,ms<30000?0:ms);};
 vm.runInNewContext(source,{document,window,navigator,fetch,crypto:webcrypto,AbortController,DOMException,Uint8Array,Blob,console,setTimeout:quickTimer,clearTimeout});
 return {elements,calls,window,navigator,submit:()=>elements.get('upload-form').emit('submit'),retry:()=>elements.get('retry-upload').emit('click'),pause:()=>elements.get('pause-upload').emit('click'),cancel:()=>elements.get('cancel-upload').emit('click')};
}
const fresh=setup();await fresh.submit();check(fresh.calls.filter(call=>call.method==='PUT').length===2,'New upload sends every part');check(fresh.calls.some(call=>call.body==='{"action":"complete","id":"new-upload"}'),'New upload completes');check(!fresh.elements.get('start-upload').disabled&&fresh.elements.get('bar').value===100,'Completed upload restores controls');
const resumed=setup({resume:true});await resumed.submit();check(resumed.calls[0].url.includes('id=saved-upload'),'Refresh resume loads protected server metadata');check(resumed.calls.filter(call=>call.method==='PUT').length===1&&resumed.calls.some(call=>call.url.endsWith('part=2')),'Matching saved bytes skip their existing part');check(!resumed.calls.some(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='start'),'Resume keeps the original upload');check(resumed.elements.get('bar').value===100,'Resumed upload completes');
const wrong=setup({resume:true,mismatch:true});await wrong.submit();check(!wrong.calls.some(call=>call.method==='PUT'),'Wrong file never modifies existing parts');check(!wrong.calls.some(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='complete'),'Wrong file cannot publish');check(wrong.elements.get('upload-error').textContent.includes('original file'),'Wrong file gives useful recovery');check(!wrong.elements.get('upload-file').disabled&&wrong.elements.get('resume-upload').value==='saved-upload','Wrong file leaves the previous upload intact and permits reselection');
const old=setup({resume:true,legacy:true});await old.submit();check(old.calls.filter(call=>call.method==='PUT').length===2,'Unverified legacy parts are reuploaded rather than trusted');
for(const legacy of [false,true]){
 const locked=setup({resume:true,completionStarted:true,legacy});await locked.submit();
 check(!locked.calls.some(call=>call.method==='PUT'),'A frozen interrupted completion sends no replacement file bytes.');
 check(locked.calls.filter(call=>call.body==='{"action":"complete","id":"saved-upload"}').length===1,'Refresh retries the same frozen completion.');
 check(locked.elements.get('bar').value===100,'Both current and legacy frozen files can finish after refresh.');
}
const lockedWrong=setup({resume:true,completionStarted:true,mismatch:true});await lockedWrong.submit();
check(!lockedWrong.calls.some(call=>call.method==='PUT'||call.body==='{"action":"complete","id":"saved-upload"}'),'A frozen completion still verifies every available original byte hash.');
const retry=setup({failOnce:true});await retry.submit();check(!retry.elements.get('retry-upload').hidden&&retry.elements.get('upload-error').textContent.includes('network'),'Failed part exposes retry');await retry.retry();check(retry.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=1')).length===1,'Retry preserves previous successful parts');check(retry.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=2')).length===2&&retry.elements.get('bar').value===100,'Retry repeats only the failed part and completes');
const done=setup({resume:true,alreadyReady:true});await done.submit();check(!done.calls.some(call=>call.method==='PUT')&&done.elements.get('upload-error').textContent.includes('already complete'),'Previously completed upload is not overwritten');
async function until(test){for(let n=0;n<100;n++){if(test())return;await new Promise(resolve=>setTimeout(resolve,1));}assert.fail('Expected upload state did not arrive');}
for(const options of [{transientOnce:true},{networkOnce:true},{timeoutOnce:true}]){
 const upload=setup(options);await upload.submit();check(upload.elements.get('bar').value===100,'Transient response, network loss and timeout each recover');check(upload.calls.filter(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='start').length===1,'Retry does not create another upload');
}
const bounded=setup({alwaysTransient:true});await bounded.submit();check(bounded.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=2')).length===4,'Retries stop after three extra attempts');check(!bounded.elements.get('retry-upload').hidden&&!bounded.elements.get('upload-error').hidden,'Exhausted retries preserve a manual resume path');check(bounded.elements.get('bar').value===50,'Progress reports confirmed parts only');
const paused=setup({holdOnce:true}),pausing=paused.submit();await until(()=>paused.calls.some(call=>call.url.endsWith('part=2')));check(!paused.elements.get('pause-upload').hidden,'Active upload exposes pause');await paused.pause();await pausing;check(paused.elements.get('upload-status').textContent.includes('paused')&&!paused.elements.get('retry-upload').hidden,'Pause aborts active part and leaves resume');await paused.window.emit('online');check(paused.calls.filter(call=>call.method==='PUT').length===2,'Coming online does not resume a manually paused upload');await paused.retry();check(paused.elements.get('bar').value===100&&paused.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=1')).length===1,'Resume keeps confirmed parts');
const reconnect=setup({offlineOnce:true});await reconnect.submit();check(reconnect.elements.get('upload-status').textContent.includes('Offline'),'Offline interruption explains saved parts');reconnect.navigator.onLine=true;await reconnect.window.emit('online');await until(()=>reconnect.elements.get('bar').value===100&&!reconnect.elements.get('start-upload').disabled);check(reconnect.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=1')).length===1,'Reconnection automatically resumes without reuploading saved parts');
const finishing=setup({completeOnce:true});await finishing.submit();check(finishing.calls.filter(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='complete').length===2,'Lost completion response retries the idempotent finalization');check(finishing.calls.filter(call=>call.method==='PUT').length===2&&finishing.elements.get('bar').value===100,'Completion retry does not send file bytes again');
const startLoss=setup({startNetwork:true});await startLoss.submit();check(startLoss.calls.length===1&&!startLoss.elements.get('start-upload').disabled,'Uncertain start is not automatically duplicated');
const cancelled=setup({holdOnce:true}),cancelling=cancelled.submit();await until(()=>cancelled.calls.some(call=>call.url.endsWith('part=2')));await cancelled.cancel();await cancelling;check(cancelled.elements.get('upload-status').textContent==='Upload cancelled.'&&cancelled.elements.get('bar').value===0,'Cancellation aborts and removes upload');check(cancelled.calls.filter(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='cancel').length===1,'Cancellation is not repeated automatically');
check(fresh.elements.get('upload-details').textContent.includes('confirmed'),'Confirmed byte summary is visible');
console.log(`PASS: ${checks} upload behavior checks (refresh resume, byte verification, bounded retries/timeouts, pause, offline recovery, idempotent completion and cancellation).`);
