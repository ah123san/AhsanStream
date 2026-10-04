(() => {
 const root=document.documentElement;
 const copy=(en,ur)=>root.lang==='ur-Latn'?ur:en;
 const menus=[...document.querySelectorAll('details.account-menu')];
 document.addEventListener('click',event=>menus.forEach(menu=>{if(!menu.contains(event.target))menu.open=false}));
 document.addEventListener('keydown',event=>{if(event.key==='Escape')menus.forEach(menu=>{if(menu.open){menu.open=false;menu.querySelector('summary').focus()}})});
 function applyPreferences(section,p){
  // Apply only the confirmed section, so simultaneous saves cannot revert another section.
  if(section==='display'){
   const languageChanged=root.lang!==p.language;
   root.dataset.theme=p.theme;root.dataset.textSize=p.textSize;root.dataset.contrast=p.contrast;
   root.dataset.cardSize=p.cardSize;root.dataset.reduceMotion=p.reduceMotion?'yes':'no';
   root.lang=p.language;
   return languageChanged;
  }
  if(section==='playback')root.dataset.subtitleSize=p.subtitleSize;
  return false;
 }
 function navigate(path){
  const destination=new URL(path,window.location.href);
  if(destination.origin!==window.location.origin)throw new Error(copy('Could not open the saved page.','Saved page nahi khul saka.'));
  // A fragment-only navigation does not re-render server content.
  if(destination.pathname===window.location.pathname&&destination.search===window.location.search){
   window.history.replaceState(null,'',destination.href);window.location.reload();
  }else window.location.assign(destination.href);
 }
 document.querySelectorAll('form[data-api-form]').forEach(form=>{
  if(form.dataset.bound==='yes')return;form.dataset.bound='yes';
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(form.dataset.saving==='yes')return;
   const body=new FormData(form),feedback=form.querySelector('[data-form-feedback]'),button=event.submitter||form.querySelector('button[type="submit"]');
   const controls=[...form.querySelectorAll('input,select,textarea,button')].map(control=>[control,control.disabled]);
   const label=button?.innerHTML,controller=new AbortController(),removingHistory=form.dataset.formOperation==='remove-history',removingList=form.dataset.formOperation==='remove-list',removing=removingHistory||removingList,sendingSupport=form.dataset.formOperation==='send-support';let languageChanged=false;
   const show=(state,message)=>{if(feedback){feedback.dataset.state=state;feedback.textContent=message;feedback.hidden=false}};
   form.dataset.saving='yes';form.setAttribute('aria-busy','true');controls.forEach(([control])=>{control.disabled=true});
   if(button)button.textContent=removing?copy('Removing…','Hataya ja raha hai…'):sendingSupport?copy('Sending…','Bheja ja raha hai…'):copy('Saving…','Save ho raha hai…');
   show('saving',removingHistory?copy('Removing this history entry…','Ye history entry hatayi ja rahi hai…'):removingList?copy('Removing this title from your list…','Ye title aap ki list se hataya ja raha hai…'):sendingSupport?copy('Sending your message…','Aap ka paigham bheja ja raha hai…'):copy('Saving your changes…','Aap ki tabdeeliyan save ho rahi hain…'));
   const slowTimer=setTimeout(()=>show('saving',removingHistory?copy('Still removing. Please wait…','Entry hatayi ja rahi hai. Thora intezar karein…'):removingList?copy('Still removing. Please wait…','Title hataya ja raha hai. Thora intezar karein…'):sendingSupport?copy('Still sending. Please wait…','Paigham bheja ja raha hai. Thora intezar karein…'):copy('Still saving. Please wait…','Save ho raha hai. Thora intezar karein…')),4000);
   const timeout=setTimeout(()=>controller.abort(),20000);
   try{
    const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body,credentials:'same-origin',cache:'no-store',signal:controller.signal});
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error(copy('Your sign-in may have expired. Please sign in and try again.','Sign-in expire ho sakta hai. Dobara sign in karke try karein.'));
    const data=await response.json();if(!response.ok)throw new Error(data.error||copy('Could not save. Please try again.','Save nahi ho saka. Dobara try karein.'));
    if(data.saved===true&&['display','playback','privacy','genres'].includes(data.section)&&data.preferences){
     languageChanged=applyPreferences(data.section,data.preferences);
     show('success',copy('Settings saved.','Settings save ho gayi.'));
    }else navigate(data.redirect);
   }catch(error){
    show('error',error.name==='AbortError'?(removing?copy('Removal confirmation did not arrive. Check your connection and try again.',removingHistory?'Entry hatne ki confirmation nahi aa saki. Internet check karke dobara try karein.':'Title hatne ki confirmation nahi aa saki. Internet check karke dobara try karein.'):sendingSupport?copy('Message confirmation did not arrive. Check the conversation before retrying this message.','Paigham ki confirmation nahi aa saki. Dobara bhejne se pehle conversation check karein.'):copy('Save confirmation did not arrive. Check your connection and try saving again.','Save ki confirmation nahi aa saki. Internet check karke dobara save karein.')):error.message||copy('Could not save. Please try again.','Save nahi ho saka. Dobara try karein.'));
    feedback?.focus();
   }finally{
    clearTimeout(slowTimer);clearTimeout(timeout);
    controls.forEach(([control,disabled])=>{control.disabled=disabled});if(button&&label!==undefined)button.innerHTML=label;
    delete form.dataset.saving;form.removeAttribute('aria-busy');
   }
   // Language changes need translated server text; refresh automatically after the save succeeds.
   if(languageChanged)window.location.reload();
  });
 });
})();
