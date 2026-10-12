// Isolated behavior tests of the shared flow and actual mobile/desktop adapters.
// OS APIs and browser transport are fixtures, not real-device acceptance.
import assert from 'node:assert/strict';
import {createHash,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {EventEmitter} from 'node:events';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
if(process.argv.length!==2)throw new Error('App connection checks accept no live inputs.');
const root=process.cwd(),temporary=await mkdtemp(path.join(tmpdir(),'ahsan-app-return-'));
let checks=0;
const eq=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);checks++;};
const ok=(value,message)=>{assert.ok(value,message);checks++;};
const rejects=async(fn,message)=>{await assert.rejects(fn,message);checks++;};
const throws=(fn,message)=>{assert.throws(fn,message);checks++;};
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function until(predicate){const end=Date.now()+5000;while(!predicate()){if(Date.now()>end)throw new Error('Fixture condition was not observed.');await tick();}}
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const hex=bytes=>randomBytes(bytes).toString('hex');
const hash=value=>createHash('sha256').update(value).digest('hex');
const code=()=>`ac1.${crypto.randomUUID()}.${hex(32)}`;
const connection=()=>({token:`as1.${crypto.randomUUID()}.${hex(32)}`,scope:'viewer',expiresAt:Math.floor(Date.now()/1000)+3600});
const nodeRequire=createRequire(import.meta.url);
try{
 await writeFile(path.join(temporary,'package.json'),'{"type":"module"}');
 for(const file of ['api','connect','protocol'])await writeFile(path.join(temporary,file+'.js'),ts.transpileModule(await readFile(path.join(root,'clients/shared/'+file+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from '(\.\/(?:connect|protocol))'/g,"from '$1.js'"));
 const {ConnectionFlow,appReturn,connectionPagePath,callbackUrl,parseCallback,parsePending}=await import(pathToFileURL(path.join(temporary,'connect.js')).href);
 const {StreamClient}=await import(pathToFileURL(path.join(temporary,'api.js')).href);
 function fixture(platform='mobile'){
  const state={now:Date.now(),pending:null,saved:null,opened:[],redemptions:[],installed:[],revoked:[],beforeWrite:null,redeemGate:null,failStorage:false};
  const dependencies={platform,now:()=>state.now,store:{readPending:async()=>state.pending,writePending:async value=>{state.pending=value;},writeConnection:async value=>{if(value&&state.failStorage)throw new Error('Secure storage refused.');if(value&&state.beforeWrite)await state.beforeWrite.promise;state.saved=value;}},randomHex:hex,challenge:async value=>hash(value),connectionUrl:(challenge,destination)=>'https://stream.example.test'+connectionPagePath(challenge,destination),openBrowser:async url=>{state.opened.push(url);},redeem:async(c,v)=>{state.redemptions.push({code:c,verifier:v});if(state.redeemGate)await state.redeemGate.promise;return connection();},revoke:async value=>{state.revoked.push(value);},install:value=>{state.installed.push(value);}};
  const make=()=>new ConnectionFlow(dependencies);return {state,flow:make(),make};
 }
 eq(appReturn(undefined,undefined),null,'Legacy connection callers remain supported.');
 for(const value of [['mobile',undefined],['https://evil.invalid','a'.repeat(32)],['mobile',['a'.repeat(32)]],['desktop','A'.repeat(32)]])throws(()=>appReturn(...value),'Redirect and state inputs are strictly allowlisted.');
 const f=fixture();await f.flow.begin();const pending=JSON.parse(f.state.pending),opened=new URL(f.state.opened[0]);
 eq(opened.searchParams.get('challenge'),hash(pending.verifier),'Browser receives only the verifier hash.');
 eq(opened.searchParams.get('state'),pending.state,'Browser return is bound to the pending app attempt.');
 ok(!f.state.opened[0].includes(pending.verifier),'The secret verifier does not enter the browser URL.');
 eq(parsePending(f.state.pending,'desktop',f.state.now),null,'Another platform cannot load this pending login.');
 eq(parsePending(JSON.stringify({...pending,expiresAt:pending.expiresAt+1}),'mobile',f.state.now),null,'Pending validity cannot be extended through stored input.');
 const activationCode=code(),url=callbackUrl(activationCode,pending);
 eq(parseCallback(url,pending,f.state.now),activationCode,'A matching app return yields only the activation code.');
 for(const invalid of [url+'&code='+activationCode,url+'&extra=1',url+'#fragment',url.replace('://connect?','://attacker?'),url.replace('://connect?','://user@connect?'),url.replace(pending.state,hex(16)),url.replace('ahsanstream:','ahsan:'),url.replace(activationCode,connection().token)])throws(()=>parseCallback(invalid,pending,f.state.now),'Malformed, foreign, bearer-bearing or mismatched returns are refused.');
 const restarted=f.make();await restarted.restorePending();eq(await restarted.acceptCallback(url),true,'A new app process resumes its secure pending connection.');
 eq(f.state.redemptions[0].verifier,pending.verifier,'Restart uses the original verifier.');
 eq(f.state.pending,null,'Pending credentials are removed before activation completes.');
 eq(await restarted.acceptCallback(url),false,'Repeated OS callbacks are ignored.');eq(f.state.redemptions.length,1,'Repeated return does not replay the mutation.');
 const raced=fixture('desktop');await raced.flow.begin();const raceUrl=callbackUrl(code(),JSON.parse(raced.state.pending));
 const results=await Promise.all([raced.flow.acceptCallback(raceUrl),raced.flow.acceptCallback(raceUrl)]);
 eq(results.filter(Boolean).length,1,'Concurrent OS deliveries install once.');eq(raced.state.redemptions.length,1,'Concurrent deliveries redeem once.');
 const manual=fixture();await manual.flow.begin();await rejects(()=>manual.flow.acceptCode('not a code'));ok(manual.state.pending,'A typing error retains the pending verifier.');eq(await manual.flow.acceptCode(code()),true,'Manual-code fallback still connects.');
 const expired=fixture();await expired.flow.begin();expired.state.now+=600000;await rejects(()=>expired.flow.acceptCode(code()),'Expired pending login refuses redemption.');eq(expired.state.redemptions.length,0);eq(expired.state.pending,null);
 const replaced=fixture();await replaced.flow.begin();const oldUrl=callbackUrl(code(),JSON.parse(replaced.state.pending));await replaced.flow.begin();await rejects(()=>replaced.flow.acceptCallback(oldUrl),'An old return cannot attach to a new login.');eq(replaced.state.redemptions.length,0);
 for(const phase of ['network','storage']){
  const cancelled=fixture();await cancelled.flow.begin();const returned=callbackUrl(code(),JSON.parse(cancelled.state.pending));
  const gate=deferred();if(phase==='network')cancelled.state.redeemGate=gate;else cancelled.state.beforeWrite=gate;
  const attempt=cancelled.flow.acceptCallback(returned);await until(()=>cancelled.state.redemptions.length===1);
  if(phase==='storage')await tick();const cleared=cancelled.flow.clear();gate.resolve();eq(await attempt,false,'Disconnect cancels an in-flight '+phase+' activation.');await cleared;
  eq(cancelled.state.installed.length,0,'Cancelled activation does not restore a signed-out account.');eq(cancelled.state.saved,null,'Cancelled activation leaves no stored viewer key.');eq(cancelled.state.revoked.length,1,'A newly issued cancelled key is explicitly revoked.');
 }
 const storage=fixture();await storage.flow.begin();storage.state.failStorage=true;await rejects(()=>storage.flow.acceptCode(code()));eq(storage.state.revoked.length,1,'Secure-store failure revokes the issued key.');eq(storage.state.installed.length,0);
 const sdk=new StreamClient('https://stream.example.test',async()=>new Response('{}'));eq(sdk.connectionUrl('b'.repeat(64)), 'https://stream.example.test/profile/devices?challenge='+'b'.repeat(64),'Original SDK URL is unchanged without a return descriptor.');

 // Execute actual adapters with injected OS APIs; no source-pattern assertions.
 const account={userId:'original-website-user',name:'Existing profile',email:'viewer@example.test',avatarColor:'emerald',avatarStyle:'initials',preferences:{"language": "en", "theme": "dark", "textSize": "standard", "contrast": "standard", "reduceMotion": false, "cardSize": "comfortable", "dataSaver": false, "autoplay": false, "autoNext": false, "playbackSpeed": 1, "volume": 80, "startMuted": false, "subtitles": false, "subtitleSize": "standard", "keyboardShortcuts": true, "historyEnabled": true, "rememberProgress": true, "favoriteGenres": []}};
 function transport(){const issued=new Map(),tokens=new Set(),calls=[],opened=[];return {calls,opened,issue(url){const browser=new URL(url),c=code();issued.set(c,browser.searchParams.get('challenge'));return callbackUrl(c,{platform:browser.searchParams.get('platform'),state:browser.searchParams.get('state')});},fetch:async(url,options)=>{
   const pathname=new URL(url).pathname.replace('/api/v1/client/','/api/client/');calls.push({pathname,options});
   const reply=value=>Response.json(value,{headers:{'X-Ahsan-API-Version':'1'}});
   if(pathname==='/api/client/contract')return reply({schemaVersion:1,apiVersion:1,supportedApiVersions:[1],basePath:'/api/v1/client/',legacyBasePath:'/api/client/',nativeEnabled:true,productVersion:'1.48.0',channel:'prelaunch',scope:'viewer',operations:['account','catalog','library','history','title','playback','profile','preferences','progress','activate','logout'],limits:{responseBytes:2097152,captionBytes:1048576,requestTimeoutMs:15000}});
   if(pathname==='/api/client/activate'){const body=JSON.parse(options.body);if(issued.get(body.code)!==hash(body.verifier))return Response.json({error:'Wrong verifier.'},{status:401});issued.delete(body.code);const value=connection();tokens.add(value.token);return reply(value);}
   const token=options.headers?.Authorization?.slice(7);if(!tokens.has(token))return Response.json({error:'Not connected.'},{status:401});
   if(pathname==='/api/client/logout'){tokens.delete(token);return reply({disconnected:true});}
   if(pathname==='/api/client/account')return reply(account);
   throw new Error('Unexpected fixture request.');
  }};}
 function hooks(){let cursor=0,effects=[],mounted=false;const slots=[];
  const react={createContext:()=>({Provider:'provider'}),useContext:()=>null,useRef:value=>{const index=cursor++;return slots[index]??(slots[index]={current:value});},useState:value=>{const index=cursor++;if(!(index in slots))slots[index]=typeof value==='function'?value():value;return [slots[index],next=>{slots[index]=typeof next==='function'?next(slots[index]):next;}];},useMemo:factory=>{const index=cursor++;return index in slots?slots[index]:(slots[index]=factory());},useEffect:effect=>{cursor++;if(!mounted)effects.push(effect);}};
  return {react:{...react,default:react,__esModule:true},jsx:{jsx:(_type,props)=>({props}),jsxs:(_type,props)=>({props})},render(Component){cursor=0;const result=Component({children:null});if(!mounted){mounted=true;effects=effects.map(effect=>effect());}return result.props.value;},unmount(){for(const cleanup of effects)cleanup?.();}};
 }
 async function bundle(file){
  const compiled=new Map();
  async function visit(name){if(compiled.has(name))return;const output=ts.transpileModule(await readFile(path.join(root,name),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;compiled.set(name,output);
   for(const [,specifier] of output.matchAll(/require\(["']([^"']+)["']\)/g)){if(!specifier.startsWith('.'))continue;const base=path.posix.normalize(path.posix.join(path.posix.dirname(name),specifier));let found;
    for(const candidate of [base+'.ts',base+'.tsx',base+'/index.ts']){try{await readFile(path.join(root,candidate));found=candidate;break;}catch(error){if(error.code!=='ENOENT')throw error;}}
    if(!found)throw new Error('Unresolved local fixture import.');await visit(found);
   }
  }
  await visit(file);
  const factories=[...compiled].map(([name,source])=>JSON.stringify(name)+':function(require,module,exports){\n'+source+'\n}').join(',\n');
  return `const factories={${factories}},cache={};const outerRequire=require;
   function load(name){if(cache[name])return cache[name].exports;const value={exports:{}};cache[name]=value;factories[name](specifier=>{if(!specifier.startsWith('.'))return outerRequire(specifier);const parts=name.split('/');parts.pop();for(const part of specifier.split('/')){if(part==='..')parts.pop();else if(part!=='.')parts.push(part);}const base=parts.join('/'),target=[base+'.ts',base+'.tsx',base+'/index.ts'].find(candidate=>factories[candidate]);if(!target)throw new Error('Unresolved fixture import.');return load(target);},value,value.exports);return value.exports;}module.exports=load(${JSON.stringify(file)});`;
 }
 function evaluate(source,require,extras={}){const module={exports:{}};const context=vm.createContext({module,exports:module.exports,require,URL,URLSearchParams,Headers,Response,Request,TextEncoder,TextDecoder,AbortController,Buffer,setTimeout,clearTimeout,...extras});vm.runInContext(source,context);return module.exports;}
 const mobileCode=await bundle('clients/mobile/src/session.tsx',['react','react/jsx-runtime','react-native','expo-crypto','expo-secure-store']);
 const secureItems=new Map(),mobileTransport=transport();
 function mobile(initialUrl=null){const renderer=hooks(),events=new EventEmitter();let removed=0;
  const packages={react:renderer.react,'react/jsx-runtime':renderer.jsx,'react-native':{Linking:{openURL:async url=>{mobileTransport.opened.push(url);},getInitialURL:async()=>initialUrl,addEventListener:(_name,listener)=>{events.on('url',listener);return {remove:()=>{removed++;events.off('url',listener);}};}}},'expo-crypto':{getRandomBytes:randomBytes,CryptoDigestAlgorithm:{SHA256:'sha256'},digestStringAsync:async(_algorithm,value)=>hash(value)},'expo-secure-store':{WHEN_UNLOCKED_THIS_DEVICE_ONLY:4,getItemAsync:async key=>secureItems.get(key)||null,setItemAsync:async(key,value,options)=>{assert.equal(options.keychainAccessible,4);secureItems.set(key,value);},deleteItemAsync:async key=>{secureItems.delete(key);}}};
  const exports=evaluate(mobileCode,name=>{if(!(name in packages))throw new Error('Unexpected mobile import.');return packages[name];},{fetch:mobileTransport.fetch});
  const session=()=>renderer.render(exports.SessionProvider);session();return {session,events,unmount:()=>renderer.unmount(),removed:()=>removed};
 }
 const firstMobile=mobile();await until(()=>!firstMobile.session().loading);await firstMobile.session().begin();ok(secureItems.has('ahsan.viewer.pending.v1'),'Actual mobile adapter stores pending login through SecureStore.');
 const mobileReturn=mobileTransport.issue(mobileTransport.opened.at(-1));firstMobile.unmount();eq(firstMobile.removed(),1,'Mobile callback listener is removed on unmount.');
 const resumedMobile=mobile(mobileReturn);await until(()=>resumedMobile.session().account?.userId===account.userId);eq(resumedMobile.session().account.name,account.name,'Cold mobile return restores the original account.');
 const mobileActivations=mobileTransport.calls.filter(c=>c.pathname.endsWith('/activate')).length;resumedMobile.events.emit('url',{url:mobileReturn});await tick();eq(mobileTransport.calls.filter(c=>c.pathname.endsWith('/activate')).length,mobileActivations,'Actual mobile adapter ignores duplicate URL delivery.');
 await resumedMobile.session().disconnect();eq(resumedMobile.session().account,null,'Actual mobile disconnect immediately clears the account.');eq(secureItems.size,0,'Mobile disconnect removes connection and pending secure data.');resumedMobile.unmount();

 const desktopCode=await bundle('clients/desktop/src/main.ts',['electron']),desktopTransport=transport(),desktopStore=path.join(temporary,'windows-data');await mkdir(desktopStore);
 const encryptionKey=randomBytes(32);
 const safeStorage={isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=> 'os_crypt',encryptString:value=>{const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey,nonce);return Buffer.concat([nonce,cipher.update(value),cipher.final(),cipher.getAuthTag()]);},decryptString:value=>{const decipher=createDecipheriv('aes-256-gcm',encryptionKey,value.subarray(0,12));decipher.setAuthTag(value.subarray(-16));return Buffer.concat([decipher.update(value.subarray(12,-16)),decipher.final()]).toString();}};
 function desktop(argv=[]){const app=new EventEmitter(),handlers=new Map(),notices=[],registrations=[];let window,ready=false;
  Object.assign(app,{requestSingleInstanceLock:()=>true,quit:()=>{},whenReady:async()=>{},getPath:()=>desktopStore,setAsDefaultProtocolClient:(...args)=>{registrations.push(args);return true;}});
  class Window{constructor(options){this.options=options;this.webContents=new EventEmitter();this.webContents.mainFrame={url:'ahsan://app/'};this.webContents.setWindowOpenHandler=()=>{};this.webContents.send=(_channel,notice)=>{notices.push(notice);};window=this;}async loadURL(url){this.url=url;ready=true;}isDestroyed(){return false;}isMinimized(){return false;}focus(){}restore(){}}
  const electron={app,BrowserWindow:Window,ipcMain:{handle:(name,handler)=>handlers.set(name,handler)},safeStorage,protocol:{registerSchemesAsPrivileged:()=>{},handle:()=>{}},session:{defaultSession:{setPermissionRequestHandler:()=>{},setPermissionCheckHandler:()=>{}}},shell:{openExternal:async url=>{desktopTransport.opened.push(url);}},net:{}};
  evaluate(desktopCode,name=>name==='electron'?electron:nodeRequire(name),{fetch:desktopTransport.fetch,__dirname:temporary,process:{platform:'win32',env:{PORTABLE_EXECUTABLE_FILE:path.join(temporary,'Ahsan-Stream.exe')},argv:['app.exe',...argv]}});
  const invoke=(action,...args)=>handlers.get('stream')({sender:window.webContents,senderFrame:window.webContents.mainFrame},action,...args);
  return {app,notices,registrations,invoke,ready:()=>ready,window:()=>window};
 }
 const firstDesktop=desktop();await until(firstDesktop.ready);await tick();await firstDesktop.invoke('begin');
 const encryptedPending=await readFile(path.join(desktopStore,'viewer-pending.enc'));
 ok(!encryptedPending.includes(Buffer.from('verifier')),'Actual desktop pending file uses the OS encryption adapter.');
 const desktopReturn=desktopTransport.issue(desktopTransport.opened.at(-1));
 const resumedDesktop=desktop([desktopReturn]);await until(()=>resumedDesktop.notices.some(n=>n.status==='connected'));
 eq((await resumedDesktop.invoke('account')).userId,account.userId,'Cold Windows protocol return resumes the original account.');
 eq(resumedDesktop.registrations[0][1],path.join(temporary,'Ahsan-Stream.exe'),'Portable protocol registration targets the persistent executable.');
 eq(resumedDesktop.window().options.webPreferences.contextIsolation,true,'Callback handling retains isolated desktop renderer.');
 eq(resumedDesktop.window().url,'ahsan://app/','Callback code is never loaded as a renderer page.');
 await resumedDesktop.invoke('website','close-account');
 const closeDestination=new URL(desktopTransport.opened.at(-1));
 eq(closeDestination.pathname,'/settings/manage','Account closure opens the fixed verified website confirmation.');
 eq(closeDestination.search,'?action=close-account','The browser link carries only a fixed action, not a credential or user ID.');
 const beforeRefusedWebsite=desktopTransport.opened.length;
 for(const section of ['https://attacker.invalid','toString','__proto__'])await rejects(()=>resumedDesktop.invoke('website',section),'Only allowlisted website actions reach the system browser.');
 eq(desktopTransport.opened.length,beforeRefusedWebsite,'Rejected website actions do not open another destination.');
 const desktopActivations=desktopTransport.calls.filter(c=>c.pathname.endsWith('/activate')).length;
 resumedDesktop.app.emit('second-instance',{},['app.exe',desktopReturn]);await tick();eq(desktopTransport.calls.filter(c=>c.pathname.endsWith('/activate')).length,desktopActivations,'Running Windows instance ignores duplicate OS return.');
 await resumedDesktop.invoke('disconnect');eq(await resumedDesktop.invoke('account'),null);await rejects(()=>readFile(path.join(desktopStore,'viewer-connection.enc')),'Desktop disconnect removes the stored bearer.');
 await rejects(()=>handlersForDeniedFrame(resumedDesktop),'Untrusted renderer frame cannot invoke connection actions.');
 function handlersForDeniedFrame(instance){const frame=instance.window().webContents.mainFrame;frame.url='https://attacker.invalid';return instance.invoke('begin').finally(()=>{frame.url='ahsan://app/';});}

 // Exercise the real renderer session: late initial reads cannot replace a callback result.
 const rendererSource=await bundle('clients/desktop/src/renderer/session.tsx',['react','react/jsx-runtime']);
 const renderer=hooks(),initialRead=deferred(),incomingRead=deferred();let noticeListener,readNumber=0,unsubscribed=0;
 const bridge={onConnection:listener=>{noticeListener=listener;return()=>{unsubscribed++;};},account:()=>++readNumber===1?initialRead.promise:incomingRead.promise,disconnect:async()=>{}};
 const exports=evaluate(rendererSource,name=>name==='react'?renderer.react:renderer.jsx,{window:{stream:bridge}}),render=()=>renderer.render(exports.SessionProvider);
 render();noticeListener({status:'connected'});initialRead.resolve({...account,name:'Old response'});await tick();eq(render().account,null,'A late initial response cannot replace incoming app login.');eq(render().loading,true,'Old completion cannot hide the incoming login loader.');
 incomingRead.resolve({...account,name:'Connected account',deviceEpoch:1});await tick();eq(render().account.name,'Connected account');await render().disconnect();eq(render().account,null);renderer.unmount();eq(unsubscribed,1,'Readonly renderer notification listener is removed.');
 console.log('PASS: '+checks+' app-return, secure-pending, cancellation and actual mobile/desktop adapter behavior checks. OS/device acceptance remains separate.');
}finally{await rm(temporary,{recursive:true,force:true});}
