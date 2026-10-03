// Bounded viewer episode reads and complete navigation on fresh local storage.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Series verification accepts no live target, backup or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':`series-fixture-${id}`,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','series-viewer@example.test'),OTHER=identity('other','series-other@example.test'),EDITOR=identity('editor','series-editor@example.test'),SUSPENDED=identity('suspended','series-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-series-'));
let runtime,db,checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;},check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,{user=VIEWER,method='GET',data,json=false}={}) {
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:'application/json',...(user||{})};if(method!=='GET'){headers.Origin=origin.origin;headers['Content-Type']=json?'application/json':'application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?(json?JSON.stringify(data):new URLSearchParams(data)):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function get(route,user=VIEWER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(route,data,{user=VIEWER,status=200,json=false}={}){const result=await request(route,{user,method:'POST',data,json});same(result.status,status,route);return result;}
async function series(id,counts,status='published') {
 await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,`PRIVATE ${id}`,'series',2026,'Episodes','Viewer series fixture.','["Drama"]','English',status,2000000000,2000000000).run();
 const episodes=counts.flatMap((count,season)=>Array.from({length:count},(_,index)=>({id:`${id}-s${season+1}-e${index+1}`,titleId:id,season:season+1,number:(index+1)*2,title:`Series ${id} episode ${season+1}-${index+1}`})));
 if(episodes.length)await db.batch(episodes.map(episode=>db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration,description,video_url) VALUES (?,?,?,?,?,?,?,?)').bind(episode.id,id,episode.season,episode.number,episode.title,'52 sec',`Episode ${episode.id} fixture description.`,'/media/sintel-trailer.mp4')));return episodes;
}
function links(html,className) {return [...html.matchAll(/<a\b([^>]+)>/g)].filter(match=>new RegExp(`class="[^"]*\\b${className}\\b`).test(match[1])).map(match=>match[1].match(/href="([^"]+)"/)[1].replaceAll('&amp;','&'));}
function windowExpected(episodes,query={},current) {
 const seasons=[...new Set(episodes.map(episode=>episode.season))],requested=Number(query.season),season=seasons.includes(requested)?requested:current?.season||seasons[0]||1,matching=episodes.filter(episode=>episode.season===season),pages=Math.max(1,Math.ceil(matching.length/20)),position=matching.findIndex(episode=>episode.id===current?.id),fallback=position>=0?Math.floor(position/20)+1:1;
 const value=typeof query.ep_page==='string'?Number(query.ep_page):NaN,page=Math.min(Number.isFinite(value)?Math.max(1,Math.min(10000,Math.floor(value)||1)):fallback,pages);
 return {seasons,season,page,pages,items:matching.slice((page-1)*20,page*20),total:matching.length};
}
async function loadReader() {
 const reads=[],prepared=new WeakMap();
 function prepare(sql){
  const wrapper={statement:db.prepare(sql),bind(...values){this.statement=this.statement.bind(...values);return this;}};prepared.set(wrapper,sql);return wrapper;
 }
 const context=vm.createContext({URL,cache:fn=>fn,database:()=>({prepare,batch:async statements=>{const results=await db.batch(statements.map(statement=>statement.statement));results.forEach((result,index)=>reads.push({sql:prepared.get(statements[index]),rows:result.results.length,episodeRows:/SELECT (?:e\.\*|\*) FROM episodes|SELECT e\.\*,/i.test(prepared.get(statements[index]))?result.results.length:0}));return results;}}),
  row:async(sql,...values)=>{const record=await db.prepare(sql).bind(...values).first();reads.push({sql,rows:record?1:0,episodeRows:/SELECT \* FROM episodes/i.test(sql)&&record?1:0});return record;},rows:async(sql,...values)=>(await db.prepare(sql).bind(...values).all()).results});
 for(const filename of ['lib/catalog.ts','lib/episode-view.ts','lib/server/catalog.ts','lib/server/episode-view.ts']) {
  const source=await readFile(path.join(projectRoot,filename),'utf8'),compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(compiled,context,{filename});if(filename==='lib/catalog.ts')vm.runInContext('var samples=films;',context);
 }
 return {...vm.runInContext('({getTitleSummary,titleEpisode,seriesWindow})',context),reads};
}
try {
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-series-fixture'});db=await runtime.getD1Database('DB');
 const existing=await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();check(!existing.results.some(record=>['titles','members','assets'].includes(record.name)),'Series verification starts with fresh owned storage.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',`${entry.tag}.sql`),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 await get('/admin',OWNER);for(const user of [VIEWER,OTHER,EDITOR,SUSPENDED])await get('/profile',user);
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 const id='series-large',episodes=await series(id,[53,48,47,31,21]),other=await series('series-other',[2]),draft=await series('series-draft',[3],'draft');await series('series-empty',[]);await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_url,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind('series-movie','Movie fixture','movie',2026,'52 sec','Movie fixture.','["Drama"]','English','published','/media/sintel-trailer.mp4',2000000000,2000000000).run();
 const beforeTitles=(await db.prepare('SELECT * FROM titles ORDER BY id').all()).results,beforeEpisodes=(await db.prepare('SELECT * FROM episodes ORDER BY id').all()).results;
 console.log('Checking actual reader row bounds and selected/cross-season windows.');
 const reader=await loadReader(),film=await reader.getTitleSummary(id);same(film.duration,'200 episodes','Metadata counts the complete series.');same(film.episodes,undefined,'Summary does not load every episode payload.');same(reader.reads.reduce((sum,read)=>sum+read.episodeRows,0),0,'Metadata reads zero episode payload rows.');
 const cases=[{query:{},current:episodes[0]},{query:{},current:episodes[44]},{query:{season:'4'},current:episodes[100]},{query:{season:'999'},current:episodes[149]},{query:{ep_page:'999'},current:episodes[148]},{query:{season:'2',ep_page:'-5'},current:episodes[100]},{query:{season:'2',ep_page:'2.8'},current:episodes[100]},{query:{season:['1','2'],ep_page:['1','2']},current:episodes[44]}];
 for(const {query,current} of cases) {
  reader.reads.length=0;const result=await reader.seriesWindow(film,query,current.id,true),expected=windowExpected(episodes,query,current),index=episodes.findIndex(episode=>episode.id===current.id);
  same(Array.from(result.view.items,item=>item.id),expected.items.map(item=>item.id),'The actual query selects only the exact requested list window.');same([result.view.season,result.view.page,result.view.pages,result.view.total],[expected.season,expected.page,expected.pages,expected.total],'Season/page counts and clamping match the complete reference set.');same(result.total,200,'Series totals remain complete.');same(result.current.id,current.id,'A current episode outside the page remains selected.');same(result.previous?.id,episodes[index-1]?.id,'Previous playback is adjacent in the complete sequence.');same(result.next?.id,episodes[index+1]?.id,'Next playback is adjacent in the complete sequence.');
  const payload=reader.reads.reduce((sum,read)=>sum+read.episodeRows,0);check(payload<=23,'Each watch read returns at most 23 episode payload rows.');check(reader.reads.every(read=>read.episodeRows<=20),'No individual list read returns more than 20 episode payloads.');same(result.view.containsCurrent,expected.items.some(item=>item.id===current.id),'Off-page current status is accurate.');
 }
 reader.reads.length=0;const detailsWindow=await reader.seriesWindow(film,{season:'5',ep_page:'2'});same(detailsWindow.current,undefined,'Detail listing does not invent a current playback.');same(Array.from(detailsWindow.view.items,item=>item.id),episodes.filter(item=>item.season===5).slice(20).map(item=>item.id),'Details read the final season page.');same(reader.reads.reduce((sum,read)=>sum+read.episodeRows,0),1,'Detail listing loads only its one visible episode payload.');
 reader.reads.length=0;same((await reader.titleEpisode(film,episodes.at(-1).id)).id,episodes.at(-1).id,'Targeted validation can find the final episode.');same(reader.reads.reduce((sum,read)=>sum+read.episodeRows,0),1,'Episode validation loads exactly one payload.');same(await reader.titleEpisode(film,other[0].id),undefined,'An episode from another series is never valid.');same(await reader.seriesWindow(film,{},other[0].id,true),null,'Foreign selected playback is rejected.');
 console.log('Checking built viewer pages, selected sources, resume and auto-next.');
 for(const query of [{},{season:'1',ep_page:'2'},{season:'2',ep_page:'999'},{season:'5',ep_page:'2'},{season:'999',ep_page:'-1'},{season:'3',ep_page:'Infinity'}]) {
  const html=await get('/title/'+id+(Object.keys(query).length?'?'+new URLSearchParams(query):'')),expected=windowExpected(episodes,query);
  same(links(html,'episode-row'),expected.items.map(item=>`/watch/${id}?episode=${item.id}`),'Title HTML contains only its requested 20-link window.');check(html.includes('200 episodes'),'Detail header still shows the complete episode count.');
 }
 const active=episodes[100];
 await post('/api/progress',{titleId:id,episodeId:active.id,position:14,duration:52},{json:true});
 for(const query of [{episode:active.id},{episode:active.id,season:'4'},{episode:active.id,season:'1',ep_page:'2'},{episode:episodes[0].id},{episode:episodes.at(-1).id},{episode:episodes[148].id}]) {
  const current=episodes.find(item=>item.id===query.episode),index=episodes.indexOf(current),html=await get('/watch/'+id+'?'+new URLSearchParams(query)),expected=windowExpected(episodes,query,current);
  same(links(html,'queue-item'),expected.items.map(item=>`/watch/${id}?episode=${item.id}`),'Watch queue contains only its requested window.');check(html.includes(`<h1>${current.title}</h1>`),'Watch heading is the selected episode, including outside the page.');check(html.includes('200 episodes'),'Watch sidebar count remains complete.');
  if(episodes[index-1])check(html.includes(`Previous episode: ${episodes[index-1].title}`),'Manual Previous spans season/page boundaries.');else check(!html.includes('Previous episode:'),'First episode has no Previous action.');
  if(episodes[index+1])check(html.includes(`Next episode: ${episodes[index+1].title}`),'Manual Next spans season/page boundaries.');else check(!html.includes('Next episode:'),'Final episode has no Next action.');
  if(current.id===active.id)check(html.includes('data-resume-at="14"'),'Current episode resume survives browsing other list seasons.');
 }
 const optIn=await get(`/watch/${id}?episode=${active.id}&continue=1`);check(optIn.includes('data-autoplay="no"'),'Continue intent respects the default auto-next opt-out.');
 await post('/api/account/preferences',{section:'playback',autoNext:'yes',playbackSpeed:'1',volume:'80',subtitleSize:'standard',keyboardShortcuts:'yes'});
 const continuePage=await get(`/watch/${id}?episode=${active.id}&continue=1`);check(continuePage.includes('data-autoplay="yes"')&&continuePage.includes(episodes[101].id),'Existing automatic-next intent and target are preserved.');
 const offPage=await get(`/watch/${id}?episode=${active.id}&season=4`);check(offPage.includes('Show current episode')&&offPage.includes(`episode=${active.id}#watch-episodes`),'Browsing another season offers a link back to the active queue page.');
 for(const episode of [other[0].id,draft[0].id,'not-found'])same((await request(`/watch/${id}?episode=${episode}`)).status,404,'Foreign/draft/missing selections are not playable under this title.');
 same((await request('/watch/series-movie?episode='+active.id)).status,404,'A movie cannot accept an episode selection.');
 check((await get('/watch/series-empty')).includes('Video is not available yet'),'An existing empty series retains the missing-video state.');
 for(const user of [VIEWER,OTHER,null]){const result=await request(`/watch/series-draft?episode=${draft[0].id}`,{user});same(result.status,404,'Draft series remains private.');check(!result.text.includes(draft[0].title),'Denied draft playback hides episode details.');}
 for(const user of [OWNER,EDITOR]){const html=await get(`/watch/series-draft?episode=${draft[1].id}`,user);check(html.includes('Draft preview')&&html.includes(draft[1].title)&&html.includes('data-save-progress="no"'),'Catalog staff retain exact draft previews.');}
 const restricted=await request(`/watch/${id}?episode=not-found`,{user:SUSPENDED});same(restricted.status,307,'Suspended viewers are denied before selected episode loading.');same(restricted.headers.get('Location'),'/account-restricted','Restriction routing remains unchanged.');
 console.log('Checking targeted progress, list and support authorization.');
 await post('/api/progress',{titleId:id,episodeId:episodes.at(-1).id,position:18,duration:52},{json:true});
 for(const episodeId of [other[0].id,draft[0].id,'','not-found'])await post('/api/progress',{titleId:id,episodeId,position:18,duration:52},{json:true,status:404});
 await post('/api/progress',{titleId:'series-draft',episodeId:draft[0].id,position:18,duration:52},{json:true,status:404,user:EDITOR});
 await post('/api/library',{action:'add',title_id:id,return_to:`/title/${id}`});check((await get(`/title/${id}`)).includes('Remove from my list'),'Saved-list behavior works with metadata-only title loading.');
 await post('/api/library',{action:'add',title_id:'series-draft'},{status:404});
 const support=await get(`/support?title=${id}&episode=${episodes.at(-1).id}`);check(support.includes(`name="episode_id" value="${episodes.at(-1).id}"`)&&support.includes(episodes.at(-1).title),'Playback report form selects the final episode without loading all others.');
 const badSupport=await get(`/support?title=${id}&episode=${other[0].id}`);check(!badSupport.includes('name="episode_id"'),'A report form cannot select another title’s episode.');
 const sent=await post('/api/support',{category:'playback',subject:'Selected episode issue',message:'Fixture playback issue on an actual selected episode.',title_id:id,episode_id:episodes.at(-1).id});check(sent.json().redirect.startsWith('/support/'),'Valid targeted playback reporting keeps the support flow.');
 await post('/api/support',{category:'playback',subject:'Foreign episode',message:'Fixture rejected cross-title episode.',title_id:id,episode_id:other[0].id},{status:400});
 const saved=(await db.prepare('SELECT * FROM watch_progress WHERE user_id=? AND title_id=? ORDER BY episode_id').bind(VIEWER['oai-authenticated-user-id'],id).all()).results;same(saved.length,2,'Only the two valid viewer episode positions are stored.');same((await db.prepare('SELECT COUNT(*) AS n FROM watch_progress WHERE user_id=?').bind(OTHER['oai-authenticated-user-id']).first()).n,0,'Another viewer’s history stays private and empty.');
 await post('/api/account/preferences',{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'});const ur=await get(`/watch/${id}?episode=${active.id}&season=4`);check(ur.includes('Season chunein')&&ur.includes('Ye episode list mein dekhein')&&ur.includes('Pichla episode'),'Paged playback keeps Roman Urdu controls.');
 const sample=await get('/watch/open-cinema?episode=ep-2');check(sample.includes('Big Buck Bunny')&&sample.includes('/watch/open-cinema?episode=ep-3'),'Packaged sample playback retains film-specific sources and neighbors.');await post('/api/progress',{titleId:'open-cinema',episodeId:'ep-2',position:10,duration:52},{json:true});
 await post('/api/admin/settings',{}, {user:OWNER});same((await request('/watch/open-cinema?episode=ep-2')).status,404,'Disabled samples stay hidden with the new loaders.');await post('/api/progress',{titleId:'open-cinema',episodeId:'ep-2',position:10,duration:52},{json:true,status:404});
 same((await db.prepare('SELECT * FROM titles ORDER BY id').all()).results,beforeTitles,'Viewer/scalability work preserves all title records.');same((await db.prepare('SELECT * FROM episodes ORDER BY id').all()).results,beforeEpisodes,'Viewer/scalability work preserves every episode record and source.');same((await db.prepare('PRAGMA foreign_key_check').all()).results,[],'All foreign keys remain valid.');
}finally {if(runtime)await runtime.dispose();await rm(temporary,{recursive:true,force:true});}
console.log(`PASS: ${checks} isolated series checks (200-episode fixtures, bounded actual query results, selected/cross-season playback, samples, resume, lists, reports, permissions and record preservation).`);
