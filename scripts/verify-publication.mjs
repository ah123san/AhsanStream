// Publication, media lifetime and series navigation on fresh disposable D1/R2.
// Accepts no live URL, user backup or existing state path.
import assert from 'node:assert/strict';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
import { publicationGuardChecks } from './publication-guard-checks.mjs';
if(process.argv.length!==2)throw new Error('Publication verification accepts no target or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':`publication-fixture-${id}`,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),EDITOR=identity('editor','publication-editor@example.test'),VIEWER=identity('viewer','publication-viewer@example.test'),SUPPORT=identity('support','publication-support@example.test'),SUSPENDED=identity('suspended','publication-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-publication-'));
let runtime,db,storage,checks=0,sequence=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,{user=OWNER,method='GET',data,json=false,native=false,origin:sourceOrigin}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};
 if(method!=='GET'){headers.Origin=sourceOrigin||origin.origin;headers['Content-Type']=json?'application/json':Buffer.isBuffer(data)?'application/octet-stream':'application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?(json?JSON.stringify(data):Buffer.isBuffer(data)?data:new URLSearchParams(data)):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function get(route,user=OWNER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(route,data,{user=OWNER,status=200,native=false,json=false,contains}={}){
 const result=await request(route,{user,method:'POST',data,native,json});same(result.status,status,route);if(contains)check(result.text.includes(contains),contains);return result;
}
const titleData=(title,type='movie',status='draft',video={})=>({title,type,status,year:'2026',duration:'52 sec',description:'Private fixture description & <text>.',genres:'Fixture',language:'English',...video});
async function createTitle(data){const result=await post('/api/admin/catalog',data);return result.json().redirect.match(/^\/admin\/([^?]+)/)[1];}
async function storedTitle(id){return db.prepare('SELECT * FROM titles WHERE id=?').bind(id).first();}
async function events(action,id){return (await db.prepare('SELECT COUNT(*) AS n FROM audit_events WHERE action=? AND target_id=?').bind(action,id).first()).n;}
async function addAsset({id=`publication-asset-${++sequence}`,kind='video',status='ready',type=kind==='video'?'video/mp4':kind==='poster'?'image/png':'text/vtt',bytes,size=bytes?.length||52,put=true,uploadId=null}={}){
 const key=`publication/${id}`;await db.prepare('INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,upload_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id,OWNER['oai-authenticated-user-id'],key,`${id}.${kind==='video'?'mp4':kind==='poster'?'png':'vtt'}`,kind,type,size,status,uploadId,2000000000).run();
 if(put)await storage.put(key,bytes||Buffer.alloc(size),{httpMetadata:{contentType:type}});return {id,key,size};
}
async function seedSeries(id,counts,status='draft',asset=null){
 await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,`PRIVATE series ${id}`,'series',2026,'Episodes','Private fixture series.','["Fixture"]','English',status,2000000000,2000000000).run();
 const episodes=counts.flatMap((count,index)=>Array.from({length:count},(_,offset)=>({id:`${id}-s${index+1}-e${offset+1}`,titleId:id,season:index+1,number:offset+1,title:`Episode ${index+1}-${offset+1}`})));
 await db.batch(episodes.map(episode=>db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration,description,video_asset,video_url) VALUES (?,?,?,?,?,?,?,?,?)').bind(episode.id,id,episode.season,episode.number,episode.title,'52 sec','Episode fixture.',asset,asset?null:'/media/sintel-trailer.mp4')));return episodes;
}
function episodeLinks(html,className){return [...html.matchAll(/<a\b([^>]+)>/g)].filter(match=>new RegExp(`class="[^"]*\\b${className}\\b`).test(match[1])).map(match=>match[1].match(/href="([^"]+)"/)[1]);}
function adminRows(html){const section=html.match(/<div class="admin-panel episode-admin-list">([\s\S]*?)<\/div><nav/);assert.ok(section,'Admin episode list exists.');return [...section[1].matchAll(/<article\b/g)].length;}
const episodeData=(titleId,number,video={})=>({title_id:titleId,season:'1',number:String(number),title:`New episode ${number}`,duration:'52 sec',...video});
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-publication-fixture'});db=await runtime.getD1Database('DB');storage=await runtime.getR2Bucket('BUCKET');
 const existing=await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();check(!existing.results.some(record=>['titles','members','assets'].includes(record.name)),'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',`${entry.tag}.sql`),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 console.log('Checking publication failure preservation and staff privacy.');
 await get('/admin');for(const user of [EDITOR,VIEWER,SUPPORT,SUSPENDED])await get('/profile',user);
 await db.batch([db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='editor',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 const videoBytes=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4'));
 const good=await addAsset({bytes:videoBytes}),missing=await addAsset({bytes:videoBytes,put:false}),mismatch=await addAsset({bytes:videoBytes,size:videoBytes.length+1}),incomplete=await addAsset({bytes:videoBytes,status:'uploading'}),poster=await addAsset({kind:'poster',bytes:Buffer.from([137,80,78,71,13,10,26,10])}),wrongType=await addAsset({bytes:videoBytes,type:'text/plain'});
 for(const [file,message] of [[missing,'missing from storage'],[mismatch,'size differs']]){
  const data=titleData(`PRIVATE broken movie ${file.id}`,'movie','draft',{video_asset:file.id}),id=await createTitle(data),before=await storedTitle(id),audit=await events('catalog.update',id);
  await post('/api/admin/catalog',{...data,id,status:'published'},{status:400,contains:message});same(await storedTitle(id),before,'Failed publication preserves every title field.');same(await events('catalog.update',id),audit,'Failed publication writes no successful audit.');
  check((await get(`/admin/${id}/review`)).includes(message),'Review identifies the actual storage issue.');
  same((await request(`/watch/${id}`,{user:VIEWER})).status,404,'Draft playback remains private.');
  for(const user of [VIEWER,SUPPORT,SUSPENDED]){const denied=await request(`/admin/${id}/review`,{user});same(denied.status,404,'Only active catalog staff can review.');check(!denied.text.includes(data.title),'Denied review hides private title metadata.');}
  const anonymous=await request(`/admin/${id}/review`,{user:null});same(anonymous.status,307,'Anonymous review goes to native sign-in.');check(anonymous.headers.get('Location').startsWith('/signin-with-chatgpt?'),'Native sign-in is retained.');
 }
 await post('/api/admin/catalog',titleData('Wrong type movie','movie','published',{video_asset:wrongType.id}),{status:400,contains:'wrong file type'});
 const seriesId='publication-series',episodes=await seedSeries(seriesId,[36,29,7],'draft',good.id),seriesData={...titleData('PRIVATE series publication-series','series'),id:seriesId};
 for(const [asset,message] of [[poster,'wrong file type'],[incomplete,'not complete'],[missing,'missing from storage'],[mismatch,'size differs'],[wrongType,'wrong file type']]){
  await db.prepare('UPDATE episodes SET video_asset=? WHERE id=?').bind(asset.id,episodes[16].id).run();const before=await storedTitle(seriesId),audit=await events('catalog.update',seriesId);
  await post('/api/admin/catalog',{...seriesData,status:'published'},{status:400,contains:message});same(await storedTitle(seriesId),before,'Invalid episode cannot publish or alter its series.');same(await events('catalog.update',seriesId),audit,'Invalid episode produces no success audit.');
  check((await get(`/admin/${seriesId}/review`)).includes(message),'Episode review locates the problematic file.');
  if([poster.id,incomplete.id,wrongType.id].includes(asset.id)){const catalogCheck=await get('/admin/checks');check(catalogCheck.includes('1 episodes need a completed video or link.'),'Catalog checks reject wrong-kind, incomplete and wrong-content uploads.');}
 }
 await db.prepare("UPDATE episodes SET video_asset=NULL,video_url='/assets/no-such-fixture' WHERE id=?").bind(episodes[16].id).run();
 check((await get('/admin/checks')).includes('1 episodes need a completed video or link.'),'Catalog checks detect unavailable legacy upload links.');
 await post('/api/admin/catalog',{...seriesData,status:'published'},{status:400,contains:'no longer exists'});
 await db.prepare("UPDATE episodes SET video_url='http://invalid.example.test/video.mp4' WHERE id=?").bind(episodes[16].id).run();
 await post('/api/admin/catalog',{...seriesData,status:'published'},{status:400,contains:'media link is invalid'});
 await db.prepare('UPDATE episodes SET video_url=NULL WHERE id=?').bind(episodes[16].id).run();
 await db.prepare('UPDATE episodes SET video_asset=? WHERE id=?').bind(incomplete.id,episodes[16].id).run();
 const brokenSelected=await get(`/admin/${seriesId}?episode=${episodes[16].id}`);check(brokenSelected.includes('Unavailable selected video'),'An unavailable selected file is not silently detached by the form.');
 await db.prepare('UPDATE episodes SET video_asset=? WHERE id=?').bind(good.id,episodes[16].id).run();
 await post('/api/admin/catalog',{...seriesData,status:'published'},{user:EDITOR});same((await storedTitle(seriesId)).status,'published','An active editor can publish a complete series.');
 const review=await get(`/admin/${seriesId}/review`,EDITOR);check(review.includes('72 episodes')&&review.includes('Uploaded file present'),'Review shows the series and verified file results.');
 console.log('Checking bounded admin pages, selection and native return paths.');
 for(const [page,count] of [[1,25],[2,25],[3,22],[999,22]]){const html=await get(`/admin/${seriesId}?ep_page=${page}`);same(adminRows(html),count,'The admin renders only its bounded episode page.');}
 for(const [season,page,count] of [[1,1,25],[1,2,11],[2,2,4],[3,1,7]]){const html=await get(`/admin/${seriesId}?season=${season}&ep_page=${page}`);same(adminRows(html),count,'Season filters retain only matching admin rows.');}
 const selected=await get(`/admin/${seriesId}?season=3&episode=${episodes[35].id}`);check(selected.includes(`name="id" value="${episodes[35].id}"`),'The selected editor loads an episode outside its visible page.');check(selected.includes('name="return_to" value="/admin/publication-series?season=3"'),'The editor retains its list context.');
 const otherEpisodes=await seedSeries('publication-other',[1]);same((await request(`/admin/${seriesId}?episode=${otherEpisodes[0].id}`)).status,404,'A selected episode must belong to this title.');
 const duplicate=await post('/api/admin/episodes',{...episodeData(seriesId,1,{video_asset:good.id}),return_to:`/admin/${seriesId}?season=2&ep_page=2`},{status:400,native:true,contains:'already'});check(duplicate.text.includes(`/admin/${seriesId}?season=2&amp;ep_page=2`),'Native errors return to the safe filtered page.');
 const newEpisode={title_id:seriesId,season:'2',number:'30',title:'Episode 2-30',video_asset:good.id,return_to:`/admin/${seriesId}?season=2&ep_page=2`};
 const added=await post('/api/admin/episodes',newEpisode);same(added.json().redirect,`/admin/${seriesId}?season=2&ep_page=2&notice=episode-saved#episode-list`,'Enhanced save retains season/page.');
 const newRow=await db.prepare('SELECT id FROM episodes WHERE title_id=? AND season=2 AND number=30').bind(seriesId).first();
 const removed=await post('/api/admin/episodes',{title_id:seriesId,id:newRow.id,action:'delete',confirm:'yes',return_to:newEpisode.return_to},{native:true,status:303});same(removed.headers.get('Location'),`/admin/${seriesId}?season=2&ep_page=2&notice=episode-deleted#episode-list`,'Native removal retains season/page.');
 for(const unsafe of ['https://outside.example','//outside.example',`/admin/${seriesId}?ep_page=10001`,`/admin/${seriesId}?season=2&next=outside`,`/admin/${seriesId}?ep_page=2&ep_page=3`,`/admin/${seriesId}#episode-form`,'/admin/publication-other?ep_page=2']){
  const result=await post('/api/admin/episodes',{...episodeData(seriesId,2,{video_asset:good.id}),return_to:unsafe},{status:400,native:true});check(result.text.includes(`href="/admin/${seriesId}"`),'Unsafe return targets use the title editor.');check(!result.text.includes('href="https://outside'),'Native error links cannot leave the website.');
 }
 const tail=await seedSeries('publication-tail',[26]),tailRemoved=await post('/api/admin/episodes',{title_id:'publication-tail',id:tail.at(-1).id,action:'delete',confirm:'yes',return_to:'/admin/publication-tail?ep_page=2'});check(tailRemoved.json().redirect.includes('ep_page=2'),'Deletion keeps its requested page.');const clamped=await get('/admin/publication-tail?ep_page=2');same(adminRows(clamped),25,'Deleting a final page clamps to a populated page.');check(clamped.includes('Page 1 / 1'),'The clamped page label is correct.');
 console.log('Checking viewer seasons, active episode pages and adjacent episodes.');
 for(const [query,expected] of [['',episodes.slice(0,20)],['?ep_page=2',episodes.slice(20,36)],['?season=2',episodes.slice(36,56)],['?season=2&ep_page=999',episodes.slice(56,65)],['?season=3',episodes.slice(65)],['?season=999',episodes.slice(0,20)],['?season=2&season=3',episodes.slice(0,20)]]){
  const html=await get(`/title/${seriesId}${query}`,VIEWER);same(episodeLinks(html,'episode-row'),expected.map(episode=>`/watch/${seriesId}?episode=${episode.id}`),'Title pages contain only the chosen season/page.');check(html.includes('Choose season'),'Season selection is available without a new script.');
 }
 const active=episodes[59],watch=await get(`/watch/${seriesId}?episode=${active.id}`,VIEWER);same(episodeLinks(watch,'queue-item'),episodes.slice(56,65).map(episode=>`/watch/${seriesId}?episode=${episode.id}`),'The watch queue opens on the active episode’s page.');check(watch.includes('aria-current="page"')&&watch.includes('Previous episode:'),'Current and previous episode controls render.');check(watch.includes(`name="episode" value="${active.id}"`),'Season selection preserves the playing episode.');
 const alternate=await get(`/watch/${seriesId}?episode=${active.id}&season=1&ep_page=2`,VIEWER);same(episodeLinks(alternate,'queue-item'),episodes.slice(20,36).map(episode=>`/watch/${seriesId}?episode=${episode.id}`),'Browsing another season preserves the active player.');check(alternate.includes('Show current episode')&&alternate.includes(`data-episode-id="${active.id}"`),'The viewer can return to the current episode without selecting another video.');
 const boundary=await get(`/watch/${seriesId}?episode=${episodes[64].id}`,VIEWER);check(boundary.includes(`Next episode: ${episodes[65].title}`),'Next episode crosses a season boundary.');
 await post('/api/account/preferences',{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'},{user:VIEWER});const ur=await get(`/watch/${seriesId}?episode=${active.id}`,VIEWER);check(ur.includes('Season chunein')&&ur.includes('Season dekhein')&&ur.includes('Pichla episode'),'Viewer controls follow Roman Urdu preferences.');
 console.log('Checking local asset aliases, in-use protection and pending removals.');
 const alias=await addAsset({bytes:videoBytes}),aliasMovie=await createTitle(titleData('Alias movie','movie','published',{video_url:`/assets/${alias.id}`}));same((await storedTitle(aliasMovie)).video_asset,alias.id,'A pasted upload link becomes a validated upload reference.');same((await storedTitle(aliasMovie)).video_url,null,'The duplicate alias is normalized.');
 await db.prepare('UPDATE titles SET video_asset=NULL,video_url=? WHERE id=?').bind(`/assets/${alias.id}`,aliasMovie).run();
 same((await request(`/assets/${alias.id}`,{user:VIEWER})).status,200,'Legacy published upload links are visible to viewers.');await post('/api/admin/assets',{id:alias.id,confirm:'yes'},{status:400,contains:'used by a title'});check(await storage.head(alias.key),'A used legacy-linked file is preserved.');
 const aliasList=await get(`/admin/media?q=${alias.id}`);check(aliasList.includes('In use'),'Legacy-linked assets are shown as in use.');check(!aliasList.includes(`href="/admin/media/${alias.id}"`),'Used assets offer no removal action.');
 await post('/api/admin/catalog',titleData('Missing upload alias','movie','published',{video_url:'/assets/no-such-fixture'}),{status:400,contains:'completed video'});
 await post('/api/admin/catalog',titleData('Wrong poster alias','movie','draft',{poster_url:`/assets/${good.id}`}),{status:400,contains:'completed poster'});
 const pending=await addAsset({bytes:videoBytes,status:'deleting'}),pendingList=await get('/admin/media?status=deleting');check(pendingList.includes('Removal pending')&&pendingList.includes('Finish removal'),'Interrupted removal is visible and retryable.');
 await post('/api/admin/catalog',titleData('Cannot attach removing file','movie','draft',{video_asset:pending.id}),{status:400,contains:'completed video'});
 await post('/api/admin/upload',{action:'complete',id:pending.id},{json:true,status:409,contains:'being removed'});
 await post('/api/admin/assets',{id:pending.id,confirm:'no'},{status:400});await post('/api/admin/assets',{id:pending.id,confirm:'yes'},{user:VIEWER,status:403});check(await storage.head(pending.key),'Unconfirmed/unauthorized removal preserves the file.');
 await post('/api/admin/assets',{id:pending.id,confirm:'yes'});same(await db.prepare('SELECT id FROM assets WHERE id=?').bind(pending.id).first(),null,'Confirmed retry removes the metadata.');same(await storage.head(pending.key),null,'Confirmed retry cleans up storage.');same(await events('media.delete',pending.id),1,'One successful removal is audited.');
 const hosted=await createTitle(titleData('Hosted link movie','movie','published',{video_url:'https://hosted.example.test/movie.m3u8'}));check((await get(`/admin/${hosted}/review`)).includes('test playback directly'),'Hosted links remain explicitly unverified by storage checks.');
 console.log('Checking concurrent publication, deletion and file attachment.');
 for(let round=0;round<6;round++){
  const id=`publication-race-${round}`;await seedSeries(id,[2],'draft',good.id);
  const decisions=await Promise.all([request('/api/admin/catalog',{method:'POST',data:{...titleData(`PRIVATE series ${id}`,'series','published'),id}}),request('/api/admin/episodes',{method:'POST',user:EDITOR,data:episodeData(id,3)})]);
  check(decisions.every(result=>[200,400,409].includes(result.status)),'Concurrent publication decisions return a safe result.');
  const title=await storedTitle(id),bad=(await db.prepare("SELECT COUNT(*) AS n FROM episodes WHERE title_id=? AND video_asset IS NULL AND COALESCE(video_url,'')='' ").bind(id).first()).n;
  check(title.status!=='published'||bad===0,'No publication race exposes an episode without video.');same(await events('catalog.update',id),decisions[0].status===200?1:0,'Only successful publication is audited.');
  const deletionId=`publication-delete-${round}`,items=await seedSeries(deletionId,[2],'published',good.id);
  await db.batch(items.map(episode=>db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(VIEWER['oai-authenticated-user-id'],deletionId,episode.id,10,52,2000000000)));
  const removals=await Promise.all(items.map((episode,index)=>request('/api/admin/episodes',{method:'POST',user:index?EDITOR:OWNER,data:{title_id:deletionId,id:episode.id,action:'delete',confirm:'yes'}})));
  same(removals.filter(result=>result.status===200).length,1,'Concurrent removals keep the final published episode.');check(removals.every(result=>[200,400,409].includes(result.status)),'The losing removal returns a clear conflict.');same((await db.prepare('SELECT COUNT(*) AS n FROM episodes WHERE title_id=?').bind(deletionId).first()).n,1,'A published series retains one episode.');same((await db.prepare('SELECT COUNT(*) AS n FROM watch_progress WHERE title_id=?').bind(deletionId).first()).n,1,'The remaining episode’s history is preserved.');same((await Promise.all(items.map(episode=>events('episode.delete',episode.id)))).reduce((a,b)=>a+b),1,'Only the successful episode removal is audited.');
  const file=await addAsset({bytes:videoBytes}),movie=await createTitle(titleData(`Attachment race ${round}`));
  const attachment=await Promise.all([request('/api/admin/catalog',{method:'POST',data:{...titleData(`Attachment race ${round}`,'movie','draft',{video_asset:file.id}),id:movie}}),request('/api/admin/assets',{method:'POST',user:EDITOR,data:{id:file.id,confirm:'yes'}})]);
  check(attachment.every(result=>[200,400,409].includes(result.status)),'Attachment/removal returns only success or conflict.');check(!(attachment[0].status===200&&attachment[1].status===200),'The same file cannot be attached and removed concurrently.');
  const saved=await storedTitle(movie);if(saved.video_asset){check(await storage.head(file.key),'An attached file retains its bytes.');same((await db.prepare('SELECT status FROM assets WHERE id=?').bind(file.id).first()).status,'ready','An attached file remains ready.');}else same(saved.video_asset,null,'A failed attachment leaves the title intact.');
 }
 console.log('Checking repeated upload completion and completion/removal races.');
 async function beginUpload(name){const start=await post('/api/admin/upload',{action:'start',name,kind:'video',size:videoBytes.length,contentType:'video/mp4'},{status:201,json:true});const id=start.json().id;const part=await request(`/api/admin/upload?id=${id}&part=1`,{method:'PUT',data:videoBytes});same(part.status,200,'Fixture video part uploads.');return id;}
 const repeated=await beginUpload('repeat-complete.mp4'),completed=await Promise.all([request('/api/admin/upload',{method:'POST',json:true,data:{action:'complete',id:repeated}}),request('/api/admin/upload',{method:'POST',json:true,data:{action:'complete',id:repeated}})]);same(completed.map(result=>result.status),[200,200],'Concurrent completion confirms the same upload.');same(await events('media.upload',repeated),1,'Concurrent completion writes one upload audit.');
 for(let round=0;round<3;round++){
  const id=await beginUpload(`remove-complete-${round}.mp4`),file=await db.prepare('SELECT * FROM assets WHERE id=?').bind(id).first();
  const results=await Promise.all([request('/api/admin/upload',{method:'POST',json:true,data:{action:'complete',id}}),request('/api/admin/assets',{method:'POST',user:EDITOR,data:{id,confirm:'yes'}})]);
  check([200,409,503].includes(results[0].status)&&[200,409].includes(results[1].status),'Completion/removal has a bounded result.');
  if(results[1].status!==200)await post('/api/admin/assets',{id,confirm:'yes'});
  same(await db.prepare('SELECT id FROM assets WHERE id=?').bind(id).first(),null,'A removed upload cannot reappear as ready.');same(await storage.head(file.object_key),null,'Removed completion leaves no media object.');same(await events('media.delete',id),1,'Removal has one successful audit.');
 }
 checks+=await publicationGuardChecks({db,storage,user:{userId:OWNER['oai-authenticated-user-id'],email:OWNER['oai-authenticated-user-email'],displayName:'Local fixture',fullName:null},videoBytes});
 const protectedTitle=await storedTitle(seriesId),offOrigin=await request('/api/admin/catalog',{method:'POST',origin:'https://outside.example',data:{...seriesData,status:'draft'}});same(offOrigin.status,403,'Catalog writes require same-origin submission.');same(await storedTitle(seriesId),protectedTitle,'Rejected origin preserves the title.');
 const users=await db.prepare('SELECT user_id,role,status FROM members ORDER BY user_id').all();same(users.results.find(record=>record.user_id===VIEWER['oai-authenticated-user-id']).role,'member','Viewer role is preserved.');same(users.results.find(record=>record.user_id===SUSPENDED['oai-authenticated-user-id']).status,'suspended','Suspended access is preserved.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'All fixture references remain valid.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log(`PASS: ${checks} isolated publication/media/episode checks. Real browser codecs, layout and service load remain separate.`);
