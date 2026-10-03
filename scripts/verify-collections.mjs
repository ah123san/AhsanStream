// HTTP verification of collection boundaries using new disposable local state.
// No live URL, user data file or existing database path is accepted.
import assert from 'node:assert/strict';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';

if(process.argv.length!==2)throw new Error('Collection verification accepts no target, backup or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':`collection-fixture-${id}`,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','collection-viewer@example.test'),OTHER=identity('other','collection-other@example.test');
const source=await readFile(path.join(projectRoot,'lib/catalog.ts'),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {films:samples}=await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-collections-'));
let runtime,db,checks=0,report;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};

async function request(route,{user=null,method='GET',data,native=false}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');
 assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};
 if(method!=='GET'){headers.Origin=origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const html=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,html,json:()=>JSON.parse(html)};
}
async function get(route,user=null){const result=await request(route,{user});same(result.status,200,route);return result.html;}
async function form(route,data,user=OWNER,native=false){const result=await request(route,{user,method:'POST',data,native});same(result.status,native?303:200,route);return result;}
const cardIds=html=>[...html.matchAll(/<a\b([^>]+)>/g)].filter(match=>/class="[^"]*\bfilm-card\b/.test(match[1])).map(match=>match[1].match(/href="\/title\/([^"]+)"/)[1]);
const catalog=html=>{const match=html.match(/<section class="catalog-section[^"]*"[^>]*>([\s\S]*?)<\/section>/);assert.ok(match,'Catalog section must render.');return match[1];};
const resumeLinks=html=>[...html.matchAll(/<a\b([^>]+)>/g)].filter(match=>/class="[^"]*\bcontinue-card\b/.test(match[1])).map(match=>match[1].match(/href="([^"]+)"/)[1]);
const picks=html=>[...html.matchAll(/<section class="home-personal"[^>]*>([\s\S]*?)<\/section>/g)].flatMap(match=>cardIds(match[1]));
const historyIds=html=>[...html.matchAll(/<article class="history-row panel">([\s\S]*?)<\/article>/g)].map(match=>{
 const input=name=>match[1].match(new RegExp(`name="${name}" value="([^"]*)"`))[1];return input('title_id')+'|'+input('episode_id');
});

const titles=Array.from({length:72},(_,index)=>({
 id:`collection-title-${String(index).padStart(3,'0')}`,title:({10:'Éclair',12:'Ångström',14:'İstanbul',16:'ΠΡΌΟΔΟΣ',18:'漢字',20:'한글',22:'A%_literal'})[index]||`Catalog item ${String(index).padStart(2,'0')}`,
 type:[5,25,45].includes(index)?'series':'movie',year:[2008,2010,2026,2027][index%4],genres:['Fixture',index%2?'Odd':'Even',...(index%2?[]:['Escaped & <Genre>'])],
 description:`Description needle_${String(index).padStart(2,'0')} and shared phrase.`,status:'published',updated:2000000000+index
}));
const published=[...titles].reverse();
function expected(query,includeSamples=true){
 const q=(query.q||'').trim().toLowerCase(),genre=query.genre||'All genres',type=query.type||'all';
 const result=[...published,...(includeSamples?samples:[])].filter(film=>(type==='all'||film.type===type)&&(genre==='All genres'||film.genres.includes(genre))&&`${film.title} ${film.genres.join(' ')} ${film.description}`.toLowerCase().includes(q));
 if(query.sort==='az')result.sort((a,b)=>a.title.localeCompare(b.title));
 if(query.sort==='year')result.sort((a,b)=>b.year-a.year);
 return result;
}
async function verifyHome(query={},includeSamples=true,user=null){
 const matches=expected(query,includeSamples),pages=Math.max(1,Math.ceil(matches.length/24)),page=Math.min(Math.max(1,Math.min(10000,Math.floor(Number(query.page)||1))),pages);
 const params=new URLSearchParams(query),html=await get(params.size?'/?'+params:'/',user),section=catalog(html);
 same(cardIds(section),matches.slice((page-1)*24,page*24).map(film=>film.id),'The page must contain exactly the expected titles.');
 same(Number(section.match(/class="catalog-title"[^>]*>[\s\S]*?<span>(\d+)<\/span>/)[1]),matches.length,'The total includes all matching pages.');
 if(pages>1)check(section.includes(`Page ${page} / ${pages}`),'Page labels must clamp to the available range.');
 check(!html.includes('Private draft secret'),'Draft metadata must stay private.');
 return html;
}
async function verifyLibrary(query,page,total,user=VIEWER){
 const html=await get('/library'+(query?'?'+new URLSearchParams(query):''),user);
 same(cardIds(html),page,'Saved pages must keep available titles in save order.');
 check(html.includes(`Saved titles <span class="muted">${total}</span>`),'Saved count must cover the whole available list.');
 check(!html.includes('Private draft secret'),'Draft saved titles must remain hidden.');
 return html;
}

try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-collection-fixture'});
 db=await runtime.getD1Database('DB');
 const existing=await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
 check(!existing.results.some(row=>['titles','profiles','members'].includes(row.name)),'Only fresh state may be initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){
  const sql=await readFile(path.join(projectRoot,'drizzle',`${entry.tag}.sql`),'utf8');
  await db.batch(sql.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean).map(sql=>db.prepare(sql)));
 }
 console.log('Checking empty/sample collections before creating local fixtures.');
 await get('/admin',OWNER);await get('/profile',VIEWER);await get('/profile',OTHER);
 same(cardIds(catalog(await get('/'))),samples.map(film=>film.id),'An empty owned catalog keeps the original samples.');
 await form('/api/admin/settings',{});
 check((await get('/')).includes('The collection is getting ready'),'An empty hidden-sample catalog has the existing empty state.');
 check((await get('/?q=missing')).includes('The collection is getting ready'),'Empty catalog search remains distinct from no matching titles.');
 check((await get('/library',VIEWER)).includes('Your list is empty'),'An empty saved list renders.');
 check((await get('/library')).includes('Continue with ChatGPT'),'A signed-out saved list requires native sign-in.');
 await form('/api/admin/settings',{show_samples:'yes'});
 console.log('Creating 72 published titles, drafts and episode-count fixtures.');
 const all=[...titles,{id:'collection-draft',title:'Private draft secret',type:'movie',year:2026,genres:['PrivateOnly'],description:'Private draft description.',status:'draft',updated:2000000500}];
 await db.batch(all.map(film=>db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_url,creator,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(film.id,film.title,film.type,film.year,'52 sec',film.description,JSON.stringify(film.genres),'English',film.status,film.type==='movie'?'/media/sintel-trailer.mp4':null,'Local fixture',film.updated,film.updated)));
 const episodes=titles.filter(film=>film.type==='series').flatMap(film=>Array.from({length:3},(_,index)=>({id:`${film.id}-episode-${index+1}`,titleId:film.id,number:index+1})));
 await db.batch(episodes.map(episode=>db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration,video_url) VALUES (?,?,?,?,?,?,?)').bind(episode.id,episode.titleId,1,episode.number,`Saved episode ${episode.number}`,'52 sec','/media/sintel-trailer.mp4')));
 for(const page of ['1','2','3','4','999','-1','1.8'])await verifyHome({page});
 for(const query of [
  {sort:'year',page:'2'},{sort:'year',page:'4'},{sort:'az',page:'1'},{sort:'az',page:'3'},{type:'series'},{type:'movie',page:'3'},
  {genre:'Even',page:'2'},{genre:'Escaped & <Genre>'},{genre:'PrivateOnly'},{q:'éclair'},{q:'İST'},{q:'πρόοδος'},{q:'漢字'},{q:'한글'},
  {q:'%_'},{q:'needle_07'},{q:'Fixture Odd Description'},{q:'Catalog',sort:'az',page:'2'},{q:'Catalog',type:'movie',genre:'Odd',sort:'year'},
  {q:'does-not-exist'}
 ])await verifyHome(query);
 const boundary=await verifyHome({page:'2'});check(catalog(boundary).includes('3 episodes'),'Series cards keep their actual episode counts.');
 const empty=await verifyHome({q:'does-not-exist'});check(empty.includes('No titles found'),'A non-empty catalog keeps its no-match state.');
 const filterPage=await verifyHome({type:'movie',genre:'Even',sort:'year'});
 check(filterPage.includes('type=movie&amp;genre=Even&amp;sort=year&amp;page=2'),'Next links preserve filters and sorting.');
 const movie=titles[3],series=titles[5],seriesEpisode=`${series.id}-episode-2`;
 await db.batch([
  ...[movie.id,series.id,'open-cinema',titles[0].id,'collection-draft','collection-gone'].map((id,index)=>db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(VIEWER['oai-authenticated-user-id'],id,id===series.id?seriesEpisode:id==='open-cinema'?'ep-2':'',id===titles[0].id?49:14,52,2000001000-index)),
  ...titles.map(film=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(VIEWER['oai-authenticated-user-id'],film.id,film.updated)),
  ...['sintel','open-cinema','collection-draft','collection-gone'].map((id,index)=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(VIEWER['oai-authenticated-user-id'],id,1999999990+index))
 ]);
 await form('/api/account/preferences',{section:'genres',favoriteGenres:'Odd'},VIEWER);
 const home=await verifyHome({page:'2'},true,VIEWER);
 same(resumeLinks(home),[`/watch/${movie.id}`,`/watch/${series.id}?episode=${seriesEpisode}`],'Continue Watching works beyond the visible catalog page.');
 same(picks(home),published.filter(film=>film.genres.includes('Odd')).slice(0,4).map(film=>film.id),'Favorite genres keep picks beyond the visible page.');
 check(home.includes('Saved episode 2'),'Continue Watching shows the saved episode.');
 const other=await verifyHome({page:'2'},true,OTHER);
 same(resumeLinks(other),[],'Another account has no private progress.');same(picks(other),[],'Another account has its own genre choices.');
 const saved=[...published.map(film=>film.id),'open-cinema','sintel'];
 for(let page=1;page<=4;page++)await verifyLibrary({page:String(page)},saved.slice((page-1)*24,page*24),74);
 const library=await verifyLibrary({page:'999'},saved.slice(72),74);
 check(library.includes('Page 4 / 4'),'A high saved-list page clamps.');
 same(resumeLinks(library),[`/watch/${movie.id}`,`/watch/${series.id}?episode=${seriesEpisode}`,'/watch/open-cinema?episode=ep-2'],'Saved-list progress is independent of its current page.');
 await verifyLibrary(null,[],0,OTHER);
 await form('/api/admin/settings',{});
 await verifyHome({page:'999'},false,VIEWER);await verifyHome({sort:'year',page:'3'},false);await verifyHome({sort:'az',page:'3'},false);
 const hidden=await verifyLibrary({page:'4'},published.slice(48).map(film=>film.id),72);
 check(hidden.includes('Page 3 / 3'),'Hidden samples do not consume saved-page slots.');
 same(resumeLinks(hidden),[`/watch/${movie.id}`,`/watch/${series.id}?episode=${seriesEpisode}`],'Hidden sample progress is excluded.');
 await form('/api/admin/settings',{show_samples:'yes'});
 const removed=await form('/api/library',{action:'remove',title_id:'open-cinema',return_to:'/library?page=4'},VIEWER);
 same(removed.json().redirect,'/library?page=4','Enhanced removal retains its page.');
 await verifyLibrary({page:'4'},['sintel'],73);
 const native=await form('/api/library',{action:'remove',title_id:'sintel',return_to:'/library?page=4'},VIEWER,true);
 same(native.headers.get('Location'),'/library?page=4','Native removal retains its page.');
 const clamped=await verifyLibrary({page:'4'},published.slice(48).map(film=>film.id),72);
 check(clamped.includes('Page 3 / 3'),'Removing the last page returns a valid populated page.');
 for(const return_to of ['https://outside.example/path','//outside.example','/library?page=2&next=outside','/library?page=10001']){
  const result=await form('/api/library',{action:'remove',title_id:'collection-gone',return_to},VIEWER);
  same(result.json().redirect,'/title/collection-gone','Unsupported return targets fall back to the title route.');
 }
 await form('/api/account/preferences',{section:'privacy'},VIEWER);
 same(resumeLinks(await get('/',VIEWER)),[],'History settings hide Home progress.');
 same(resumeLinks(await get('/library',VIEWER)),[],'History settings hide saved-list progress.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM titles').first()).n,73,'List removals preserve stored titles.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM episodes').first()).n,9,'List removals preserve episodes.');
 console.log('Checking complete private history pages, filters and removal returns.');
 const history=titles.filter(film=>film.type==='movie').slice(0,60).map((film,index)=>({title:film.id,episode:'',position:index%2?14:48,finished:index%2===0,updated:2000002000-Math.floor(index/2)}));
 for(const [index,episode] of episodes.slice(0,6).entries())history.push({title:episode.titleId,episode:episode.id,position:index%2?41:42,finished:index%2===0,updated:2000001950-index});
 history.push({title:'sintel',episode:'',position:14,finished:false,updated:2000001900},{title:'open-cinema',episode:'ep-2',position:48,finished:true,updated:2000001899},{title:'collection-draft',episode:'',position:14,finished:false,updated:2000001898},{title:'history-unavailable',episode:'',position:48,finished:true,updated:2000001897});
 const zeros=Array.from({length:35},(_,index)=>({title:`history-zero-${index}`,episode:'',position:0,updated:2000010000+index}));
 await db.prepare('DELETE FROM watch_progress WHERE user_id=?').bind(VIEWER['oai-authenticated-user-id']).run();
 await db.batch([...history,...zeros].map(item=>db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(VIEWER['oai-authenticated-user-id'],item.title,item.episode,item.position,52,item.updated)));
 await db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(OTHER['oai-authenticated-user-id'],titles[71].id,'',14,52,2000020000).run();
 const ordered=[...history].sort((a,b)=>b.updated-a.updated||(a.title<b.title?-1:a.title>b.title?1:0)||(a.episode<b.episode?-1:a.episode>b.episode?1:0));
 async function verifyHistory(query={},user=VIEWER,expected=ordered){
  const filter=['ongoing','finished'].includes(query.filter)?query.filter:'all',matches=expected.filter(item=>filter==='all'||item.finished===(filter==='finished')),pages=Math.max(1,Math.ceil(matches.length/24)),raw=Number(query.page||1),page=Math.min(Number.isFinite(raw)?Math.max(1,Math.min(10000,Math.floor(raw)||1)):1,pages);
  const html=await get('/profile/history'+(Object.keys(query).length?'?'+new URLSearchParams(query):''),user);
  same(historyIds(html),matches.slice((page-1)*24,page*24).map(item=>item.title+'|'+item.episode),'History pages include exactly the current viewer’s ordered positions.');
  const counts=[...html.matchAll(/class="history-count">(\d+)<\/span>/g)].map(match=>Number(match[1]));
  same(counts,[expected.length,expected.filter(item=>!item.finished).length,expected.filter(item=>item.finished).length],'History counts cover every nonzero entry, including older pages.');
  if(matches.length)check(html.includes(`Entries ${(page-1)*24+1}–${Math.min(page*24,matches.length)} / ${matches.length}`),'History shows the matching page range.');
  if(pages>1)check(html.includes(`Page ${page} / ${pages}`),'History pagination clamps to its valid pages.');
  check(!html.includes('Private draft secret'),'History cannot disclose draft metadata.');
  return html;
 }
 for(const page of ['1','2','3','999','-1','1.8','abc','Infinity'])await verifyHistory({page});
 for(const filter of ['ongoing','finished','invalid'])for(const page of ['1','2','999'])await verifyHistory({filter,page});
 const allHistory=await verifyHistory({page:'3'});check(allHistory.includes('Saved episode 2'),'History renders the selected episode on an older page');check(allHistory.includes('No longer available'),'Missing/draft entries retain removable private positions');
 const firstHistory=await verifyHistory({filter:'ongoing'});check(firstHistory.includes('filter=ongoing&amp;page=2'),'History navigation preserves its filter');check(firstHistory.includes('data-form-operation="remove-history"')&&firstHistory.includes('/site.js?v=history-forms-2'),'History removal uses the specific operation feedback and current form script');
 const historyOther=[{title:titles[71].id,episode:'',position:14,finished:false,updated:2000020000}];await verifyHistory({},OTHER,historyOther);
 check((await get('/profile/history')).includes('Continue with ChatGPT'),'Anonymous history requires native sign-in');
 const duplicate=await get('/profile/history?page=2&page=3',VIEWER);same(historyIds(duplicate),ordered.slice(0,24).map(item=>item.title+'|'+item.episode),'Repeated page parameters use the safe first page');
 const repeatedFilter=await get('/profile/history?filter=ongoing&filter=finished',VIEWER);same(historyIds(repeatedFilter),ordered.slice(0,24).map(item=>item.title+'|'+item.episode),'Repeated filter parameters default to All');
 const removedItem=ordered.filter(item=>item.finished)[24],removeData={action:'remove-progress',confirm:'yes',title_id:removedItem.title,episode_id:removedItem.episode,return_to:'/profile/history?filter=finished&page=2'};
 const historyRemoved=await form('/api/account/manage',removeData,VIEWER);same(historyRemoved.json().redirect,'/profile/history?filter=finished&page=2&notice=removed','Enhanced history removal retains its canonical filter/page');
 ordered.splice(ordered.indexOf(removedItem),1);await verifyHistory({filter:'finished',page:'2'});
 const nativeItem=ordered.at(-1),nativeRemoval=await form('/api/account/manage',{...removeData,title_id:nativeItem.title,episode_id:nativeItem.episode,return_to:'/profile/history?page=3'},VIEWER,true);same(nativeRemoval.headers.get('Location'),'/profile/history?page=3&notice=removed','Native history removal retains its page');ordered.pop();await verifyHistory({page:'3'});
 for(const return_to of ['https://outside.example','//outside.example','/profile/history?page=10001','/profile/history?filter=unknown','/profile/history?page=2&next=outside','/profile/history?page=2&page=3','/profile/history?filter=%22%3E%3Cscript%3E']){
  const result=await form('/api/account/manage',{...removeData,title_id:'history-absent',episode_id:'',return_to},VIEWER);same(result.json().redirect,'/profile/history?notice=removed','Unsupported history return targets fall back safely');
 }
 const invalid=await request('/api/account/manage',{user:VIEWER,method:'POST',native:true,data:{...removeData,confirm:'no'}});same(invalid.status,400,'History removal still requires confirmation');check(invalid.html.includes('/profile/history?filter=finished&amp;page=2'),'Native history errors return to the safe filtered page');
 const forged=await form('/api/account/manage',{...removeData,title_id:titles[71].id,episode_id:'',user_id:OTHER['oai-authenticated-user-id']},VIEWER);same(forged.status,200,'Removing an absent own position is idempotent');await verifyHistory({},OTHER,historyOther);
 await form('/api/admin/settings',{});const hiddenHistory=await verifyHistory({page:'3'});check(!hiddenHistory.includes('Sintel</h2>')&&!hiddenHistory.includes('Open Cinema</h2>'),'Hidden samples retain history entries without exposing metadata');await form('/api/admin/settings',{show_samples:'yes'});
 const tail=identity('tail','collection-tail@example.test');await get('/profile',tail);
 const tailHistory=ordered.slice(0,25);await db.batch(tailHistory.map(item=>db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(tail['oai-authenticated-user-id'],item.title,item.episode,item.position,52,item.updated)));
 await verifyHistory({page:'2'},tail,tailHistory);const last=tailHistory.pop();await form('/api/account/manage',{action:'remove-progress',confirm:'yes',title_id:last.title,episode_id:last.episode,return_to:'/profile/history?page=2'},tail);const clampedHistory=await verifyHistory({page:'2'},tail,tailHistory);same(historyIds(clampedHistory).length,24,'Removing the final history page returns its populated previous page');
 await form('/api/account/manage',{action:'clear-history',confirm:'yes'},tail);const emptyHistory=await verifyHistory({},tail,[]);check(emptyHistory.includes('Nothing watched yet'),'Cleared history has the existing empty state');
 check((await verifyHistory({},VIEWER)).includes('Watch history is turned off in your settings.'),'Turning history off retains access to existing private entries');
 await form('/api/account/preferences',{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'},VIEWER);const urHistory=await get('/profile/history?filter=ongoing',VIEWER);check(urHistory.includes('Jaari hai')&&urHistory.includes('Mukammal'),'History filter labels follow Roman Urdu preferences');
 same((await db.prepare('SELECT COUNT(*) AS n FROM watch_progress WHERE user_id=?').bind(OTHER['oai-authenticated-user-id']).first()).n,1,'History removals preserve the other viewer’s records');
 same((await db.prepare('SELECT COUNT(*) AS n FROM titles').first()).n,73,'History operations preserve all title records');same((await db.prepare('SELECT COUNT(*) AS n FROM episodes').first()).n,9,'History operations preserve all episode records');
 report={checks,titles:72,episodes:9};
}finally{
 try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}
}
console.log(`PASS: ${report.checks} isolated collection checks; ${report.titles} published titles and ${report.episodes} episodes. Browser rendering and viewer load are not measured.`);
