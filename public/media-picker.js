// Bounded, read-only media search. The catalog form owns the eventual save.
(() => {
 const pickers=[];
 const size=bytes=>bytes<1048576?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1048576).toFixed(1)} MB`;
 document.querySelectorAll('[data-media-picker]').forEach(root=>{
  const select=root.querySelector('[data-media-value]'),details=root.querySelector('[data-media-search]'),input=root.querySelector('[data-picker-query]'),search=root.querySelector('[data-picker-search]'),status=root.querySelector('[data-picker-status]'),results=root.querySelector('[data-picker-results]'),pages=root.querySelector('[data-picker-pages]'),previous=root.querySelector('[data-picker-prev]'),next=root.querySelector('[data-picker-next]'),pageLabel=root.querySelector('[data-picker-page]'),form=root.closest('form'),kind=root.dataset.kind;
  if(!select||!details||!input||!search||!status||!results||!pages||!previous||!next||!pageLabel||!['video','poster','subtitle'].includes(kind))return;
  let controller=null,timer=null,generation=0,loaded=false,busy=false,currentPage=1,totalPages=1,query='';
  const show=(message,error=false)=>{status.textContent=message;status.dataset.state=error?'error':'ready';};
  const saving=()=>select.disabled||form?.dataset.saving==='yes';
  function pager(){previous.disabled=busy||currentPage<=1;next.disabled=busy||currentPage>=totalPages;}
  function cancel(){generation++;controller?.abort();controller=null;if(timer!==null)clearTimeout(timer);timer=null;busy=false;details.removeAttribute('aria-busy');pager();}
  pickers.push(cancel);form?.addEventListener('submit',cancel);
  function choose(file){
   if(saving())return;
   for(const option of [...select.querySelectorAll('option[data-picker-extra]')])if(option.value!==file.id)option.remove();
   let option=[...select.options].find(item=>item.value===file.id);
   if(!option){option=document.createElement('option');option.value=file.id;option.textContent=`${file.name} · ${size(file.size)} · ${file.id.slice(-8)}`;option.dataset.pickerExtra='yes';select.append(option);}
   select.value=file.id;select.dispatchEvent(new Event('change',{bubbles:true}));
   show(`Selected: ${file.name}. Save the form to apply this choice.`);select.focus();
  }
  function valid(data){
   const integer=(value,min=0)=>Number.isSafeInteger(value)&&value>=min;
   return data&&data.kind===kind&&integer(data.total)&&integer(data.page,1)&&integer(data.pages,1)&&data.page<=data.pages&&data.pageSize===20&&Array.isArray(data.files)&&data.files.length<=20&&data.files.every(file=>file&&typeof file.id==='string'&&/^[a-zA-Z0-9_.-]{1,80}$/.test(file.id)&&typeof file.name==='string'&&file.kind===kind&&integer(file.size,1));
  }
  function render(data){
   results.replaceChildren();currentPage=data.page;totalPages=data.pages;
   for(const file of data.files){
    const item=document.createElement('li'),info=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('small'),button=document.createElement('button');
    name.textContent=file.name;meta.textContent=`${size(file.size)} · ${file.id.slice(-8)}`;info.append(name,meta);
    button.type='button';button.className='button secondary';button.textContent='Choose';button.setAttribute('aria-label',`Choose ${file.name} (${file.id.slice(-8)})`);button.addEventListener('click',()=>choose(file));
    item.append(info,button);results.append(item);
   }
   pages.hidden=totalPages<=1;pageLabel.textContent=`Page ${currentPage} of ${totalPages}`;
   show(data.total?`${data.total} matching uploads · ${((currentPage-1)*20)+1}–${(currentPage-1)*20+data.files.length}.`:'No matching uploads. Try another filename or clear the search.');
  }
  async function load(page=1,newQuery=false){
   if(saving())return;
   cancel();const requestGeneration=generation;controller=new AbortController();const requestController=controller;
   if(newQuery){query=input.value.trim().slice(0,200);results.replaceChildren();pages.hidden=true;loaded=false;currentPage=1;totalPages=1;}
   busy=true;details.setAttribute('aria-busy','true');pager();show('Searching completed uploads…');
   timer=setTimeout(()=>requestController.abort(),10000);
   try{
    const params=new URLSearchParams({kind,q:query,page:String(page)});
    const response=await fetch('/api/admin/media-picker?'+params,{credentials:'same-origin',headers:{Accept:'application/json'},cache:'no-store',signal:requestController.signal});
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Your sign-in may have expired. Save your work, then sign in again.');
    const data=await response.json();
    if(requestGeneration!==generation)return;
    if(!response.ok)throw new Error(data.error||'Search could not finish. Try again.');
    if(!valid(data))throw new Error('Search results could not be confirmed. Try again.');
    loaded=true;render(data);
   }catch(error){
    if(requestGeneration!==generation)return;
    results.replaceChildren();pages.hidden=true;loaded=false;
    show(error.name==='AbortError'?'Search timed out. Your file choice is kept. Check your connection and search again.':error.message||'Search could not finish. Your file choice is kept.',true);
   }finally{
    if(requestGeneration===generation){if(timer!==null)clearTimeout(timer);timer=null;controller=null;busy=false;details.removeAttribute('aria-busy');pager();}
   }
  }
  details.hidden=false;
  details.addEventListener('toggle',()=>{if(details.open&&!loaded&&!busy)void load(1,true);else if(!details.open&&busy)cancel();});
  search.addEventListener('click',()=>void load(1,true));
  input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void load(1,true);}});
  details.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();cancel();details.open=false;details.querySelector('summary')?.focus();}});
  previous.addEventListener('click',()=>{if(!busy&&currentPage>1)void load(currentPage-1);});
  next.addEventListener('click',()=>{if(!busy&&currentPage<totalPages)void load(currentPage+1);});
 });
 window.addEventListener('pagehide',()=>pickers.forEach(cancel=>cancel()));
})();
