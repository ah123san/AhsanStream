// Native saved-list filters, bounded own IDs and read-snapshot regressions.
// Creates disposable loopback storage only; no live URL or user backup accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';

if (process.argv.length !== 2) throw new Error('Saved-list checks accept no target or existing state.');
for (const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy']) delete process.env[key];
const identity = (id, email) => ({'oai-authenticated-user-id':'saved-list-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'), VIEWER=identity('viewer','saved-viewer@example.test'), OTHER=identity('other','saved-other@example.test'), LARGE=identity('large','saved-large@example.test'), BYTE=identity('bytes','saved-bytes@example.test');
const userId = user => user['oai-authenticated-user-id'];
const temporary = await mkdtemp(path.join(tmpdir(),'ahsan-stream-saved-list-'));
let runtime, db, checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
const plain=value=>JSON.parse(JSON.stringify(value));
const compile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
function helper(source,names,globals={}){
 const context=vm.createContext({URLSearchParams,TextEncoder,Date,...globals});
 vm.runInContext(compile(source).replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,''),context);
 return vm.runInContext('({'+names.join(',')+'})',context);
}
const bundled=await import('data:text/javascript;base64,'+Buffer.from(compile(await readFile(path.join(projectRoot,'lib/catalog.ts'),'utf8'))).toString('base64'));
const state=helper(await readFile(path.join(projectRoot,'lib/library.ts'),'utf8'),['readLibraryState','libraryUrl','libraryReturnPath']);
const fold=value=>value.replace(/[A-Z]/g,c=>c.toLowerCase());
const compare=(a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b));
const specials={1:'A%_literal',2:'A%Xliteral',3:'<unsafe & title>',4:'Éclair',5:'ΠΡΌΟΔΟΣ',6:'漢字',7:"Catalog ' OR 1=1 --"};
const titles=Array.from({length:250},(_,index)=>({id:'saved-title-'+String(index).padStart(3,'0'),title:specials[index]||'Catalog saved '+String(index).padStart(3,'0'),type:index%8===0?'series':'movie',year:[2001,2024,2026,2012][index%4],created:2000000000-Math.floor(index/2)}));
let available=[...titles,...bundled.films.filter(film=>['sintel','open-cinema'].includes(film.id)).map((film,i)=>({...film,created:1999999000-i}))];
const expected=query=>{
 const q=fold((query.q||'').trim()),matches=available.filter(film=>(!q||fold(film.title).includes(q))&&(!['movie','series'].includes(query.type)||film.type===query.type));
 matches.sort((a,b)=>query.sort==='az'?compare(fold(a.title),fold(b.title))||compare(a.id,b.id):query.sort==='year'?b.year-a.year||b.created-a.created||compare(a.id,b.id):b.created-a.created||compare(a.id,b.id));
 return matches;
};
const decode=value=>value.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>');
const cardIds=html=>[...html.matchAll(/<a\b([^>]+)>/g)].filter(match=>/class="[^"]*\bfilm-card\b/.test(match[1])).map(match=>decode(match[1].match(/href="\/title\/([^"]+)"/)[1]));
async function request(route,{user=VIEWER,method='GET',data,native=false,origin}={}){
 const base=new URL(await runtime.ready);assert.equal(base.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};
 if(method!=='GET'){headers.Origin=origin||base.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,base),{headers,method,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function get(route,user=VIEWER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(route,data,{user=VIEWER,native=false,status=native?303:200,...options}={}){
 const result=await request(route,{user,method:'POST',data,native,...options});same(result.status,status,route);return result;
}
async function verifyView(query={},user=VIEWER){
 const matches=expected(query),pages=Math.max(1,Math.ceil(matches.length/24)),page=Math.min(Number(query.page||1),pages);
 const html=await get('/library'+(Object.keys(query).length?'?'+new URLSearchParams(query):''),user);
 same(cardIds(html),matches.slice((page-1)*24,page*24).map(film=>film.id),'Exactly the current matching saved window renders.');
 check(html.includes('Saved titles <span class="muted">'+available.length+'</span>'),'Saved count retains all available saved titles.');
 if(matches.length)check(html.includes('Showing '+((page-1)*24+1)+'–'+Math.min(page*24,matches.length)+' / '+matches.length),'Filtered count/range includes every matching page.');
 if(pages>1)check(html.includes('Page '+page+' / '+pages),'Page and complete matching count agree.');
 check(!html.includes('Private draft secret')&&!html.includes('PRIVATE-RIGHTS-SAVED'),'No private catalog notes or draft metadata render.');
 const forms=[...html.matchAll(/<form action="\/api\/library"([\s\S]*?)<\/form>/g)];
 for(const form of forms){
  const returned=decode(form[1].match(/name="return_to" value="([^"]*)"/)[1]),canonical=state.libraryUrl({...state.readLibraryState(query),page});
  same(returned,canonical,'Every removal returns to the complete current query.');
 }
 return html;
}
function tracedDatabase({afterBatch}={}){
 const batches=[],reads=[];
 const prepare=(sql,values=[])=>({
  sql,raw:db.prepare(sql).bind(...values),
  bind(...next){return prepare(sql,next);},
  async all(){const result=await this.raw.all();reads.push({sql,rows:result.results.length});return result;}
 });
 return {batches,reads,database:()=>({prepare,async batch(statements){const result=await db.batch(statements.map(s=>s.raw));batches.push(result.map(item=>item.results.length));if(afterBatch)await afterBatch();return result;}})};
}

try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-saved-list'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 await get('/admin',OWNER);for(const user of [VIEWER,OTHER,LARGE,BYTE])await get('/profile',user);
 for(let start=0;start<titles.length;start+=100)await db.batch(titles.slice(start,start+100).flatMap(film=>[
  db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_url,rights_notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(film.id,film.title,film.type,film.year,'52 sec','Fixture description needle; not title search',JSON.stringify(['Fixture']),'English','published','/media/sintel-trailer.mp4','PRIVATE-RIGHTS-SAVED',1,1),
  db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(userId(VIEWER),film.id,film.created)
 ]));
 await db.batch(available.filter(film=>film.sample).map(film=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(userId(VIEWER),film.id,film.created)));
 await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind('saved-draft','Private draft secret','movie',2026,'52 sec','Private draft description','[]','English','draft',1,1).run();
 await db.batch(['saved-draft','no-longer-available'].map(id=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(userId(VIEWER),id,2000000100)));
 await db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(userId(OTHER),titles[42].id,2000000200).run();
 const catalogBefore=(await db.batch(['titles','episodes','assets'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(result=>result.results);
 const listsBefore=(await db.prepare('SELECT * FROM library_items ORDER BY rowid').all()).results;
 console.log('Checking native search, types, sorts, full counts and literal text.');
 for(const query of [{},{page:'2'},{page:'11'},{page:'9999'},{type:'movie',page:'2'},{type:'series',page:'2'},{q:'CATALOG',page:'3'},{q:'Catalog',type:'movie',sort:'year',page:'2'},{sort:'az',page:'1'},{sort:'az',page:'11'},{sort:'year',page:'3'},{q:'A%_'},{q:"' OR 1=1"},{q:'漢字'},{q:'ΠΡΌΟΔΟΣ'},{q:'needle'},{q:'nothing matches'}])await verifyView(query);
 const base=await verifyView(),toolbar=base.match(/<form class="library-toolbar"[^>]*>/)?.[0]||'';check(/method="get"/i.test(toolbar)&&toolbar.includes('role="search"')&&base.includes('for="library-search"')&&base.includes('for="library-type"')&&base.includes('for="library-sort"'),'Native controls have visible associated labels and a search landmark: '+toolbar);
 check(base.includes('data-form-operation="remove-list"')&&base.includes('aria-label="Remove from my list:'),'Each removal names its title for assistive technology.');
 const search=await verifyView({q:'Catalog',type:'movie',sort:'year',page:'2'});check(search.includes('q=Catalog&amp;type=movie&amp;sort=year&amp;page=3'),'Next retains all filters.');
 const unsafe=await get('/library?q='+encodeURIComponent('<img src=x onerror=alert(1)>'));check(unsafe.includes('&lt;img')&&!unsafe.includes('<img src=x onerror'),'Search text is escaped in native input/results.');
 check((await get('/library?q=not-found')).includes('No titles match these filters'),'No matches are distinct from an empty saved list.');
 const other=await get('/library',OTHER);same(cardIds(other),[titles[42].id],'Another viewer sees only their own list.');
 check((await get('/library',null)).includes('Continue with ChatGPT'),'Anonymous list uses native sign-in.');
 same((await db.prepare('SELECT * FROM library_items ORDER BY rowid').all()).results,listsBefore,'Searching, sorting and paging never rewrite saved records.');
 for(const query of [{page:['2','3']},{page:'Infinity'},{page:'-1'},{q:['Catalog','secret']},{type:['movie','series']},{sort:['az','year']}])same(plain(state.readLibraryState(query)),{q:'',type:'all',sort:'saved',page:1},'Ambiguous/invalid state uses safe defaults.');
 same(state.libraryUrl({q:'A%_ 漢字',type:'series',sort:'az',page:2}),'/library?q=A%25_+%E6%BC%A2%E5%AD%97&type=series&sort=az&page=2','Query text is encoded, with every field retained.');
 const badTargets=['https://outside.example','//outside.example','/library/','/library?page=10001','/library?page=0','/library?page=1.2','/library?page=2&page=3','/library?type=admin','/library?sort=unknown','/library?q=a&q=b','/library?q='+('x'.repeat(201)),'/library?page=2&next=outside','/library?q=x#outside','/library?user_id=other'];
 for(const target of badTargets)same(state.libraryReturnPath(target),undefined,'Unknown, ambiguous or excessive return targets cannot redirect.');
 const longQ='漢字 '.repeat(60).trim(),longPath=state.libraryUrl({q:longQ,type:'movie',sort:'az',page:3});same(state.libraryReturnPath(longPath),longPath,'Long encoded Unicode queries preserve their whole safe return path.');
 console.log('Checking compatible complete IDs and bounded private API windows.');
 const complete=await request('/api/library');same(complete.status,200,'Ordinary complete-list API remains compatible.');same(Object.keys(complete.json()),['items'],'Unpaged format remains items only.');
 const allIds=(await db.prepare('SELECT title_id FROM library_items WHERE user_id=? ORDER BY created_at DESC,title_id').bind(userId(VIEWER)).all()).results;
 same(complete.json().items,allIds,'Complete response retains unavailable own IDs and deterministic ties.');
 check(!complete.text.includes('Private draft secret')&&!complete.text.includes('created_at')&&!complete.text.includes('user_id'),'Only own stored IDs are exposed.');
 for(const rawPage of ['1','2','3','999999999']){
  const response=await request('/api/library?page='+rawPage+'&user_id='+encodeURIComponent(userId(OTHER)));same(response.status,200,'Paged API ignores a forged account selector.');
  const data=response.json(),pages=Math.ceil(allIds.length/100),page=Math.min(Number(rawPage),pages);
  same(data,{items:allIds.slice((page-1)*100,page*100),total:allIds.length,page,pages,pageSize:100},'API returns one complete, clamped 100-ID window.');
  check(/\bno-store\b/.test(response.headers.get('Cache-Control')||''),'Private IDs cannot be cached.');
 }
 same((await request('/api/library',{user:OTHER})).json().items,[{title_id:titles[42].id}],'Other-account API remains scoped.');
 for(const page of ['0','-1','1.2','Infinity','01','1000000001','1&page=2'])same((await request('/api/library?page='+page)).status,400,'Invalid or repeated API pages are explicit client errors.');
 same((await request('/api/library?page=bad',{user:null})).status,401,'Sign-in precedes page parsing.');
 const tracked=tracedDatabase(),api=helper(await readFile(path.join(projectRoot,'lib/server/saved-list.ts'),'utf8'),['savedListItems'],{database:tracked.database,HttpError:class extends Error{constructor(message,status=400){super(message);this.status=status;}}});
 same(plain(await api.savedListItems(userId(VIEWER),2)),(await request('/api/library?page=2')).json(),'Actual server helper and HTTP API agree.');
 same(tracked.batches.at(-1),[1,100,1],'One read transaction returns only budget, window and total.');
 for(let start=0;start<10001;start+=500)await db.batch(Array.from({length:Math.min(500,10001-start)},(_,i)=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(userId(LARGE),'large-'+String(start+i).padStart(5,'0'),2000000000)));
 const tooLarge=await request('/api/library',{user:LARGE});same(tooLarge.status,413,'Too-large complete response fails explicitly rather than truncating.');
 const largeBefore=(await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE user_id=?').bind(userId(LARGE)).first()).n;
 await assert.rejects(api.savedListItems(userId(LARGE)),error=>error.status===413);checks++;same(tracked.batches.at(-1),[1,0],'Oversize preflight returns no saved-ID payloads.');
 const last=(await request('/api/library?page=101',{user:LARGE})).json();same(last.items,[{title_id:'large-10000'}],'Paging reaches IDs beyond the complete-response limit.');same(last.total,10001,'Paged total remains exact.');
 const nativeLarge=await request('/api/library',{user:LARGE,native:true});same(nativeLarge.status,413,'Native oversize response has an actual error status.');check(nativeLarge.text.includes('Could not load your saved list')&&nativeLarge.text.includes('href="/library"'),'Native errors explain the alternative list view.');
 same((await request('/api/library')).json().items,allIds,'A large other account cannot limit or expose this account.');
 await db.batch(Array.from({length:101},(_,i)=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(userId(BYTE),'long-'+String(i).padStart(3,'0')+'-'.repeat(10000),2000000000)));
 await assert.rejects(api.savedListItems(userId(BYTE)),error=>error.status===413);checks++;same(tracked.batches.at(-1),[1,0],'Byte-budget rejection happens before record payloads.');
 await assert.rejects(api.savedListItems(userId(BYTE),1),error=>error.status===413);checks++;same(tracked.batches.at(-1),[1,0,1],'One legacy oversized page returns only metadata.');
 same((await request('/api/library?page=2',{user:BYTE})).json().items.length,1,'A smaller legacy-ID window can still be read.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE user_id=?').bind(userId(LARGE)).first()).n,largeBefore,'Refusal never deletes stored IDs.');
 console.log('Checking filtered removals, native errors, hidden samples and suspension.');
 const returnTo='/library?q=Catalog&type=movie&sort=year&page=2',removed=expected({q:'Catalog',type:'movie',sort:'year',page:'2'})[24];
 same((await post('/api/library',{action:'remove',title_id:removed.id,return_to:returnTo})).json().redirect,returnTo,'Enhanced removal retains all filters.');available=available.filter(film=>film.id!==removed.id);await verifyView({q:'Catalog',type:'movie',sort:'year',page:'2'});
 same((await post('/api/library',{action:'remove',title_id:removed.id,return_to:returnTo},{native:true})).headers.get('Location'),returnTo,'Native retry is idempotent and returns to the same view.');
 for(const return_to of badTargets)same((await post('/api/library',{action:'remove',title_id:'absent-own',return_to})).json().redirect,'/title/absent-own','Rejected return targets use the existing title fallback.');
 const invalid=await post('/api/library',{action:'unknown',title_id:'absent-own',return_to:returnTo},{native:true,status:400});check(invalid.text.includes('href="/library?q=Catalog&amp;type=movie&amp;sort=year&amp;page=2"'),'Native form errors return to the filtered view.');
 same((await request('/api/library?user_id='+encodeURIComponent(userId(OTHER)))).json().items.some(item=>item.title_id===removed.id),false,'Removal applies only to the current account.');
 const beforeForeign=(await db.prepare('SELECT * FROM library_items WHERE user_id=?').bind(userId(OTHER)).all()).results;
 await post('/api/library',{action:'remove',title_id:titles[42].id,user_id:userId(OTHER),return_to:'/library'});
 same((await db.prepare('SELECT * FROM library_items WHERE user_id=?').bind(userId(OTHER)).all()).results,beforeForeign,'Submitted account IDs cannot remove another person’s entries.');available=available.filter(film=>film.id!==titles[42].id);
 await post('/api/library',{action:'remove',title_id:'absent-own'},{origin:'https://outside.example',status:403});
 await post('/api/admin/settings',{}, {user:OWNER});available=available.filter(film=>!film.sample);await verifyView({q:'Catalog',sort:'az',page:'2'});check(!cardIds(await get('/library')).includes('sintel'),'Hidden samples never consume a saved result.');
 await post('/api/account/preferences',{section:'display',language:'ur-Latn',theme:'light',textSize:'large',contrast:'high',cardSize:'compact'});const ur=await get('/library?q=missing');check(ur.includes('Title dhoondein')&&ur.includes('Filters saaf karein')&&ur.includes('Is filter mein koi title nahi'),'Native filters and empty-state guidance follow Roman Urdu.');
 check(ur.includes('data-theme="light"')&&ur.includes('data-text-size="large"')&&ur.includes('data-contrast="high"'),'List retains saved display/accessibility preferences.');
 await db.prepare("UPDATE members SET status='suspended' WHERE user_id=?").bind(userId(OTHER)).run();same((await request('/api/library',{user:OTHER})).status,403,'Suspension retains API protection.');same((await post('/api/library',{action:'remove',title_id:titles[42].id},{user:OTHER,status:403})).status,403,'Suspended accounts cannot change saved records.');
 console.log('Reproducing the opening history count/page gap and checking its repair.');
 const historyUser='saved-list-history',lastId='history-slot-00';
 const seedHistory=async()=>db.batch(Array.from({length:25},(_,i)=>db.prepare('INSERT OR REPLACE INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(historyUser,'history-slot-'+String(i).padStart(2,'0'),'',14,52,2000000000+i)));
 await seedHistory();let deleteAfterCount=true;
 const oldSource=execFileSync('git',['show','88d1a13bb8ea1b1f237b110ca44ebb47e2b6c7df:lib/server/viewer.ts'],{cwd:projectRoot,encoding:'utf8'});
 const old=helper(oldSource,['historyPage'],{historyPageSize:24,row:async(sql,...values)=>{const result=await db.prepare(sql).bind(...values).first();if(deleteAfterCount){deleteAfterCount=false;await db.prepare('DELETE FROM watch_progress WHERE user_id=? AND title_id=?').bind(historyUser,lastId).run();}return result;},rows:async(sql,...values)=>(await db.prepare(sql).bind(...values).all()).results});
 const gap=await old.historyPage(historyUser,{filter:'all',page:2});same([gap.total,gap.page,gap.progress.length],[25,2,0],'Opening separate reads reproduce an empty page with an old complete count.');
 await seedHistory();let deleteAfterBatch=true;
 const snapshot=tracedDatabase({afterBatch:async()=>{if(deleteAfterBatch){deleteAfterBatch=false;await db.prepare('DELETE FROM watch_progress WHERE user_id=? AND title_id=?').bind(historyUser,lastId).run();}}});
 const current=helper(await readFile(path.join(projectRoot,'lib/server/viewer.ts'),'utf8'),['historyPage'],{database:snapshot.database,historyPageSize:24});
 const consistent=await current.historyPage(historyUser,{filter:'all',page:2});same([consistent.total,consistent.page,consistent.progress.length],[25,2,1],'A removal after the transaction cannot mix counts and page records.');same(snapshot.batches.at(-1),[1,1],'History returns one count and one bounded page in one batch.');
 const after=await current.historyPage(historyUser,{filter:'all',page:2});same([after.total,after.page,after.progress.length],[24,1,24],'The next read consistently clamps the now-empty final page.');
 const bounded=tracedDatabase(),collection=helper(await readFile(path.join(projectRoot,'lib/server/catalog-collections.ts'),'utf8'),['savedCollectionPage'],{database:bounded.database,libraryPageSize:24,samples:bundled.films,toCardFilm:record=>({id:record.id,title:record.title})});
 await collection.savedCollectionPage(userId(VIEWER),{q:'Catalog',type:'movie',sort:'year',page:2});
 same(bounded.batches.at(-1),[1,24],'Filtered selection returns one count and only 24 IDs.');
 same(bounded.reads.at(-1).rows,24,'Only the selected card records are returned; no complete episode data.');
 same((await db.batch(['titles','episodes','assets'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(result=>result.results),catalogBefore,'All search, removal and refusal tests preserve catalog/media records.');
 const css=await readFile(path.join(projectRoot,'app/cinema.css'),'utf8');check(css.includes('.library-toolbar input,.library-toolbar select')&&css.includes('@media(max-width:62rem){.library-toolbar')&&css.includes('@media(max-width:26rem){.library-toolbar'),'Controls include shared theme styling and narrow-layout rules.');
}finally{
 try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}
}
console.log('PASS: '+checks+' isolated saved-list checks. Real browser layout, accessibility and production capacity are not measured.');
