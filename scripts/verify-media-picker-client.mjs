// Behavioral tests for search/selection races with a small DOM model, not browser QA.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source=await readFile(new URL('../public/media-picker.js',import.meta.url),'utf8');
let checks=0;
const check=(value,label)=>{assert.ok(value,label);checks++;},same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const file=(n,kind='video')=>({id:`client-${kind}-${n}`,name:`File ${n} <script>`,kind,size:1048576,content_type:kind==='video'?'video/mp4':kind==='poster'?'image/png':'text/vtt'});
const data=(page=1,kind='video',total=45)=>({kind,q:'',page,pages:Math.max(1,Math.ceil(total/20)),pageSize:20,total,files:Array.from({length:Math.max(0,Math.min(20,total-(page-1)*20))},(_,index)=>file((page-1)*20+index+1,kind))});
async function flush(){for(let n=0;n<12;n++)await Promise.resolve();}
function setup({kinds=['video'],selected='client-video-old',empty=false}={}) {
 class Element {
  constructor(tag='div'){this.tag=tag;this.events=new Map();this.dataset={};this.attributes={};this.children=[];this.disabled=false;this.hidden=false;this.open=false;this.value='';this.textContent='';this.focused=false;this.selectors=new Map();this.parent=null;}
  addEventListener(name,fn){this.events.set(name,[...(this.events.get(name)||[]),fn]);}
  async emit(name,extra={}){const event={prevented:false,preventDefault(){this.prevented=true;},...extra};for(const fn of this.events.get(name)||[])await fn(event);await flush();return event;}
  append(...items){for(const item of items){item.parent=this;this.children.push(item);}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  querySelector(selector){return this.selectors.get(selector)||null;}
  querySelectorAll(selector){if(selector==='option[data-picker-extra]')return this.children.filter(child=>child.tag==='option'&&child.dataset.pickerExtra);return [];}
  get options(){return this.children.filter(child=>child.tag==='option');}
  closest(){return this.form||null;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this);}
  setAttribute(key,value){this.attributes[key]=value;}
  removeAttribute(key){delete this.attributes[key];}
  dispatchEvent(event){this.change=event.type;}
  focus(){this.focused=true;}
  set innerHTML(_value){throw new Error('Untrusted search results must not use innerHTML.');}
 }
 const roots=[],forms=[],nodes=[],calls=[],replies=[],timers=new Map();let timerId=0;
 for(const kind of kinds){
  const root=new Element(),form=new Element('form');root.dataset.kind=kind;root.form=form;
  const labels=['data-media-value','data-media-search','data-picker-query','data-picker-search','data-picker-status','data-picker-results','data-picker-pages','data-picker-prev','data-picker-next','data-picker-page'],elements=Object.fromEntries(labels.map(key=>[key,new Element(key==='data-media-value'?'select':'div')]));
  for(const [key,node] of Object.entries(elements))root.selectors.set(`[${key}]`,node);
  const select=elements['data-media-value'],details=elements['data-media-search'],summary=new Element('summary');details.selectors.set('summary',summary);details.hidden=true;
  const fallback=new Element('option');fallback.value='';select.append(fallback);
  for(let n=1;n<=20;n++){const option=new Element('option');option.value=`client-${kind}-${n}`;select.append(option);}
  if(selected){const option=new Element('option');option.value=kind==='video'?selected:`client-${kind}-old`;option.dataset.pickerExtra='yes';select.append(option);select.value=option.value;}
  roots.push(root);forms.push(form);nodes.push({kind,root,form,select,details,summary,input:elements['data-picker-query'],search:elements['data-picker-search'],status:elements['data-picker-status'],results:elements['data-picker-results'],pages:elements['data-picker-pages'],previous:elements['data-picker-prev'],next:elements['data-picker-next'],pageLabel:elements['data-picker-page']});
 }
 const document={querySelectorAll(){return empty?[]:roots;},createElement:tag=>new Element(tag)},window=new Element();
 function response(body,{ok=true,type='application/json'}={}){return {ok,headers:{get(){return type;}},json:async()=>body};}
 const fetch=async(url,options)=>{calls.push({url,...options});const next=replies.shift();if(typeof next==='function')return await next(options);if(next instanceof Error)throw next;const params=new URL(url,'https://app.test').searchParams;return response(next?.body||data(Number(params.get('page')),params.get('kind')),next?.options);};
 vm.runInNewContext(source,{document,window,fetch,URLSearchParams,AbortController,Event,setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId;},clearTimeout(id){timers.delete(id);}});
 return {nodes,calls,replies,timers,window,response,reply(body,options){replies.push({body,options});},async open(index=0){nodes[index].details.open=true;await nodes[index].details.emit('toggle');},timer(){for(const timer of [...timers.values()])timer.fn();}};
}
const basic=setup(),b=basic.nodes[0];
check(!b.details.hidden&&b.select.value==='client-video-old','Enhancement reveals search without replacing the saved selection.');await basic.open();
same(b.results.children.length,20,'Opening search displays one bounded page.');check(b.status.textContent.includes('45 matching')&&!b.pages.hidden&&!b.next.disabled&&b.previous.disabled,'Count and valid page controls are announced.');
check(basic.calls[0].credentials==='same-origin'&&basic.calls[0].cache==='no-store'&&basic.calls[0].headers.Accept==='application/json','Search is read-only, identity-preserving and uncached.');same(basic.timers.size,0,'A completed read clears its timeout.');
check(b.results.children[0].children[0].children[0].textContent.includes('<script>'),'Filenames render as text, without injected HTML.');
await b.next.emit('click');same(b.results.children.length,20,'Second-page search is bounded.');check(basic.calls[1].url.includes('page=2')&&b.pageLabel.textContent==='Page 2 of 3','Next searches the requested page.');
await b.results.children[0].children[1].emit('click');same(b.select.value,'client-video-21','Choosing an older upload changes only this native form value.');check(b.status.textContent.includes('Save the form')&&b.select.focused&&b.select.change==='change','Selection announces its pending-save status and returns keyboard focus.');same(b.select.options.length,22,'The previous extra option is replaced by one current old choice.');
await b.next.emit('click');same(b.results.children.length,5,'Last-page search returns its remaining files.');check(b.next.disabled&&b.pageLabel.textContent==='Page 3 of 3','Final-page Next is disabled.');
await b.results.children[4].children[1].emit('click');same(b.select.value,'client-video-45','Another older choice replaces the prior choice.');same(b.select.options.length,22,'Repeated choices do not accumulate an unbounded dropdown.');
await b.previous.emit('click');check(basic.calls.at(-1).url.includes('page=2'),'Previous retains search context.');
b.input.value='  100%_special محبت  ';await b.search.emit('click');check(basic.calls.at(-1).url.includes('page=1')&&new URL(basic.calls.at(-1).url,'https://app.test').searchParams.get('q')==='100%_special محبت','New filename search resets to the first page and preserves literal/Unicode text.');
const enter=await b.input.emit('keydown',{key:'Enter'});check(enter.prevented,'Enter searches without submitting the catalog form.');
const empty=setup();empty.reply(data(1,'video',0));await empty.open();check(empty.nodes[0].status.textContent.includes('No matching')&&empty.nodes[0].results.children.length===0&&empty.nodes[0].pages.hidden,'Empty search is explained without removing the old selection.');same(empty.nodes[0].select.value,'client-video-old','No matches preserve the current file.');
for(const [body,options,message] of [[{error:'Staff access expired.'},{ok:false},'Staff access expired.'],[data(),{type:'text/html'},'sign-in'],[{...data(),files:Array.from({length:21},(_,n)=>file(n))},{},'could not be confirmed'],[{...data(),kind:'poster'},{},'could not be confirmed']]) {
 const failed=setup();failed.reply(body,options);await failed.open();const node=failed.nodes[0];check(node.status.dataset.state==='error'&&node.status.textContent.includes(message),'Invalid, denied and sign-in responses give recoverable errors.');same(node.select.value,'client-video-old','Search failures cannot clear the selected upload.');check(!node.details.attributes['aria-busy']&&failed.timers.size===0,'Failed reads release busy state and timers.');await node.search.emit('click');check(node.results.children.length===20&&node.status.dataset.state==='ready','A later explicit retry succeeds.');
}
const network=setup();network.replies.push(new TypeError('Network unavailable'));await network.open();check(network.nodes[0].status.dataset.state==='error'&&network.nodes[0].select.value==='client-video-old','Network errors preserve the native choice.');
const timeout=setup();timeout.replies.push(options=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'})),{once:true})));await timeout.open();check(timeout.nodes[0].details.attributes['aria-busy']==='true'&&timeout.timers.size===1,'An in-flight search is marked busy with one deadline.');timeout.timer();await flush();check(timeout.nodes[0].status.textContent.includes('timed out')&&!timeout.nodes[0].details.attributes['aria-busy']&&timeout.timers.size===0,'Ten-second timeout explains retry and clears its state.');
const race=setup();let finishOld;race.replies.push(()=>new Promise(resolve=>{finishOld=resolve;}));await race.open();race.nodes[0].input.value='new query';race.reply({...data(1,'video',1),files:[file('new')]});await race.nodes[0].search.emit('click');check(race.calls[0].signal.aborted,'A newer filename search aborts the previous read.');finishOld(race.response({...data(1,'video',1),files:[file('stale')]}));await flush();same(race.nodes[0].results.children[0].children[0].children[0].textContent,'File new <script>','A late old result cannot replace newer search results.');
const cancelling=setup();let finishAfterSubmit;cancelling.replies.push(()=>new Promise(resolve=>{finishAfterSubmit=resolve;}));await cancelling.open();await cancelling.nodes[0].form.emit('submit');check(cancelling.calls[0].signal.aborted&&cancelling.timers.size===0,'Form submission cancels a pending media read before saving.');finishAfterSubmit(cancelling.response(data()));await flush();same(cancelling.nodes[0].results.children.length,0,'Late search results cannot change the submitted form.');
const changedQuery=setup();await changedQuery.open();changedQuery.nodes[0].input.value='different search';changedQuery.reply({error:'Temporary search failure.'},{ok:false});await changedQuery.nodes[0].search.emit('click');check(changedQuery.nodes[0].results.children.length===0&&changedQuery.nodes[0].pages.hidden,'A failed new search cannot show or paginate an older query’s results.');same(changedQuery.nodes[0].select.value,'client-video-old','Discarding stale result rows still keeps the saved file choice.');await changedQuery.nodes[0].search.emit('click');check(new URL(changedQuery.calls.at(-1).url,'https://app.test').searchParams.get('q')==='different search'&&changedQuery.nodes[0].pageLabel.textContent==='Page 1 of 3','Explicit retry starts the intended query on its first page.');
const locked=setup();await locked.open();locked.nodes[0].form.dataset.saving='yes';await locked.nodes[0].results.children[3].children[1].emit('click');same(locked.nodes[0].select.value,'client-video-old','A form being saved cannot accept a new selection.');const requests=locked.calls.length;await locked.nodes[0].search.emit('click');same(locked.calls.length,requests,'Saving also blocks new reads from this form.');
const independent=setup({kinds:['video','subtitle']});await independent.open(0);await independent.open(1);await independent.nodes[1].results.children[3].children[1].emit('click');same(independent.nodes[1].select.value,'client-subtitle-4','Subtitle choices use their own picker.');same(independent.nodes[0].select.value,'client-video-old','A subtitle choice cannot replace the video choice.');
const escape=setup();escape.replies.push(options=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error(),{name:'AbortError'})),{once:true})));await escape.open();const escaped=await escape.nodes[0].details.emit('keydown',{key:'Escape'});check(escaped.prevented&&!escape.nodes[0].details.open&&escape.nodes[0].summary.focused&&escape.calls[0].signal.aborted,'Escape closes search, returns summary focus and releases the pending read.');same(escape.timers.size,0,'Escape clears its timer.');
const leaving=setup();leaving.replies.push(options=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error(),{name:'AbortError'})),{once:true})));await leaving.open();await leaving.window.emit('pagehide');check(leaving.calls[0].signal.aborted&&leaving.timers.size===0,'Leaving the page aborts the search and clears its timer.');same(leaving.nodes[0].select.value,'client-video-old','Leaving a search does not erase the native choice.');
const closing=setup();closing.replies.push(options=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error(),{name:'AbortError'})),{once:true})));await closing.open();closing.nodes[0].details.open=false;await closing.nodes[0].details.emit('toggle');check(closing.calls[0].signal.aborted&&closing.timers.size===0,'Closing the details cancels a pending read.');
const ordinary=setup({empty:true});same(ordinary.calls.length,0,'Admin pages without a picker do not start media requests.');
console.log(`PASS: ${checks} media picker controller checks (bounded choices, search/page races, form-save protection, escaping, timeout/retry, independent fields and departure cleanup).`);
