(() => {
 const menus=[...document.querySelectorAll('details.account-menu')];
 document.addEventListener('click',event=>menus.forEach(menu=>{if(!menu.contains(event.target))menu.open=false}));
 document.addEventListener('keydown',event=>{if(event.key==='Escape')menus.forEach(menu=>{if(menu.open){menu.open=false;menu.querySelector('summary').focus()}})});
 document.querySelectorAll('form[data-api-form]').forEach(form=>{
  if(form.dataset.bound==='yes')return;form.dataset.bound='yes';
  form.addEventListener('submit',async event=>{
   event.preventDefault();const body=new FormData(form),feedback=form.querySelector('[data-form-feedback]'),button=event.submitter;
   if(feedback)feedback.hidden=true;if(button)button.disabled=true;form.setAttribute('aria-busy','true');
   try{const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body});if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Your session may have expired. Sign in and try again.');const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not save. Please retry.');window.location.assign(data.redirect)}
   catch(error){if(feedback){feedback.textContent=error.message||'Could not save. Please retry.';feedback.hidden=false;feedback.focus()}if(button)button.disabled=false;form.removeAttribute('aria-busy')}
  });
 });
})();
