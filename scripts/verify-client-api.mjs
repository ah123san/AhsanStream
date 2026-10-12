// Fresh built-Worker fixtures. No platform service token, live records or media.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Client verification accepts no live targets or credentials.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-client-api-'));
const identities={owner:{'oai-authenticated-user-id':'client-fixture-owner','oai-authenticated-user-email':'ahsanhameed451@gmail.com'},viewer:{'oai-authenticated-user-id':'client-fixture-viewer','oai-authenticated-user-email':'viewer@example.test'},other:{'oai-authenticated-user-id':'client-fixture-other','oai-authenticated-user-email':'other@example.test'}};
const uid=user=>identities[user]['oai-authenticated-user-id'];
let runtime,db,origin,checks=0,external=0;
const same=(a,b,message)=>{assert.deepEqual(a,b,message);checks++;};
const check=(a,message)=>{assert.ok(a,message);checks++;};
async function request(route,{user,token,method='GET',form,json,body,requestOrigin,headers={}}={}){
 const h={Accept:'application/json',Connection:'close',...(user?identities[user]:{}),...headers};
 if(token)h.Authorization='Bearer '+token;
 if(requestOrigin!==undefined)h.Origin=requestOrigin;else if(user&&method!=='GET')h.Origin=origin.origin;
 if(form){h['Content-Type']='application/x-www-form-urlencoded';body=new URLSearchParams(form);}
 if(json){h['Content-Type']='application/json';body=JSON.stringify(json);}
 const r=await fetch(new URL(route,origin),{method,headers:h,body,redirect:'manual',signal:AbortSignal.timeout(15000),...(body instanceof ReadableStream?{duplex:'half'}:{})});
 const text=await r.text();return {status:r.status,headers:r.headers,text,json:()=>JSON.parse(text)};
}
async function connection(user='viewer'){
 const verifier=randomBytes(32).toString('hex'),challenge=createHash('sha256').update(verifier).digest('hex');
 const created=await request('/api/client/devices',{user,method:'POST',form:{action:'connect',confirm:'yes',label:'Fixture device',challenge}});
 same(created.status,200,'Website-verified account creates its own app connection.');
 const code=created.json().code;
 const accepted=await request('/api/client/activate',{method:'POST',json:{code,verifier}});
 same(accepted.status,200,'The originating app redeems its PKCE connection.');
 return {...accepted.json(),code,verifier,id:accepted.json().token.split('.')[1]};
}
try{
 const closed=await createVerificationRuntime({persistRoot:path.join(temporary,'closed'),name:'ahsan-client-disabled',outboundService:async()=>{external++;return new Response('',{status:502});}});
 try{same((await closed.dispatchFetch('https://local.invalid/api/client/activate',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,503,'App connections are closed by default before any data or credential access.');}finally{await closed.dispose();}
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'enabled'),name:'ahsan-client-api',runtimeBindings:{STREAM_NATIVE_CLIENTS_ENABLED:'1'},outboundService:async()=>{external++;return new Response('',{status:502});}});
 origin=new URL(await runtime.ready);db=await runtime.getD1Database('DB');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const e of journal.entries)await db.batch((await readFile(path.join(projectRoot,'drizzle',e.tag+'.sql'),'utf8')).split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 for(const user of ['owner','viewer','other'])same((await request('/profile',{user})).status,200,'Independent existing website identity initializes.');
 await db.batch(['viewer','other'].map(user=>db.prepare("INSERT INTO profiles (user_id,display_name,avatar_color,avatar_style,preferences,created_at,updated_at) VALUES (?,'Existing','emerald','initials',?,1,1)").bind(uid(user),JSON.stringify({historyEnabled:true,rememberProgress:true,unknown:{keep:1}}))));
 await db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_url,created_at,updated_at) VALUES ('native-published','Published movie','movie',2026,'10 min','Fixture','[\"Drama\"]','English','published','https://fixture.invalid/movie.mp4',1,1),('native-draft','Private draft','movie',2026,'10 min','Private fixture','[]','English','draft','https://fixture.invalid/draft.mp4',1,1)").run();
 same((await request('/api/client/devices',{method:'POST',form:{action:'connect',confirm:'yes',challenge:'0'.repeat(64),label:'Fake'},requestOrigin:origin.origin})).status,401,'A supplied email/account ID cannot replace website authentication.');
 same((await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'connect',challenge:'0'.repeat(64),label:'No consent'}})).status,400,'Explicit website confirmation is required.');
 same((await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'connect',confirm:'yes',challenge:'0'.repeat(64),label:'Wrong origin'},requestOrigin:'https://attacker.invalid'})).status,403,'Cross-origin website connection is refused.');
 const returnState=randomBytes(16).toString('hex'),returnVerifier=randomBytes(32).toString('hex'),returnChallenge=createHash('sha256').update(returnVerifier).digest('hex');
 const destination='/profile/devices?'+new URLSearchParams({challenge:returnChallenge,platform:'mobile',state:returnState});
 const signedOut=await request(destination,{headers:{Accept:'text/html'}});
 same(signedOut.status,200,'A signed-out connection page renders using the existing identity provider.');
 check(signedOut.text.includes('/signin-with-chatgpt?return_to='+encodeURIComponent(destination)),'Sign-in retains the validated challenge, platform and state.');
 const signedIn=await request(destination,{user:'viewer',headers:{Accept:'text/html'}});
 check(signedIn.text.includes('name="platform" value="mobile"')&&signedIn.text.includes('name="state" value="'+returnState+'"'),'Consent form carries only validated app-return context.');
 const beforeInvalid=(await db.prepare('SELECT COUNT(*) AS n FROM client_sessions').first()).n;
 for(const patch of [{platform:'https://attacker.invalid',state:returnState},{platform:'mobile'},{platform:'mobile',state:[returnState,returnState]}])
  same((await request('/api/client/devices',{user:'viewer',method:'POST',body:new URLSearchParams(Object.entries({action:'connect',confirm:'yes',challenge:returnChallenge,label:'Invalid return',...patch}).flatMap(([key,value])=>(Array.isArray(value)?value:[value]).map(entry=>[key,entry]))),headers:{'Content-Type':'application/x-www-form-urlencoded'}})).status,400,'Invalid or duplicated callback fields fail before session creation.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM client_sessions').first()).n,beforeInvalid,'Refused callback input creates no session records.');
 for(const platform of ['mobile','desktop']){
  const approved=await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'connect',confirm:'yes',challenge:returnChallenge,label:'Return fixture',platform,state:returnState},headers:{Accept:'text/html'}});
  same(approved.status,200,'Browser approval produces an app-return page.');
  const matched=approved.text.match(/href="((?:ahsanstream|ahsan):\/\/connect\?[^"\s]+)"/);check(matched,'Only a fixed app destination is displayed.');
  const returned=new URL(matched[1].replaceAll('&amp;','&'));
  same(returned.protocol,platform==='mobile'?'ahsanstream:':'ahsan:','The app destination matches the requested supported platform.');same(returned.searchParams.get('state'),returnState,'Return retains its app-generated nonce.');
  check(!approved.text.includes(returnVerifier)&&!approved.text.includes('as1.'),'Approval contains neither a verifier nor a viewer bearer.');same(approved.headers.get('referrer-policy'),'no-referrer');check(approved.headers.get('content-security-policy').includes("default-src 'none'"),'Worker wrapper preserves the restrictive connection response policy.');same(approved.headers.get('cache-control'),'private, no-store');same(approved.headers.get('location'),null,'Approval never performs an automatic redirect with credentials.');
  const accepted=await request('/api/client/activate',{method:'POST',json:{code:returned.searchParams.get('code'),verifier:returnVerifier}});same(accepted.status,200,'The actual Worker redeems the returned code with its original verifier.');
  same((await request('/api/client/activate',{method:'POST',json:{code:returned.searchParams.get('code'),verifier:returnVerifier}})).status,401,'Returned codes remain one-use.');
  same((await request('/api/client/logout',{token:accepted.json().token,method:'POST',json:{}})).status,200,'Return-fixture connection can revoke itself.');
 }
 const verifier=randomBytes(32).toString('hex'),challenge=createHash('sha256').update(verifier).digest('hex');
 const pending=await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'connect',confirm:'yes',challenge,label:'PKCE test'}});same(pending.status,200,'A pending connection is admitted.');
 const code=pending.json().code,id=code.split('.')[1],record=await db.prepare('SELECT * FROM client_sessions WHERE id=?').bind(id).first();
 check(record.code_hash!==code&&record.code_hash===createHash('sha256').update(code).digest('hex'),'Only the hash of the activation code is stored.');
 same((await request('/api/client/activate',{method:'POST',json:{code,verifier:'a'.repeat(64)}})).status,401,'A stolen code without its original verifier cannot connect.');
 same((await request('/api/client/activate',{method:'POST',json:{code:code.replaceAll('.','x'),verifier}})).status,401,'Credential separators must be literal dots.');
 const activated=await request('/api/client/activate',{method:'POST',json:{code,verifier}});same(activated.status,200,'The correct verifier connects once.');
 const session={...activated.json(),id};same(session.scope,'viewer','Tokens are explicitly viewer-scoped.');
 const active=await db.prepare('SELECT * FROM client_sessions WHERE id=?').bind(id).first();same(active.code_hash,'','Redemption removes the activation hash.');same(active.token_hash,createHash('sha256').update(session.token).digest('hex'),'Only the bearer-token hash is stored.');
 same((await request('/api/client/activate',{method:'POST',json:{code,verifier}})).status,401,'Activation cannot be replayed.');
 same((await request('/api/client/account')).status,401,'Anonymous viewer API requests are refused.');
 same((await request('/api/client/account',{token:session.token.replaceAll('.','x')})).status,401,'Malformed bearer separators are refused.');
 const account=await request('/api/client/account',{token:session.token});same(account.status,200,'Native app reads the original website account.');same(account.json().userId,uid('viewer'),'The stable original account ID is retained.');same(account.json().name,'Existing','The existing profile is reused.');check(!('access' in account.json()),'The app response contains no staff permission payload.');
 const desktop=await request('/api/client/catalog',{token:session.token,requestOrigin:'ahsan://app'});same(desktop.status,200,'The packaged desktop origin can read the viewer catalog.');same(desktop.headers.get('access-control-allow-origin'),'ahsan://app','Desktop CORS is exact, not a wildcard.');same(desktop.headers.get('cache-control'),'private, no-store','Native account/catalog replies are private and uncached.');
 const catalog=desktop.json();check(catalog.items.some(t=>t.id==='native-published'),'Published titles appear.');check(!catalog.items.some(t=>t.id==='native-draft'),'Draft titles stay private.');check(!catalog.items.some(t=>'video' in t||'license' in t),'Cards exclude playback and private rights fields.');
 same((await request('/api/client/catalog',{token:session.token,requestOrigin:'https://attacker.invalid'})).status,403,'Unknown browser origins are refused.');
 same((await request('/api/client/catalog',{method:'OPTIONS',requestOrigin:'ahsan://app'})).status,204,'Desktop preflight works.');same((await request('/api/client/catalog',{method:'OPTIONS',requestOrigin:'https://attacker.invalid'})).status,403,'Unknown-origin preflight is refused.');
 same((await request('/api/client/title/native-draft',{token:session.token})).status,404,'Native details cannot reveal drafts.');same((await request('/api/client/playback/native-draft',{token:session.token})).status,404,'Native playback cannot preview drafts.');
 same((await request('/api/client/library',{token:session.token,method:'POST',form:{action:'add',title_id:'native-published',user_id:uid('other')}})).status,200,'Native My List saves through the existing guarded handler.');
 const shared=await request('/api/library',{user:'viewer'});check(shared.json().items.some(item=>item.title_id==='native-published'),'The website reads the same saved title.');same((await request('/api/client/library',{token:session.token})).json().total,1,'The native library reads that same record.');same((await db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE user_id=?').bind(uid('other')).first()).n,0,'Submitted user IDs cannot affect another account.');
 const peer=await connection();same((await request('/api/client/account',{token:peer.token})).json().userId,uid('viewer'),'A second app connects to the same original account.');
 same((await request('/api/client/library',{token:peer.token})).json().total,1,'A second app sees the original My List without copying data.');
 same((await request('/api/client/progress',{token:peer.token,method:'POST',json:{titleId:'native-published',episodeId:'',position:99,duration:600}})).status,200,'Second-device progress saves through the shared account.');
 same((await request('/api/client/playback/native-published',{token:session.token})).json().position,99,'The first device resumes the second device timestamp.');
 const websiteResume=await request('/profile/history',{user:'viewer',headers:{Accept:'text/html'}});
 same(websiteResume.status,200,'The existing website history opens the same saved progress.');
 check(websiteResume.text.includes('<progress max="600" value="99"'),'The website renders the second device resume position from the shared record.');
 const websitePlayer=await request('/watch/native-published',{user:'viewer',headers:{Accept:'text/html'}});
 same(websitePlayer.status,200);
 check(websitePlayer.text.includes('data-resume-at="99"'),'Website playback receives the shared resume timestamp.');
 same((await request('/api/client/profile',{token:peer.token,method:'POST',form:{display_name:'Peer profile',avatar_color:'emerald',avatar_style:'initials'}})).status,200,'Second-device profile edit uses original account storage.');
 same((await request('/api/client/account',{token:session.token})).json().name,'Peer profile','The first device sees the updated profile.');
 check((await request('/profile',{user:'viewer',headers:{Accept:'text/html'}})).text.includes('Peer profile'),'The website renders the updated profile.');
 same((await request('/api/client/profile',{token:peer.token,method:'POST',form:{display_name:'Existing',avatar_color:'emerald',avatar_style:'initials'}})).status,200,'The original fixture profile is restored through its guarded handler.');
 same((await request('/api/client/preferences',{token:peer.token,method:'POST',form:{section:'display',theme:'light',language:'en',textSize:'large',contrast:'high',cardSize:'compact'}})).status,200,'Second-device preferences use the shared settings handler.');
 same((await request('/api/client/account',{token:session.token})).json().preferences.theme,'light','The first device sees the second device appearance choice.');
 same((await request('/api/account/preferences',{user:'viewer'})).json().preferences.theme,'light','The website sees the same appearance choice immediately.');
 same((await request('/api/client/logout',{token:peer.token,method:'POST',json:{}})).status,200,'Second-device disconnect does not revoke the first connection.');
 same((await request('/api/client/account',{token:session.token})).status,200,'The original connection remains active after peer disconnect.');
 same((await request('/api/client/progress',{token:session.token,method:'POST',json:{titleId:'native-published',episodeId:'',position:123,duration:600}})).status,200,'Native progress saves through current website privacy rules.');
 same((await request('/api/client/playback/native-published',{token:session.token})).json().position,123,'Playback resumes from the shared saved timestamp.');same((await request('/api/client/history',{token:session.token})).json().items[0].position,123,'History reuses the same progress.');
 same((await request('/api/client/preferences',{token:session.token,method:'POST',form:{section:'privacy'}})).status,200,'Native history privacy can be disabled.');
 same((await request('/api/client/playback/native-published',{token:session.token})).json().position,0,'Disabled remembering does not return old resume positions.');
 const privateProgress=await request('/api/client/progress',{token:session.token,method:'POST',json:{titleId:'native-published',episodeId:'',position:222,duration:600}});same(privateProgress.status,200,'Privacy-off progress requests remain an honest no-op.');
 same((await db.prepare('SELECT position FROM watch_progress WHERE user_id=? AND title_id=?').bind(uid('viewer'),'native-published').first()).position,123,'History-off preserves the previous position without new recording.');
 same((await request('/api/client/preferences',{token:session.token,method:'POST',form:{section:'privacy',historyEnabled:'yes',rememberProgress:'yes'}})).status,200,'The same account can explicitly re-enable history.');
 same((await request('/api/client/preferences',{token:session.token,method:'POST',form:{section:'display',theme:'light',language:'en',textSize:'large',contrast:'high',cardSize:'compact'}})).status,200,'Native appearance saves through the original settings handler.');same((await request('/api/account/preferences',{user:'viewer'})).json().preferences.theme,'light','The website immediately reads native appearance changes.');same(JSON.parse((await db.prepare('SELECT preferences FROM profiles WHERE user_id=?').bind(uid('viewer')).first()).preferences).unknown.keep,1,'Unknown existing profile fields survive.');
 for(const route of ['/api/admin/handover','/api/account/preferences'])same((await request(route,{token:session.token})).status,401,'An app token cannot authenticate a browser/staff route.');
 same((await request('/api/admin/settings',{token:session.token,method:'POST',requestOrigin:origin.origin,form:{}})).status,401,'Native tokens cannot write staff settings.');
 same((await request('/api/client/devices',{token:session.token})).status,403,'App keys cannot approve website connections.');
 same((await request('/api/client/admin/settings',{token:session.token,method:'POST',json:{}})).status,404,'No native staff mutation route exists.');
 same((await request('/api/client/devices',{user:'other',method:'POST',form:{action:'revoke',confirm:'yes',id}})).status,404,'Another website account cannot revoke this connection.');
 // Hold a real streamed form body after entry authentication, then revoke before
 // releasing input. The actual profile SQL must include the current session guard.
 await db.prepare('UPDATE client_sessions SET last_seen_at=0 WHERE id=?').bind(id).run();
 let controller;const bytes=Buffer.from(new URLSearchParams({display_name:'Refused late save',avatar_color:'blue',avatar_style:'star'}).toString());
 const body=new ReadableStream({start(c){controller=c;c.enqueue(bytes.subarray(0,1));}});
 const pendingSave=request('/api/client/profile',{token:session.token,method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded'}});
 const deadline=Date.now()+5000;while(!(await db.prepare('SELECT last_seen_at FROM client_sessions WHERE id=?').bind(id).first()).last_seen_at){if(Date.now()>deadline)throw new Error('Native request entry authentication was not observed.');await new Promise(r=>setTimeout(r,10));}
 same((await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'revoke',confirm:'yes',id}})).status,200,'A website user can disconnect their own app.');
 controller.enqueue(bytes.subarray(1));controller.close();same((await pendingSave).status,403,'Disconnecting while receiving input refuses the actual pending write.');same((await db.prepare('SELECT display_name FROM profiles WHERE user_id=?').bind(uid('viewer')).first()).display_name,'Existing','The refused save leaves the profile untouched.');
 same((await request('/api/client/account',{token:session.token})).status,401,'A revoked key no longer reads account data.');same((await request('/api/client/devices',{user:'viewer',method:'POST',form:{action:'revoke',confirm:'yes',id}})).status,200,'Repeated own revocation is idempotent.');
 const owned=await connection('owner');same((await request('/api/client/account',{token:owned.token})).status,200,'An Owner can connect as a viewer.');
 same((await request('/api/admin/handover',{token:owned.token})).status,401,'The Owner native key still cannot open staff exports.');
 const media=Buffer.from('native-media-fixture');
 await (await runtime.getR2Bucket('BUCKET')).put('client-fixture-video',media,{httpMetadata:{contentType:'video/mp4'}});
 await db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES ('client-video',?,'client-fixture-video','local.mp4','video','video/mp4',?,'ready',1)").bind(uid('owner'),media.length).run();
 await db.prepare("UPDATE titles SET video_asset='client-video',video_url='' WHERE id='native-published'").run();
 const range=await request('/assets/client-video',{token:owned.token,requestOrigin:'ahsan://app',headers:{Range:'bytes=2-5'}});
 same(range.status,206,'Native uploaded playback retains real R2 byte-range delivery.');same(range.text,media.subarray(2,6).toString(),'Native seek returns exactly the requested bytes.');same(range.headers.get('access-control-allow-origin'),'ahsan://app','Protected media supports the exact desktop origin.');same(range.headers.get('cache-control'),'private, no-store','Native media is private and uncached.');
 same((await request('/assets/client-video?download=1',{token:owned.token})).status,403,'An Owner native token cannot download Owner backups.');
 await db.prepare("UPDATE titles SET status='draft' WHERE id='native-published'").run();same((await request('/assets/client-video',{token:owned.token})).status,404,'An Owner native key cannot preview draft-only uploaded bytes.');await db.prepare("UPDATE titles SET status='published' WHERE id='native-published'").run();
 await db.prepare("INSERT INTO settings (key,value) VALUES ('playback_paused','1') ON CONFLICT(key) DO UPDATE SET value='1'").run();
 same((await request('/assets/client-video',{token:owned.token})).status,503,'An Owner native key cannot bypass the viewer playback pause.');await db.prepare("DELETE FROM settings WHERE key='playback_paused'").run();
 const expiry=await connection();await db.prepare('UPDATE client_sessions SET expires_at=1 WHERE id=?').bind(expiry.id).run();same((await request('/api/client/account',{token:expiry.token})).status,401,'Expired app access is refused.');
 const suspended=await connection();await db.prepare("UPDATE members SET status='suspended' WHERE user_id=?").bind(uid('viewer')).run();same((await request('/api/client/account',{token:suspended.token})).status,403,'Website suspension also blocks native access.');await db.prepare("UPDATE members SET status='active' WHERE user_id=?").bind(uid('viewer')).run();
 const erased=await connection();same((await request('/api/account/manage',{user:'viewer',method:'POST',form:{action:'delete-data',confirm:'yes'}})).status,200,'Existing own-data removal still works.');same((await request('/api/client/account',{token:erased.token})).status,401,'Deleting viewing data revokes original native sessions.');
 const source=await readFile(path.join(projectRoot,'clients/shared/api.ts'),'utf8'),compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,module={exports:{}};
 const connectionModule={exports:{}},connectionContext=vm.createContext({module:connectionModule,exports:connectionModule.exports,URL,URLSearchParams,Date,Error});
 vm.runInContext(ts.transpileModule(await readFile(path.join(projectRoot,'clients/shared/connect.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,connectionContext);
 const protocolModule={exports:{}},protocolContext=vm.createContext({module:protocolModule,exports:protocolModule.exports,Error});
 vm.runInContext(ts.transpileModule(await readFile(path.join(projectRoot,'clients/shared/protocol.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,protocolContext);
 const context=vm.createContext({module,exports:module.exports,require:value=>{if(value==='./connect')return connectionModule.exports;assert.equal(value,'./protocol');return protocolModule.exports;},URL,URLSearchParams,Response,Headers,Request,TextEncoder,TextDecoder,AbortController,setTimeout,clearTimeout,fetch,Date,Error});vm.runInContext(compiled,context);
 const SDK=module.exports.StreamClient;let sent;
 const client=new SDK('https://stream.example.test',async(url,options)=>{sent={url,options};return new Response('{"ok":true}',{headers:{'Content-Type':'application/json'}});},'legacy');client.setConnection(owned);
 await client.get('account');same(sent.url,'https://stream.example.test/api/client/account','SDK requests remain on the configured backend.');same(sent.options.credentials,'omit','SDK never sends platform cookies.');same(sent.options.redirect,'error','SDK does not intentionally follow credential-bearing redirects.');same(sent.options.headers.Authorization,'Bearer '+owned.token,'SDK uses only its scoped viewer token.');
 same(client.mediaHeaders('https://external.invalid/movie.mp4').Authorization,undefined,'External media never receives the viewer credential.');same(client.mediaHeaders('/assets/fixture').Authorization,'Bearer '+owned.token,'Protected media on the exact backend receives the scoped key.');same(client.mediaHeaders('/api/admin/handover').Authorization,undefined,'No staff path receives a media credential.');
 same(await client.get('../admin').then(()=>false,()=>true),true,'SDK refuses parent traversal.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM members').first()).n,3,'Native requests do not create duplicate accounts.');
 same(external,0,'All fixture network calls stay local.');
}finally{if(runtime)await runtime.dispose();await rm(temporary,{recursive:true,force:true});}
console.log('PASS: '+checks+' shared viewer API, PKCE, revocation, privacy and SDK checks. Native device/hosting acceptance remains separate.');
