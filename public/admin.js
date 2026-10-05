(() => {
 // Standard forms use the shared settings-save enhancement in site.js.
 const form=document.getElementById('upload-form');if(!form)return;
 const kind=document.getElementById('upload-kind'),input=document.getElementById('upload-file'),start=document.getElementById('start-upload'),retry=document.getElementById('retry-upload'),pause=document.getElementById('pause-upload'),cancel=document.getElementById('cancel-upload'),box=document.getElementById('upload-progress'),bar=box.querySelector('progress'),status=document.getElementById('upload-status'),details=document.getElementById('upload-details'),error=document.getElementById('upload-error'),previous=document.getElementById('resume-upload');
 let state=null,busy=false,controller=null,cancelling=false,pauseCause='';
 const accept={video:'video/mp4,.mp4',poster:'image/jpeg,image/png,image/webp',subtitle:'.vtt,text/vtt'};
 const offline=()=>navigator.onLine===false;
 const aborted=signal=>{if(signal?.aborted)throw new DOMException('Upload paused','AbortError');if(offline()){const failure=new Error('Your connection is offline.');failure.code='offline';throw failure;}};
 kind.addEventListener('change',()=>{input.accept=accept[kind.value];input.value=''});
 previous?.addEventListener('change',()=>{const option=previous.selectedOptions[0];if(option?.dataset.kind){kind.value=option.dataset.kind;input.accept=accept[kind.value];input.value=''}});
 function controls(){start.disabled=busy||!!state;kind.disabled=busy||!!state;input.disabled=busy||!!state;if(previous)previous.disabled=busy||!!state;retry.hidden=!state||busy;pause.hidden=!state||!busy;pause.disabled=cancelling;cancel.hidden=!state;cancel.disabled=cancelling;}
 function wait(ms,signal){return new Promise((resolve,reject)=>{aborted(signal);const stop=()=>{clearTimeout(timer);reject(new DOMException('Upload paused','AbortError'));},timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},ms);signal.addEventListener('abort',stop,{once:true});});}
 async function request(url,options,signal,canRetry=false,label='upload'){
  for(let attempt=0;;attempt++){
   aborted(signal);const partController=new AbortController(),stop=()=>partController.abort();signal.addEventListener('abort',stop,{once:true});let timedOut=false;
   const timer=setTimeout(()=>{timedOut=true;partController.abort();},options.method==='PUT'?5*60*1000:30*1000);let failure;
   try{
    const response=await fetch(url,{...options,signal:partController.signal});let data;try{data=await response.json();}catch{data=null;}
    if(response.ok&&data)return data;
    failure=new Error(data?.error||(response.ok?'The server response could not be confirmed.':'This part could not upload. Resume to continue.'));
    failure.retryable=response.ok||[408,425,429,500,502,503,504].includes(response.status);
    const retryAfter=Number(response.headers?.get('Retry-After'));if(Number.isFinite(retryAfter)&&retryAfter>0)failure.retryAfter=retryAfter*1000;
   }catch(caught){if(signal.aborted)throw caught;failure=caught;if(timedOut){failure=new Error('The connection timed out. Resume to continue.');failure.retryable=true;}else if(caught.name==='TypeError')failure.retryable=true;}
   finally{clearTimeout(timer);signal.removeEventListener('abort',stop);}
   aborted(signal);if(!canRetry||!failure.retryable||attempt>=3||failure.retryAfter>60000)throw failure;
   const delay=Math.max(2000*2**attempt,failure.retryAfter||0);status.textContent=`Connection interrupted. Retrying ${label} in ${Math.ceil(delay/1000)} seconds (${attempt+1} of 3)…`;await wait(delay,signal);
  }
 }
 const api=(action,extra,signal,canRetry=false)=>request('/api/admin/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra})},signal,canRetry,action==='complete'?'upload completion':'upload');
 async function digest(blob){if(!crypto.subtle)throw new Error('This browser cannot verify a resumed file. Use a current browser or start a new upload.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');}
 function progress(){
  const confirmed=Object.keys(state.completed).reduce((sum,part)=>sum+Math.min(state.chunkSize,state.file.size-(Number(part)-1)*state.chunkSize),0);bar.value=Math.round(confirmed/state.file.size*100);
  let text=`${(confirmed/1048576).toFixed(1)} of ${(state.file.size/1048576).toFixed(1)} MB confirmed`;
  if(state.uploadTime>=500&&state.uploadBytes&&confirmed<state.file.size){const speed=state.uploadBytes/(state.uploadTime/1000),seconds=Math.ceil((state.file.size-confirmed)/speed);text+=` · About ${seconds<60?seconds+' sec':Math.ceil(seconds/60)+' min'} remaining`;}
  details.textContent=text;
 }
 async function run(){
  if(busy||!state||cancelling)return;busy=true;pauseCause='';error.hidden=true;controller=new AbortController();controls();
  try{
   aborted(controller.signal);const total=Math.ceil(state.file.size/state.chunkSize),known=Object.entries(state.completed).filter(([,hash])=>!!hash);
   if(!state.verified){for(let n=0;n<known.length;n++){const [part,expected]=known[n],from=(Number(part)-1)*state.chunkSize;status.textContent=`Checking saved part ${n+1} of ${known.length}…`;const actual=await digest(state.file.slice(from,Math.min(from+state.chunkSize,state.file.size)));aborted(controller.signal);if(actual!==expected){const mismatch=new Error('This file differs from the original upload. Select the original file and try again.');mismatch.code='file_mismatch';throw mismatch;}}state.verified=true;}
   progress();
   while(!state.completing&&state.part<=total){
    aborted(controller.signal);const from=(state.part-1)*state.chunkSize,part=state.file.slice(from,Math.min(from+state.chunkSize,state.file.size));
    if(state.completed[state.part]){state.part++;continue;}
    status.textContent=`Uploading part ${state.part} of ${total}…`;const began=Date.now();
    const data=await request(`/api/admin/upload?id=${encodeURIComponent(state.id)}&part=${state.part}`,{method:'PUT',body:part,headers:{'Content-Type':'application/octet-stream'}},controller.signal,true,`part ${state.part}`);
    aborted(controller.signal);state.completed[state.part]=data.sha256||'confirmed';state.uploadBytes+=part.size;state.uploadTime+=Date.now()-began;state.part++;progress();
   }
   status.textContent=state.completing?'Retrying completion of the already uploaded file…':'Finishing upload…';await api('complete',{id:state.id},controller.signal,true);bar.value=100;status.textContent='Upload complete. You can choose this file on a movie or episode.';state=null;input.value='';if(previous)previous.value='';
   const link=document.createElement('a');link.className='text-button';link.href='/admin/media';link.textContent='Refresh media library';status.append(document.createElement('br'),link);
  }catch(e){
   if(e.code==='offline'||pauseCause==='offline'){pauseCause='offline';status.textContent='Offline. Confirmed parts are kept; upload resumes when your connection returns.';}
   else if(e.name==='AbortError'){if(!cancelling)status.textContent='Upload paused. Confirmed parts are kept. Press Resume to continue.';}
   else{if(e.code==='file_mismatch'){state=null;bar.value=0;details.textContent='';}error.textContent=e.message||'Upload failed. Resume to continue.';error.hidden=false;status.textContent='Upload paused.';}
  }finally{
   busy=false;controls();if(pauseCause==='offline'&&!offline()&&state&&!cancelling)void run();
  }
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||state)return;const file=input.files[0];if(!file)return;busy=true;pauseCause='';controller=new AbortController();error.hidden=true;box.hidden=false;bar.value=0;details.textContent='';status.textContent='Starting upload…';controls();
  try{
   if(previous?.value){const data=await request('/api/admin/upload?id='+encodeURIComponent(previous.value),{headers:{Accept:'application/json'},cache:'no-store'},controller.signal,true,'saved upload');if(data.status!=='uploading')throw new Error('This upload is already complete. Refresh the media library.');if(data.size!==file.size||data.name!==file.name||data.kind!==kind.value)throw new Error('Select the same file and file type used for the original upload.');state={id:data.id,chunkSize:data.chunkSize,file,part:1,completed:Object.fromEntries(data.uploadedParts.filter(part=>part.sha256).map(part=>[part.part,part.sha256])),completing:data.completionStarted===true,verified:false,uploadBytes:0,uploadTime:0};}
   else{const data=await api('start',{name:file.name,size:file.size,kind:kind.value,contentType:file.type},controller.signal);state={id:data.id,chunkSize:data.chunkSize,file,part:1,completed:{},verified:true,uploadBytes:0,uploadTime:0};}
  }catch(e){error.textContent=e.code==='offline'?'Reconnect before starting. Your previous uploads remain available.':(!previous?.value&&e.retryable?'Upload creation could not be confirmed. Refresh the media library to check incomplete uploads before starting again.':e.message||'Could not start. Refresh to check incomplete uploads before retrying.');error.hidden=false;status.textContent='Upload did not start.';}
  finally{busy=false;controls();}
  if(state)await run();
 });
 retry.addEventListener('click',run);
 pause.addEventListener('click',()=>{if(state&&busy&&!cancelling){pauseCause='manual';controller.abort();}});
 cancel.addEventListener('click',async()=>{
  if(!state||cancelling)return;cancelling=true;pauseCause='';controls();if(controller)controller.abort();const id=state.id,cancelController=new AbortController();
  try{await api('cancel',{id},cancelController.signal);state=null;bar.value=0;details.textContent='';status.textContent='Upload cancelled.';error.hidden=true;}
  catch(e){error.textContent=e.message||'Could not cancel. You can remove the incomplete file from the media library.';error.hidden=false;}
  finally{cancelling=false;controls();}
 });
 window.addEventListener('offline',()=>{if(state&&busy&&!cancelling){pauseCause='offline';controller.abort();}});
 window.addEventListener('online',()=>{if(state&&pauseCause==='offline'&&!busy&&!cancelling)void run();});
 window.addEventListener('beforeunload',event=>{if(state){event.preventDefault();event.returnValue='';}});
})();
