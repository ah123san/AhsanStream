// Bounded, mixed-identity bursts against a new loopback Worker/D1/R2 only.
import assert from 'node:assert/strict';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Media concurrency verification accepts no URL, count or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'media-burst-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),EDITOR=identity('editor','burst-editor@example.test'),SUPPORT=identity('support','burst-support@example.test'),SUSPENDED=identity('suspended','burst-suspended@example.test');
const viewers=Array.from({length:8},(_,i)=>identity('viewer-'+i,'burst-viewer-'+i+'@example.test'));
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-media-burst-'));
let runtime,db,origin,checks=0;
const same=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;},check=(a,label)=>{assert.ok(a,label);checks++;};
async function request(route,{user=OWNER,method='GET',headers={},body}={}){
 assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const h={Accept:'application/json',...(user||{}),...headers};if(method!=='GET')h.Origin=origin.origin;
 const started=performance.now(),response=await fetch(new URL(route,origin),{method,headers:h,body,redirect:'manual',signal:AbortSignal.timeout(15000)}),bytes=Buffer.from(await response.arrayBuffer());
 return {status:response.status,headers:response.headers,bytes,ms:performance.now()-started,json:()=>JSON.parse(bytes.toString('utf8'))};
}
const percentile=(values,fraction)=>Number(values.slice().sort((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*fraction)-1)].toFixed(1));
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-media-burst'});origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'The fixture owner initializes through existing identity.');
 for(const user of [...viewers,EDITOR,SUPPORT,SUSPENDED])same((await request('/profile',{user})).status,200,'Fixture accounts initialize through existing identity.');
 await db.batch([
  db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),
  db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),
  db.prepare("UPDATE members SET role='admin',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])
 ]);
 const video=await readFile(path.join(projectRoot,'public/media/sintel-trailer.mp4')),storage=await runtime.getR2Bucket('BUCKET');
 for(const id of ['public','private']){
  await storage.put('media-burst/'+id,video);
  await db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES (?,?,?,?,'video','video/mp4',?,'ready',1)").bind(id,OWNER['oai-authenticated-user-id'],'media-burst/'+id,id+'.mp4',video.length).run();
  await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_asset,created_at,updated_at) VALUES (?,?,'movie',2026,'52 sec','Fixture video',?,'English',?,?,1,1)").bind('burst-'+id,'Burst '+id,JSON.stringify(['Drama']),id==='public'?'published':'draft',id).run();
 }
 const before=(await db.batch(['titles','episodes','assets'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(item=>item.results);
 const scenarios=[
  {route:'/assets/private',user:EDITOR,status:206,cache:'private, no-store'},
  {route:'/assets/private?download=1',user:OWNER,status:206,cache:'private, no-store',attachment:true},
  {route:'/assets/private',user:viewers[0],status:404,cache:'private, no-store'},
  {route:'/assets/public',user:null,status:206,cache:'private, no-store'},
  {route:'/assets/public',user:viewers[1],status:206,cache:'private, no-store'},
  {route:'/assets/public',user:SUSPENDED,status:403,cache:'private, no-store'},
  {route:'/assets/private',user:SUPPORT,status:404,cache:'private, no-store'},
  {route:'/assets/public?download=1',user:viewers[2],status:403,cache:'private, no-store'}
 ];
 console.log('Checking mixed private/public range bursts alongside independent viewer saves.');
 const report=[];
 for(const concurrency of [1,4,8,16]){
  const timings=[];
  for(let wave=0;wave<3;wave++){
   const media=Array.from({length:concurrency},async(_,index)=>{
    const scenario=scenarios[(index+wave*3)%scenarios.length],offset=(index*7937+wave*65536)%(video.length-4096),result=await request(scenario.route,{user:scenario.user,headers:{Range:'bytes='+offset+'-'+(offset+4095)}});
    same(result.status,scenario.status,'Each concurrent media request retains its own identity/permissions.');
    same(result.headers.get('Cache-Control'),scenario.cache,'Concurrent responses retain their correct private/public cache policy.');
    if(scenario.status===206){
     same(result.headers.get('Content-Range'),'bytes '+offset+'-'+(offset+4095)+'/'+video.length,'Concurrent seek ranges remain exact.');
     same(result.bytes,video.subarray(offset,offset+4096),'Concurrent authorized seek responses contain the exact object bytes.');
     // A streaming GET can use chunked transport; byte equality above still
     // requires exactly 4096 bytes. Reject a misleading length if supplied.
     check(result.headers.get('Content-Length')===null||result.headers.get('Content-Length')==='4096','Concurrent seek responses never advertise an incorrect length.');
     if(scenario.attachment)check(result.headers.get('Content-Disposition')?.startsWith('attachment;'),'Owner range downloads retain attachment behavior.');
    }else check(!result.headers.has('Content-Range')&&result.bytes.length<1024,'Denied requests contain no streamed video range.');
    timings.push(result.ms);
   });
   const saves=viewers.map(async(user,index)=>{
    const position=10+index+wave;
    const progress=await request('/api/progress',{user,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({titleId:'burst-public',position,duration:52})});
    same(progress.status,200,'Concurrent progress writes still succeed for each active viewer.');same(progress.json().saved,true,'Progress completion is confirmed.');
    const profile=await request('/api/account/profile',{user,method:'POST',body:new URLSearchParams({display_name:'Viewer '+index+' wave '+wave,avatar_color:'emerald',avatar_style:'initials'})});
    same(profile.status,200,'Concurrent profile updates still succeed for their own viewer.');
    const exported=await request('/api/account/export',{user});same(exported.status,200,'Own exports remain available during media bursts.');
    const data=exported.json();same(data.profile.userId,user['oai-authenticated-user-id'],'Parallel exports retain the trusted account identity.');same(data.profile.name,'Viewer '+index+' wave '+wave,'Parallel profile reads see the confirmed own update.');
    same(data.watchHistory.map(row=>[row.title_id,row.position]),[['burst-public',position]],'Parallel exports include exactly the viewer’s own confirmed progress.');
    check(/no-store/.test(exported.headers.get('Cache-Control')||''),'Parallel account exports remain non-cacheable.');
   });
   await Promise.all([...media,...saves]);
  }
  report.push({mediaConcurrency:concurrency,mediaRequests:timings.length,viewerWritesPerWave:16,ownExportsPerWave:8,p50MediaMs:percentile(timings,.5),p95MediaMs:percentile(timings,.95)});
 }
 const progress=(await db.prepare('SELECT user_id,title_id,position,duration FROM watch_progress ORDER BY user_id').all()).results;
 same(progress.length,8,'All eight viewers retain separate saved positions.');
 for(const [index,user] of viewers.entries())same(progress.find(row=>row.user_id===user['oai-authenticated-user-id']),{user_id:user['oai-authenticated-user-id'],title_id:'burst-public',position:12+index,duration:52},'Final saved progress remains complete and user-scoped.');
 const after=(await db.batch(['titles','episodes','assets'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(item=>item.results);same(after,before,'Mixed bursts preserve catalog/media metadata.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture references remain intact.');
 console.log(JSON.stringify({scope:'One ephemeral local Worker, synthetic loopback media bursts mixed with saves/exports. No decoding, sustained load, hosted dispatch, production capacity or delivery cost measurement.',runs:report}));
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated concurrent-media byte/range, identity, cache-policy, progress/profile and export-preservation checks.');
