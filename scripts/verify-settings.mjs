// Regression checks for save feedback, repeated saves and appearance updates.
// Uses a small DOM model, not a browser or a real signed-in production account.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const source=process.argv.includes('--baseline')?execFileSync('git',['show','HEAD:public/site.js'],{encoding:'utf8'}):readFileSync(new URL('../public/site.js',import.meta.url),'utf8');
let checks=0;
function check(value,message){assert.ok(value,message);checks++;}
const display={language:'en',theme:'light',textSize:'large',contrast:'high',cardSize:'compact',reduceMotion:true};
function setup({href='https://app.test/settings?notice=saved#display',lang='en'}={}){
 const root={lang,dataset:{theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable',reduceMotion:'no',subtitleSize:'standard'}},timers=new Map(),requests=[],replies=[],navigation=[],forms=[];let timerId=0,reloads=0;
 class Control{
  constructor(name,value,disabled=false){this.name=name;this.value=value;this.disabled=disabled;this.innerHTML='Save settings';this.textContent='Save settings';}
 }
 function addForm(section='display',action='/api/account/preferences'){
  const feedback={dataset:{},hidden:true,textContent:'',focused:false,focus(){this.focused=true}},button=new Control('submit',''),field=new Control('theme','light'),originallyDisabled=new Control('unchanged','preserve',true),controls=[new Control('section',section),field,button,originallyDisabled];
  const form={action:'https://app.test'+action,dataset:{},attributes:{},controls,feedback,button,field,originallyDisabled,handler:null,querySelector(selector){return selector==='[data-form-feedback]'?feedback:button},querySelectorAll(){return controls},setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]},addEventListener(type,fn){if(type==='submit')this.handler=fn}};
  forms.push(form);return form;
 }
 const f=addForm(),p=addForm('playback'),privacy=addForm('privacy');
 const document={documentElement:root,querySelectorAll(selector){return selector==='form[data-api-form]'?forms:[]},addEventListener(){}};
 const location={get href(){return href},get origin(){return new URL(href).origin},get pathname(){return new URL(href).pathname},get search(){return new URL(href).search},assign(url){navigation.push(url)},reload(){reloads++}};
 const window={location,history:{replaceState(_state,_title,url){href=url}}};
 class FormData{constructor(form){this.values=Object.fromEntries(form.controls.filter(c=>!c.disabled).map(c=>[c.name,c.value]));}}
 function response(data,ok=true){return {ok,headers:{get(){return 'application/json'}},json:async()=>data}}
 const context={document,window,URL,FormData,AbortController,setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId},clearTimeout(id){timers.delete(id)},fetch:async(url,options)=>{requests.push({url,options});const reply=replies.shift();return typeof reply==='function'?await reply(options):response(reply?.data??{saved:true,section:'display',preferences:display,redirect:'/settings?notice=saved#display'},reply?.ok??true)}};
 vm.runInNewContext(source,context);
 return {root,f,p,privacy,timers,requests,replies,navigation,location,get reloads(){return reloads},reply(data,ok=true){replies.push({data,ok})},submit(form=f,useSubmitter=true){return form.handler({preventDefault(){},submitter:useSubmitter?form.button:null})},timer(ms){for(const item of [...timers.values()])if(item.ms===ms)item.fn()}};
}
const a=setup();await a.submit();
check(a.root.dataset.theme==='light','Appearance applies after the confirmed save without F5');
check(a.root.dataset.textSize==='large'&&a.root.dataset.contrast==='high'&&a.root.dataset.cardSize==='compact'&&a.root.dataset.reduceMotion==='yes','Display settings apply together');
check(a.reloads===0&&a.navigation.length===0,'Appearance saves do not navigate or reload the entire page');
check(a.f.feedback.dataset.state==='success'&&!a.f.feedback.hidden&&a.f.feedback.textContent==='Settings saved.','Successful save is announced immediately');
check(!a.f.button.disabled&&a.f.button.innerHTML==='Save settings'&&!a.f.dataset.saving&&!a.f.attributes['aria-busy'],'Save button and busy state reset');
check(a.f.originallyDisabled.disabled,'Pre-disabled controls remain disabled');
check(a.requests[0].options.body.values.theme==='light','Form values are captured before controls are disabled');
check(a.requests[0].options.credentials==='same-origin'&&a.requests[0].options.cache==='no-store','Save keeps same-origin identity and avoids cached responses');
check(a.timers.size===0,'Completed save clears pending/timeout timers');
a.f.field.value='dark';a.reply({saved:true,section:'display',preferences:{...display,theme:'dark'},redirect:'/settings?notice=saved#display'});await a.submit();
check(a.root.dataset.theme==='dark'&&a.requests.length===2&&!a.f.button.disabled,'Second save of the same section works on the same URL');
a.reply({saved:true,section:'playback',preferences:{subtitleSize:'large',theme:'light'}});await a.submit(a.p,false);
check(a.root.dataset.subtitleSize==='large'&&a.root.dataset.theme==='dark','Playback response cannot revert appearance; Enter submission works');
a.reply({saved:true,section:'privacy',preferences:{historyEnabled:false}});await a.submit(a.privacy);
check(a.privacy.feedback.dataset.state==='success'&&a.reloads===0,'Other sections save in place');
// Response order across sections cannot revert a more recent display save.
let finishPlayback;a.replies.push(()=>new Promise(resolve=>{finishPlayback=resolve}));const playbackSave=a.submit(a.p);
a.reply({saved:true,section:'display',preferences:{...display,theme:'system'}});await a.submit();
finishPlayback({ok:true,headers:{get:()=> 'application/json'},json:async()=>({saved:true,section:'playback',preferences:{subtitleSize:'standard',theme:'dark'}})});await playbackSave;
check(a.root.dataset.theme==='system'&&a.root.dataset.subtitleSize==='standard','Out-of-order responses keep section changes independent');
const b=setup();let finish;b.replies.push(()=>new Promise(resolve=>{finish=resolve}));const pending=b.submit();
check(b.f.button.disabled&&b.f.field.disabled&&b.f.attributes['aria-busy']==='true'&&b.f.feedback.textContent.includes('Saving'),'Pending request gives immediate feedback and disables only its form');
await b.submit();check(b.requests.length===1,'Repeated clicks do not send duplicate pending saves');
b.timer(4000);check(b.f.feedback.textContent.includes('Still saving'),'Slow connection gives continuing feedback');
finish({ok:true,headers:{get:()=> 'application/json'},json:async()=>({saved:true,section:'display',preferences:display})});await pending;
check(b.f.feedback.dataset.state==='success'&&!b.f.button.disabled&&b.timers.size===0,'Delayed successful request finishes without a manual refresh');
const c=setup();c.reply({error:'Invalid setting.'},false);await c.submit();
check(c.f.feedback.dataset.state==='error'&&c.f.feedback.focused&&!c.f.button.disabled,'Validation error is visible and allows retry');
check(c.root.dataset.theme==='dark'&&c.f.field.value==='light','Failed save does not claim success or erase input');await c.submit();
check(c.root.dataset.theme==='light'&&c.f.feedback.dataset.state==='success','Retry after error succeeds');
const d=setup();d.replies.push(options=>new Promise((_resolve,reject)=>{options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'})))}));const blocked=d.submit();d.timer(20000);await blocked;
check(d.f.feedback.dataset.state==='error'&&d.f.feedback.textContent.includes('confirmation did not arrive')&&!d.f.button.disabled&&!d.f.attributes['aria-busy'],'Timeout reports unconfirmed status and restores controls');
check(d.root.dataset.theme==='dark'&&d.timers.size===0,'Timeout does not apply unconfirmed settings or leave timers running');
const staleEditor=setup({href:'https://app.test/admin/title-1'});staleEditor.f.action='https://app.test/api/admin/catalog';staleEditor.f.field.name='title';staleEditor.f.field.value='My unsaved title';
const savedVersion={name:'editor_version',value:'a'.repeat(64),disabled:false};staleEditor.f.controls.push(savedVersion);
const conflictMessage='This record changed since you opened it. Your changes were not saved. Keep a copy of your edits, then refresh and review the latest version.';
staleEditor.reply({error:conflictMessage},false);await staleEditor.submit();
check(staleEditor.f.feedback.dataset.state==='error'&&staleEditor.f.feedback.focused&&staleEditor.f.feedback.textContent===conflictMessage,'Catalog conflicts show and focus the complete recovery message');
check(staleEditor.f.field.value==='My unsaved title'&&savedVersion.value==='a'.repeat(64),'A rejected catalog save retains edits and the original comparison token');
check(staleEditor.navigation.length===0&&staleEditor.reloads===0&&staleEditor.requests.length===1,'A catalog conflict cannot reload, navigate or silently retry the stale form');
check(!staleEditor.f.button.disabled&&!staleEditor.f.field.disabled&&!savedVersion.disabled&&!staleEditor.f.dataset.saving&&staleEditor.timers.size===0,'A catalog conflict restores controls and clears busy timers');
const e=setup();e.reply({saved:true,section:'display',preferences:{...display,language:'ur-Latn'}});await e.submit();
check(e.root.lang==='ur-Latn'&&e.reloads===1&&e.navigation.length===0,'Language change triggers one automatic refresh for translated server text');
const f=setup({lang:'ur-Latn'});f.reply({saved:true,section:'display',preferences:{...display,language:'ur-Latn'}});await f.submit();
check(f.f.feedback.textContent==='Settings save ho gayi.'&&f.reloads===0,'Same-language settings save without reload in Roman Urdu');
const g=setup();g.reply({redirect:'/settings?notice=saved#display'});await g.submit();
check(g.reloads===1&&g.navigation.length===0&&!g.f.button.disabled,'Fragment-only fallback forces fresh server content instead of leaving a busy form');
const h=setup();h.reply({redirect:'/profile?notice=saved'});await h.submit();check(h.navigation[0]==='https://app.test/profile?notice=saved','Other form redirects still navigate normally');
const i=setup();i.reply({redirect:'https://outside.example/'});await i.submit();check(i.navigation.length===0&&i.f.feedback.dataset.state==='error','Saved-form redirects cannot leave the Site');
const remove=setup({href:'https://app.test/profile/history?filter=finished&page=2'});remove.f.dataset.formOperation='remove-history';let finishRemoval;remove.replies.push(()=>new Promise(resolve=>{finishRemoval=resolve}));const removing=remove.submit();check(remove.f.button.textContent==='Removing…'&&remove.f.feedback.textContent.includes('history entry'),'History removal gives action-specific feedback');remove.timer(4000);check(remove.f.feedback.textContent.includes('Still removing'),'Slow history removal has useful continuing feedback');finishRemoval({ok:true,headers:{get:()=> 'application/json'},json:async()=>({redirect:'/profile/history?filter=finished&page=2&notice=removed'})});await removing;check(remove.navigation[0]==='https://app.test/profile/history?filter=finished&page=2&notice=removed','Confirmed removal navigates to its filtered page');
const removalTimeout=setup({lang:'ur-Latn'});removalTimeout.f.dataset.formOperation='remove-history';removalTimeout.replies.push(options=>new Promise((_resolve,reject)=>{options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'})))}));const removingSlowly=removalTimeout.submit();check(removalTimeout.f.feedback.textContent.includes('history entry hatayi'),'Roman Urdu removal feedback describes the action');removalTimeout.timer(20000);await removingSlowly;check(removalTimeout.f.feedback.textContent.includes('Entry hatne ki confirmation')&&!removalTimeout.f.button.disabled,'Removal timeout is distinguished from a settings save and allows retry');

for(const language of ['en','ur-Latn']){
 const support=setup({href:'https://app.test/support/ticket-1',lang:language});support.f.dataset.formOperation='send-support';support.f.action='https://app.test/api/support';support.f.field.name='message';support.f.field.value='My unsent private reply';
 const requestId=new support.f.field.constructor('request_id','abc00000-0000-4000-8000-000000000001');support.f.controls.push(requestId);
 support.replies.push(options=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'})))));
 const pending=support.submit();
 check(support.f.button.textContent===(language==='en'?'Sending…':'Bheja ja raha hai…'),'Support send uses action-specific pending feedback.');
 check(support.f.feedback.textContent===(language==='en'?'Sending your message…':'Aap ka paigham bheja ja raha hai…'),'Support feedback follows the current language.');
 support.timer(4000);check(support.f.feedback.textContent===(language==='en'?'Still sending. Please wait…':'Paigham bheja ja raha hai. Thora intezar karein…'),'Slow support sends retain continuing feedback.');
 support.timer(20000);await pending;
 check(support.f.feedback.textContent.includes(language==='en'?'Check the conversation before retrying':'conversation check karein'),'An unconfirmed send asks the viewer to check the conversation.');
 check(requestId.value==='abc00000-0000-4000-8000-000000000001'&&support.f.field.value==='My unsent private reply'&&!requestId.disabled&&!support.f.field.disabled,'Timeout retains the reply, retry ID and usable controls.');
 check(support.requests[0].options.body.values.request_id===requestId.value&&support.navigation.length===0&&support.reloads===0,'A timeout sends the stable ID and does not silently navigate/reload.');
 support.reply({redirect:'/support/ticket-1?notice=sent'});await support.submit();
 check(support.requests[1].options.body.values.request_id===requestId.value,'Explicit retry retains the original server retry identifier.');
 check(support.navigation[0]==='https://app.test/support/ticket-1?notice=sent'&&support.timers.size===0,'A confirmed retry opens the saved conversation and clears timers.');
}

for(const language of ['en','ur-Latn']){
 const list=setup({href:'https://app.test/library?q=A%25_&type=movie&sort=year&page=2',lang:language});list.f.dataset.formOperation='remove-list';list.f.action='https://app.test/api/library';list.f.field.name='title_id';list.f.field.value='saved-title-1';
 list.replies.push(options=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'})))));
 const pending=list.submit();
 check(list.f.feedback.textContent===(language==='en'?'Removing this title from your list…':'Ye title aap ki list se hataya ja raha hai…')&&list.f.button.disabled,'Saved-list removal describes the action and prevents a second pending submit.');
 await list.submit();check(list.requests.length===1,'Repeated pending removal cannot produce extra requests.');
 list.timer(4000);check(list.f.feedback.textContent.includes(language==='en'?'Still removing':'Title hataya ja raha hai'),'Slow saved-list removal has continuing feedback.');
 list.timer(20000);await pending;
 check(list.f.feedback.textContent.includes(language==='en'?'Removal confirmation':'Title hatne ki confirmation')&&!list.f.button.disabled&&list.f.originallyDisabled.disabled,'Unconfirmed removal retains original disabled state and allows explicit retry.');
 check(list.f.field.value==='saved-title-1'&&list.navigation.length===0&&list.reloads===0,'A timeout retains the selected ID without unconfirmed navigation.');
 list.reply({redirect:'/library?q=A%25_&type=movie&sort=year&page=2'});await list.submit();
 check(list.location.href==='https://app.test/library?q=A%25_&type=movie&sort=year&page=2'&&list.reloads===1&&list.navigation.length===0&&list.timers.size===0,'Confirmed removal refreshes the same filtered list instead of leaving stale server content.');
 list.reply({redirect:'/library?q=A%25_&type=movie&sort=year&page=1'});await list.submit();
 check(list.navigation[0]==='https://app.test/library?q=A%25_&type=movie&sort=year&page=1','A confirmed clamped-page destination retains the remaining filters.');
}
console.log('PASS: '+checks+' settings/form checks (repeat saves, display, privacy, conflicts, support/list operations, language and redirects).');
