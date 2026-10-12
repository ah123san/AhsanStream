// Built Worker + real SDK compatibility, isolation and lifecycle fixtures.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes,createHash} from 'node:crypto';
import ts from 'typescript';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Protocol fixtures accept no live inputs.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-viewer-v1-'));
let runtime,checks=0,outbound=0,origin,db;
const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
const ok=(a,label)=>{assert.ok(a,label);checks++;};
const rejected=async(fn,status,label)=>{await assert.rejects(fn,e=>e.status===status,label);checks++;};
const users={owner:{'oai-authenticated-user-id':'v1-owner','oai-authenticated-user-email':'ahsanhameed451@gmail.com'},viewer:{'oai-authenticated-user-id':'v1-viewer','oai-authenticated-user-email':'viewer@example.test'},other:{'oai-authenticated-user-id':'v1-other','oai-authenticated-user-email':'other@example.test'}};
async function request(route,{user,token,method='GET',json,form,headers={}}={}){
 const h={Accept:'application/json',Connection:'close',...(user?users[user]:{}),...headers};
 if(token)h.Authorization='Bearer '+token;
 if(user&&method!=='GET')h.Origin=origin.origin;
 let body;if(json!==undefined){body=JSON.stringify(json);h['Content-Type']='application/json';}
 if(form){body=new URLSearchParams(form);h['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers:h,body,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=await response.text();return {status:response.status,headers:response.headers,text,data:()=>JSON.parse(text)};
}
try{
 await writeFile(path.join(temporary,'package.json'),'{"type":"module"}');
 for(const name of ['api','connect','protocol'])await writeFile(path.join(temporary,name+'.js'),ts.transpileModule(await readFile(path.join(projectRoot,'clients/shared/'+name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from '(\.\/(?:connect|protocol))'/g,"from '$1.js'"));
 const {StreamClient}=await import(pathToFileURL(path.join(temporary,'api.js')).href);
 const {parseViewerContract,validateViewerReply}=await import(pathToFileURL(path.join(temporary,'protocol.js')).href);
 const product=JSON.parse(await readFile(path.join(projectRoot,'public/version.json'),'utf8'));
 const closed=await createVerificationRuntime({persistRoot:path.join(temporary,'closed'),name:'ahsan-v1-closed',outboundService:async()=>{outbound++;return new Response('',{status:502});}});
 try{
  const r=await closed.dispatchFetch('https://fixture.invalid/api/v1/client/contract');eq(r.status,200);const c=parseViewerContract(await r.json());
  eq(c.nativeEnabled,false,'Fixed compatibility metadata remains readable without opening viewer access.');eq(c.productVersion,product.version);eq(c.channel,'prelaunch');eq(c.scope,'viewer');
  ok(!JSON.stringify(c).includes('token')&&!JSON.stringify(c).includes('@'),'Public metadata carries no account or credential.');
  for(const route of ['account','activate'])eq((await closed.dispatchFetch('https://fixture.invalid/api/v1/client/'+route,{method:route==='activate'?'POST':'GET',...(route==='activate'?{headers:{'Content-Type':'application/json'},body:'{}'}:{})})).status,503);
 }finally{await closed.dispose();}
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'enabled'),name:'ahsan-v1-enabled',runtimeBindings:{STREAM_NATIVE_CLIENTS_ENABLED:'1'},outboundService:async()=>{outbound++;return new Response('',{status:502});}});
 origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const e of journal.entries)await db.batch((await readFile(path.join(projectRoot,'drizzle',e.tag+'.sql'),'utf8')).split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 for(const user of Object.keys(users))eq((await request('/profile',{user})).status,200);
 await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_url,created_at,updated_at) VALUES ('v1-film','V1 film','movie',2026,'10 min','Fixture','[\"Drama\"]','English','published','https://fixture.invalid/movie.mp4',1,1),('v1-draft','Private draft','movie',2026,'10 min','Fixture','[]','English','draft','https://fixture.invalid/draft.mp4',1,1)").run();
 const contractResponse=await request('/api/v1/client/contract'),contract=parseViewerContract(contractResponse.data());eq(contract.nativeEnabled,true);eq(contractResponse.headers.get('X-Ahsan-API-Version'),'1');
 const cors=await request('/api/v1/client/contract',{headers:{Origin:'ahsan://app'}});eq(cors.headers.get('Access-Control-Allow-Origin'),'ahsan://app');ok(cors.headers.get('Access-Control-Expose-Headers').includes('X-Ahsan-API-Version'));
 const preflight=await request('/api/v1/client/account',{method:'OPTIONS',headers:{Origin:'ahsan://app','Access-Control-Request-Headers':'Authorization,X-Ahsan-API-Version'}});eq(preflight.status,204);ok(preflight.headers.get('Access-Control-Allow-Headers').includes('X-Ahsan-API-Version'));
 eq((await request('/api/v1/client/contract',{headers:{Origin:'https://attacker.invalid'}})).status,403);
 const verifier=randomBytes(32).toString('hex'),challenge=createHash('sha256').update(verifier).digest('hex');
 const pending=await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'connect',confirm:'yes',label:'V1 app',challenge}});eq(pending.status,200);
 const code=pending.data().code,id=code.split('.')[1],before=await db.prepare('SELECT code_hash,activated_at FROM client_sessions WHERE id=?').bind(id).first();
 eq((await request('/api/v1/client/activate',{method:'POST',json:{code,verifier},headers:{'X-Ahsan-API-Version':'2'}})).status,409);
 eq(await db.prepare('SELECT code_hash,activated_at FROM client_sessions WHERE id=?').bind(id).first(),before,'Negotiation failure never consumes a connection code.');
 const activated=await request('/api/v1/client/activate',{method:'POST',json:{code,verifier},headers:{'X-Ahsan-API-Version':'1'}});eq(activated.status,200);validateViewerReply('activate','POST',activated.data());checks++;
 const connection=activated.data(),token=connection.token;
 eq((await request('/api/client/activate',{method:'POST',json:{code,verifier}})).status,401,'Aliases share the same one-use redemption.');
 for(const route of ['account','catalog','library','history','title/v1-film','playback/v1-film']){
  const a=await request('/api/v1/client/'+route,{token}),b=await request('/api/client/'+route,{token});eq(a.status,200,route);eq(b.status,200);eq(a.data(),b.data(),'Versioned and legacy routes share exact records.');
  eq(a.headers.get('Cache-Control'),'private, no-store');eq(a.headers.get('X-Ahsan-API-Version'),'1');validateViewerReply(route,'GET',a.data());checks++;
 }
 eq((await request('/api/v1/client/account')).status,401);
 eq((await request('/api/v1/client/title/v1-draft',{token})).status,404);
 eq((await request('/api/admin/settings',{token,method:'POST',json:{},headers:{Origin:origin.origin}})).status,401,'Viewer credentials remain excluded from browser staff identity.');
 eq((await request('/api/v1/client/account',{token,headers:{'X-Ahsan-API-Version':'2'}})).status,409);
 eq((await request('/api/v1/client/library',{token,method:'POST',form:{action:'add',title_id:'v1-film',user_id:'v1-other'}})).status,200);
 eq((await request('/api/client/library',{token})).data().total,1);eq((await db.prepare("SELECT COUNT(*) AS n FROM library_items WHERE user_id='v1-other'").first()).n,0);
 eq((await request('/api/v1/client/progress',{token,method:'POST',json:{titleId:'v1-film',episodeId:'',position:77,duration:600}})).status,200);
 eq((await request('/api/client/playback/v1-film',{token})).data().position,77);
 eq((await request('/api/v1/client/preferences',{token,method:'POST',form:{section:'display',theme:'light',language:'en',textSize:'large',contrast:'high',cardSize:'compact'}})).status,200);
 eq((await request('/api/client/account',{token})).data().preferences.theme,'light');
 eq((await request('/api/v1/client/profile',{token,method:'POST',form:{display_name:'V1 viewer',avatar_color:'emerald',avatar_style:'initials'}})).status,200);
 eq((await request('/api/client/account',{token})).data().name,'V1 viewer');
 const calls=[],transport=async(url,options)=>{calls.push({url,options});return fetch(new URL(new URL(url).pathname+new URL(url).search,origin),options);};
 const sdk=new StreamClient('https://stream.example.test',transport);sdk.setConnection(connection);
 eq((await sdk.get('account')).userId,'v1-viewer');eq(calls[0].options.headers.Authorization,undefined,'Metadata negotiation does not disclose the viewer key.');eq(calls[1].options.headers['X-Ahsan-API-Version'],'1');eq(calls[1].options.credentials,'omit');eq(calls[1].options.redirect,'error');ok(calls[1].url.includes('/api/v1/client/account'));
 await sdk.get('library');eq(calls.filter(c=>c.url.endsWith('/contract')).length,1,'Successful negotiation is cached.');
 const reply=(value,status=200,version='1')=>Response.json(value,{status,headers:{'X-Ahsan-API-Version':version}});
 let legacyCalls=[];const legacy=new StreamClient('https://stream.example.test',async(url,options)=>{legacyCalls.push({url,options});return url.endsWith('/contract')?reply({error:'Missing'},404):reply({legacy:true});});legacy.setConnection(connection);eq(await legacy.get('account'),{legacy:true});ok(legacyCalls[1].url.includes('/api/client/account'));
 for(const status of [403,409,503]){let count=0;const blocked=new StreamClient('https://stream.example.test',async()=>{count++;return reply({error:'Blocked'},status);});blocked.setConnection(connection);await rejected(()=>blocked.get('account'),status);eq(count,1,'Rejected negotiation never silently downgrades.');}
 for(const patch of [{basePath:'https://attacker.invalid/'},{scope:'owner'},{apiVersion:2},{operations:[]},{limits:{responseBytes:0,captionBytes:0,requestTimeoutMs:0}}]){let count=0;const bad=new StreamClient('https://stream.example.test',async()=>{count++;return reply({...contract,...patch});});bad.setConnection(connection);await rejected(()=>bad.get('account'),502);eq(count,1,'Malicious/incompatible metadata cannot receive a key or trigger fallback.');}
 const disabled=new StreamClient('https://stream.example.test',async()=>reply({...contract,nativeEnabled:false}));disabled.setConnection(connection);await rejected(()=>disabled.get('account'),503);
 const validAccount=(await request('/api/v1/client/account',{token})).data();
 for(const value of [[],null,{...validAccount,userId:3},{...validAccount,preferences:{...validAccount.preferences,playbackSpeed:'1'}}]){const bad=new StreamClient('https://stream.example.test',async url=>reply(url.endsWith('/contract')?contract:value));bad.setConnection(connection);await rejected(()=>bad.get('account'),502,'Invalid success data is refused before app state changes.');}
 const wrongHeader=new StreamClient('https://stream.example.test',async()=>reply(contract,200,'2'));wrongHeader.setConnection(connection);await rejected(()=>wrongHeader.get('account'),409);
 let release,start;const begun=new Promise(r=>{start=r;});let signal;
 const slow=new StreamClient('https://stream.example.test',async(_url,options)=>{signal=options.signal;start();await new Promise(r=>{release=r;});return reply(validAccount);},'v1');slow.setConnection(connection);
 const late=slow.get('account');const denial=rejected(()=>late,409);await begun;slow.setConnection(null);ok(signal.aborted,'Account changes abort pending data requests.');release();await denial;
 let allowActivation,activationStarted;const began=new Promise(r=>{activationStarted=r;});
 const anonymous=new StreamClient('https://stream.example.test',async()=>{activationStarted();await new Promise(r=>{allowActivation=r;});return reply(connection);},'v1');anonymous.setConnection(connection);
 const activating=anonymous.activate(code,verifier);await began;anonymous.setConnection(null);allowActivation();eq(await activating,connection,'Late activation reaches the flow so a canceled login can revoke it.');
 const revoking=sdk.disconnect();sdk.setConnection(null);await revoking;eq((await request('/api/client/account',{token})).status,401,'Remote revocation survives immediate local sign-out and applies to both routes.');
 eq((await db.prepare('SELECT COUNT(*) AS n FROM members').first()).n,3,'No duplicate identity database is created.');eq(outbound,0,'All fixtures remain isolated.');
 console.log('PASS: '+checks+' versioned Worker, legacy compatibility, negotiation, schema, account cancellation and revocation checks.');
}finally{if(runtime)await runtime.dispose();await rm(temporary,{recursive:true,force:true});}
