(() => {
 // Standard forms use the shared settings-save enhancement in site.js.
 const form=document.getElementById('upload-form');if(!form)return;
 const kind=document.getElementById('upload-kind'),input=document.getElementById('upload-file'),start=document.getElementById('start-upload'),retry=document.getElementById('retry-upload'),cancel=document.getElementById('cancel-upload'),box=document.getElementById('upload-progress'),bar=box.querySelector('progress'),status=document.getElementById('upload-status'),error=document.getElementById('upload-error');
 const previous=document.getElementById('resume-upload');
 let state=null,busy=false,controller=null,cancelling=false;
 const accept={video:'video/mp4,.mp4',poster:'image/jpeg,image/png,image/webp',subtitle:'.vtt,text/vtt'};
 kind.addEventListener('change',()=>{input.accept=accept[kind.value];input.value=''});
 previous?.addEventListener('change',()=>{const option=previous.selectedOptions[0];if(option?.dataset.kind){kind.value=option.dataset.kind;input.accept=accept[kind.value];input.value=''}});
 async function api(action,extra,signal){const response=await fetch('/api/admin/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra}),signal});const data=await response.json();if(!response.ok)throw new Error(data.error||'Upload failed. Please retry.');return data}
 function controls(){start.disabled=busy||!!state;kind.disabled=busy||!!state;input.disabled=busy||!!state;if(previous)previous.disabled=busy||!!state;retry.hidden=!state||busy;cancel.hidden=!state;cancel.disabled=cancelling;}
 async function digest(blob){if(!crypto.subtle)throw new Error('This browser cannot verify a resumed file. Use a current browser or start a new upload.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('')}
 function aborted(){if(cancelling||controller.signal.aborted)throw new DOMException('Upload cancelled','AbortError')}
 async function run(){
  if(busy||!state||cancelling)return;busy=true;error.hidden=true;controller=new AbortController();controls();
  try{
   const total=Math.ceil(state.file.size/state.chunkSize),known=Object.entries(state.completed||{}).filter(([,hash])=>!!hash);
   if(!state.verified){for(let n=0;n<known.length;n++){const [part,expected]=known[n],from=(Number(part)-1)*state.chunkSize;status.textContent=`Checking saved part ${n+1} of ${known.length}…`;const actual=await digest(state.file.slice(from,Math.min(from+state.chunkSize,state.file.size)));aborted();if(actual!==expected){const mismatch=new Error('This file differs from the original upload. Select the original file and try again.');mismatch.code='file_mismatch';throw mismatch;}}state.verified=true;}
   while(state.part<=total){const from=(state.part-1)*state.chunkSize,part=state.file.slice(from,Math.min(from+state.chunkSize,state.file.size));status.textContent=`Uploading part ${state.part} of ${total}…`;
    aborted();if(state.completed?.[state.part]){bar.value=Math.round(Math.min(from+state.chunkSize,state.file.size)/state.file.size*100);state.part++;continue;}
    const response=await fetch(`/api/admin/upload?id=${encodeURIComponent(state.id)}&part=${state.part}`,{method:'PUT',body:part,headers:{'Content-Type':'application/octet-stream'},signal:controller.signal});const data=await response.json();if(!response.ok)throw new Error(data.error||'This part could not upload. Retry to continue.');bar.value=Math.round(Math.min(from+state.chunkSize,state.file.size)/state.file.size*100);state.part++;
   }
   status.textContent='Finishing upload…';await api('complete',{id:state.id},controller.signal);bar.value=100;status.textContent='Upload complete. You can choose this file on a movie or episode.';state=null;input.value='';if(previous)previous.value='';
   const link=document.createElement('a');link.className='text-button';link.href='/admin/media';link.textContent='Refresh media library';status.append(document.createElement('br'),link);
  }catch(e){if(e.name!=='AbortError'){if(e.code==='file_mismatch')state=null;error.textContent=e.message||'Upload failed. Retry to continue.';error.hidden=false;status.textContent='Upload paused.'}}
  finally{busy=false;controls()}
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||state)return;const file=input.files[0];if(!file)return;busy=true;error.hidden=true;box.hidden=false;bar.value=0;status.textContent='Starting upload…';controls();
  try{
   if(previous?.value){const response=await fetch('/api/admin/upload?id='+encodeURIComponent(previous.value),{headers:{Accept:'application/json'},cache:'no-store'}),data=await response.json();if(!response.ok)throw new Error(data.error||'The previous upload could not load.');if(data.status!=='uploading')throw new Error('This upload is already complete. Refresh the media library.');if(data.size!==file.size||data.name!==file.name||data.kind!==kind.value)throw new Error('Select the same file and file type used for the original upload.');state={id:data.id,chunkSize:data.chunkSize,file,part:1,completed:Object.fromEntries(data.uploadedParts.map(part=>[part.part,part.sha256])),verified:false};}
   else{const data=await api('start',{name:file.name,size:file.size,kind:kind.value,contentType:file.type});state={id:data.id,chunkSize:data.chunkSize,file,part:1,completed:{},verified:true};}
  }
  catch(e){error.textContent=e.message||'Could not start upload.';error.hidden=false;status.textContent='Upload did not start.'}
  finally{busy=false;controls()}
  if(state)await run();
 });
 retry.addEventListener('click',run);
 cancel.addEventListener('click',async()=>{
  if(!state||cancelling)return;cancelling=true;controls();if(controller)controller.abort();const id=state.id;
  try{await api('cancel',{id});state=null;bar.value=0;status.textContent='Upload cancelled.';error.hidden=true}
  catch(e){error.textContent=e.message||'Could not cancel. You can remove the incomplete file from the media library.';error.hidden=false}
  finally{cancelling=false;controls()}
 });
 window.addEventListener('beforeunload',event=>{if(state){event.preventDefault();event.returnValue=''}});
})();
