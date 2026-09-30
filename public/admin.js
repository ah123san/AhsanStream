(() => {
 document.querySelectorAll('form[data-api-form]').forEach(form=>{
  if(form.dataset.bound==='yes')return;form.dataset.bound='yes';
  form.addEventListener('submit',async event=>{
   event.preventDefault();const feedback=form.querySelector('[data-form-feedback]'),button=event.submitter,body=new FormData(form);
   feedback.hidden=true;if(button)button.disabled=true;
   try{const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not save. Please retry.');window.location.assign(data.redirect)}
   catch(error){feedback.textContent=error.message||'Could not save. Please retry.';feedback.hidden=false;feedback.focus();if(button)button.disabled=false}
  });
 });
 const form=document.getElementById('upload-form');if(!form)return;
 const kind=document.getElementById('upload-kind'),input=document.getElementById('upload-file'),start=document.getElementById('start-upload'),retry=document.getElementById('retry-upload'),cancel=document.getElementById('cancel-upload'),box=document.getElementById('upload-progress'),bar=box.querySelector('progress'),status=document.getElementById('upload-status'),error=document.getElementById('upload-error');
 let state=null,busy=false,controller=null,cancelling=false;
 const accept={video:'video/mp4,.mp4',poster:'image/jpeg,image/png,image/webp',subtitle:'.vtt,text/vtt'};
 kind.addEventListener('change',()=>{input.accept=accept[kind.value];input.value=''});
 async function api(action,extra,signal){const response=await fetch('/api/admin/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra}),signal});const data=await response.json();if(!response.ok)throw new Error(data.error||'Upload failed. Please retry.');return data}
 function controls(){start.disabled=busy||!!state;kind.disabled=busy||!!state;input.disabled=busy||!!state;retry.hidden=!state||busy;cancel.hidden=!state;cancel.disabled=cancelling;}
 async function run(){
  if(busy||!state||cancelling)return;busy=true;error.hidden=true;controller=new AbortController();controls();
  try{
   const total=Math.ceil(state.file.size/state.chunkSize);
   while(state.part<=total){const from=(state.part-1)*state.chunkSize,part=state.file.slice(from,Math.min(from+state.chunkSize,state.file.size));status.textContent=`Uploading part ${state.part} of ${total}…`;
    const response=await fetch(`/api/admin/upload?id=${encodeURIComponent(state.id)}&part=${state.part}`,{method:'PUT',body:part,headers:{'Content-Type':'application/octet-stream'},signal:controller.signal});const data=await response.json();if(!response.ok)throw new Error(data.error||'This part could not upload. Retry to continue.');bar.value=Math.round(Math.min(from+state.chunkSize,state.file.size)/state.file.size*100);state.part++;
   }
   status.textContent='Finishing upload…';await api('complete',{id:state.id},controller.signal);bar.value=100;status.textContent='Upload complete. You can choose this file on a movie or episode.';state=null;input.value='';
   const link=document.createElement('a');link.className='text-button';link.href='/admin/media';link.textContent='Refresh media library';status.append(document.createElement('br'),link);
  }catch(e){if(e.name!=='AbortError'){error.textContent=e.message||'Upload failed. Retry to continue.';error.hidden=false;status.textContent='Upload paused.'}}
  finally{busy=false;controls()}
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||state)return;const file=input.files[0];if(!file)return;busy=true;error.hidden=true;box.hidden=false;bar.value=0;status.textContent='Starting upload…';controls();
  try{const data=await api('start',{name:file.name,size:file.size,kind:kind.value,contentType:file.type});state={id:data.id,chunkSize:data.chunkSize,file,part:1};}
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
