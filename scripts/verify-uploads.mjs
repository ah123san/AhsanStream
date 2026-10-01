// Verify refresh-resume, byte matching and retry in a mocked DOM, never a live Site.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash,webcrypto } from 'node:crypto';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/admin.js',import.meta.url),'utf8');let checks=0;
const check=(value,message)=>{assert.ok(value,message);checks++};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function setup({resume=false,mismatch=false,legacy=false,failOnce=false,alreadyReady=false}={}){
 class Node{constructor(id){this.id=id;this.events={};this.hidden=false;this.disabled=false;this.dataset={};this.value='';this.textContent='';this.selectedOptions=[{dataset:{kind:'video'}}];}addEventListener(name,fn){this.events[name]=fn}async emit(name){await this.events[name]?.({preventDefault(){},target:this})}append(){}querySelector(){return elements.get('bar')}}
 const names=['upload-form','upload-kind','upload-file','start-upload','retry-upload','cancel-upload','upload-progress','upload-status','upload-error','resume-upload','bar'],elements=new Map(names.map(name=>[name,new Node(name)])),calls=[];
 const bytes=new Uint8Array(mismatch?[9,9,9,9,5,6,7,8]:[1,2,3,4,5,6,7,8]),file=new Blob([bytes],{type:'video/mp4'});Object.defineProperty(file,'name',{value:'fixture.mp4'});
 elements.get('upload-file').files=[file];elements.get('upload-kind').value='video';elements.get('resume-upload').value=resume?'saved-upload':'';
 let failed=false;
 async function fetch(url,options={}){calls.push({url,...options});const payload=options.body&&typeof options.body==='string'?JSON.parse(options.body):null;
  if(!options.method)return {ok:true,json:async()=>({id:'saved-upload',name:'fixture.mp4',size:8,kind:'video',status:alreadyReady?'ready':'uploading',chunkSize:4,uploadedParts:[{part:1,sha256:legacy?null:digest(new Uint8Array([1,2,3,4]))}]})};
  if(options.method==='PUT'){if(failOnce&&url.endsWith('part=2')&&!failed){failed=true;return {ok:false,json:async()=>({error:'Temporary network problem'})}}return {ok:true,json:async()=>({part:1})};}
  return {ok:true,json:async()=>payload.action==='start'?{id:'new-upload',chunkSize:4}:{saved:true}};
 }
 const document={getElementById:id=>elements.get(id),createElement:id=>new Node(id)},window=new Node('window');
 vm.runInNewContext(source,{document,window,fetch,crypto:webcrypto,AbortController,DOMException,Uint8Array,Blob,console});
 return {elements,calls,window,submit:()=>elements.get('upload-form').emit('submit'),retry:()=>elements.get('retry-upload').emit('click')};
}
const fresh=setup();await fresh.submit();check(fresh.calls.filter(call=>call.method==='PUT').length===2,'New upload sends every part');check(fresh.calls.some(call=>call.body==='{"action":"complete","id":"new-upload"}'),'New upload completes');check(!fresh.elements.get('start-upload').disabled&&fresh.elements.get('bar').value===100,'Completed upload restores controls');
const resumed=setup({resume:true});await resumed.submit();check(resumed.calls[0].url.includes('id=saved-upload'),'Refresh resume loads protected server metadata');check(resumed.calls.filter(call=>call.method==='PUT').length===1&&resumed.calls.some(call=>call.url.endsWith('part=2')),'Matching saved bytes skip their existing part');check(!resumed.calls.some(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='start'),'Resume keeps the original upload');check(resumed.elements.get('bar').value===100,'Resumed upload completes');
const wrong=setup({resume:true,mismatch:true});await wrong.submit();check(!wrong.calls.some(call=>call.method==='PUT'),'Wrong file never modifies existing parts');check(!wrong.calls.some(call=>typeof call.body==='string'&&JSON.parse(call.body).action==='complete'),'Wrong file cannot publish');check(wrong.elements.get('upload-error').textContent.includes('original file'),'Wrong file gives useful recovery');check(!wrong.elements.get('upload-file').disabled&&wrong.elements.get('resume-upload').value==='saved-upload','Wrong file leaves the previous upload intact and permits reselection');
const old=setup({resume:true,legacy:true});await old.submit();check(old.calls.filter(call=>call.method==='PUT').length===2,'Unverified legacy parts are reuploaded rather than trusted');
const retry=setup({failOnce:true});await retry.submit();check(!retry.elements.get('retry-upload').hidden&&retry.elements.get('upload-error').textContent.includes('network'),'Failed part exposes retry');await retry.retry();check(retry.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=1')).length===1,'Retry preserves previous successful parts');check(retry.calls.filter(call=>call.method==='PUT'&&call.url.endsWith('part=2')).length===2&&retry.elements.get('bar').value===100,'Retry repeats only the failed part and completes');
const done=setup({resume:true,alreadyReady:true});await done.submit();check(!done.calls.some(call=>call.method==='PUT')&&done.elements.get('upload-error').textContent.includes('already complete'),'Previously completed upload is not overwritten');
console.log(`PASS: ${checks} upload behavior checks (new upload, refresh resume, byte verification, legacy parts, retries and completed-file protection).`);
