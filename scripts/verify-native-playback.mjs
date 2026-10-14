// Execute actual player components with deterministic OS/media adapters, never a live account.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
if(process.argv.length!==2)throw new Error('Player fixtures accept no live inputs.');
const temporary=await mkdtemp(path.join(os.tmpdir(),'ahsan-player-'));
let checks=0;const eq=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);checks++;};
const ok=(value,message)=>{assert.ok(value,message);checks++;};
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
try{
 await writeFile(path.join(temporary,'package.json'),'{"type":"module"}');
 const progress=ts.transpileModule(await readFile('clients/shared/progress.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 await writeFile(path.join(temporary,'progress.js'),progress);
 const {ProgressQueue}=await import(pathToFileURL(path.join(temporary,'progress.js')).href);
 const source={titleId:'movie-a',episodeId:'',title:'Fixture',video:'https://cdn.example/video.mp4',subtitle:'https://cdn.example/captions.vtt',position:24,nextEpisodeId:''};
 const preferences={rememberProgress:true,historyEnabled:true,autoplay:true,dataSaver:false,playbackSpeed:1,volume:70,startMuted:false,subtitles:true,subtitleSize:'normal',keyboardShortcuts:false};
 function events(){const listeners=new Map();return {on(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);return {remove(){listeners.get(name).delete(fn);}};},emit(name,value){for(const fn of [...(listeners.get(name)||[])])fn(value);},count(){return [...listeners.values()].reduce((n,set)=>n+set.size,0);}};}
 function renderer(element){let cursor=0,initial=true,cleanups=[],factories=[];const slots=[];let stateWrites=0;
  const react={useRef(value){const index=cursor++;return slots[index]??(slots[index]={current:value});},useState(value){const index=cursor++;if(!(index in slots))slots[index]=typeof value==='function'?value():value;return [slots[index],next=>{stateWrites++;slots[index]=typeof next==='function'?next(slots[index]):next;}];},useMemo(factory){const index=cursor++;return index in slots?slots[index]:(slots[index]=factory());},useEffect(factory){cursor++;if(initial)factories.push(factory);}};
  const jsx=(type,props)=>{if(type==='video'&&props.ref)props.ref.current=element;return {type,props};};
  return {packages:{react:{...react,default:react,__esModule:true},'react/jsx-runtime':{jsx,jsxs:jsx}},mount(Component,props){cursor=0;const tree=Component(props);if(initial){initial=false;cleanups=factories.map(fn=>fn());}return tree;},replay(){for(const cleanup of cleanups)cleanup?.();cleanups=factories.map(fn=>fn());},unmount(){for(const cleanup of cleanups)cleanup?.();},writes:()=>stateWrites};
 }
 async function component(file,packages,extras={}){const source=ts.transpileModule(await readFile(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const module={exports:{}};const context=vm.createContext({module,exports:module.exports,require:name=>{if(!(name in packages))throw new Error('Unexpected player fixture import: '+name);return packages[name];},AbortController,setTimeout,clearTimeout,...extras});vm.runInContext(source,context);return module.exports;
 }
 const tracks={parseCaptions:raw=>[{start:0,end:60,text:raw}],captionAt:cues=>cues[0]?.text||''};
 const contracts={titleRoute:()=> 'playback/movie-a'};
 async function mobile({ready=true,privacy=true,autoplay=true,dataSaver=false}={}){
  const bus=events(),background=events(),writes=[],gate=deferred(),caption=deferred();let plays=0,pauses=0;
  const player={status:ready?'readyToPlay':'loading',duration:100,currentTime:0,availableSubtitleTracks:[],play(){plays++;},pause(){pauses++;},addListener:bus.on};
  const prefs={...preferences,historyEnabled:privacy,autoplay,dataSaver};
  const client={mediaUrl:x=>x,mediaHeaders:()=>({}),progressSink:()=>async value=>{writes.push({...value});if(writes.length===1)await gate.promise;},captions:async()=>caption.promise};
  const view=renderer();
  const packages={...view.packages,'react-native':{AppState:{addEventListener:background.on},Modal:'modal',ScrollView:'scroll',Text:'text',View:'view'},'expo-video':{VideoView:'video',useVideoPlayer:(_source,setup)=>{setup(player);return player;}},'../../shared/contracts':contracts,'../../shared/captions':tracks,'../../shared/progress':{ProgressQueue},'./session':{useSession:()=>({client,account:{preferences:prefs}})},'./ui':{Body:'body',Button:'button',ErrorBox:'error',Loading:'loading',useRequest:()=>({value:source})}};
  const {Player}=await component('clients/mobile/src/Player.tsx',packages);
  const root=Player({id:source.titleId,next(){}});view.mount(root.type,root.props);
  return {player,bus,background,view,writes,gate,caption,prefs,plays:()=>plays,pauses:()=>pauses};
 }
 const fast=await mobile();eq(fast.player.currentTime,24,'Already-ready native player resumes without waiting for a lost status event.');eq(fast.plays(),1);
 fast.player.currentTime=48;fast.bus.emit('statusChange',{status:'loading'});fast.bus.emit('statusChange',{status:'readyToPlay'});
 eq(fast.player.currentTime,48,'Buffer recovery does not seek back to the old resume timestamp.');eq(fast.plays(),1,'Autoplay initialization happens once.');
 fast.bus.emit('timeUpdate',{currentTime:48});fast.player.currentTime=67;fast.view.unmount();
 eq(fast.bus.count(),0,'Native player listeners are removed.');eq(fast.background.count(),0,'AppState listener is removed.');
 const stoppedWrites=fast.view.writes();fast.caption.resolve('Late caption');await tick();eq(fast.view.writes(),stoppedWrites,'Late subtitle result cannot update an unmounted native player.');
 fast.gate.resolve();await tick();eq(fast.writes.map(v=>v.position),[48,67],'Native player cleanup retains its final position behind an active request.');
 const saver=await mobile({dataSaver:true});eq(saver.plays(),0,'Data saver suppresses autoplay.');saver.view.unmount();saver.gate.resolve();saver.caption.resolve('');await tick();
 const delayed=await mobile({ready:false,autoplay:false});eq(delayed.player.currentTime,0);delayed.bus.emit('statusChange',{status:'readyToPlay'});eq(delayed.player.currentTime,24);eq(delayed.plays(),0);delayed.view.unmount();delayed.gate.resolve();delayed.caption.resolve('');await tick();
 const privatePlayer=await mobile({privacy:false});privatePlayer.player.currentTime=65;privatePlayer.bus.emit('timeUpdate',{currentTime:65});privatePlayer.view.unmount();privatePlayer.gate.resolve();privatePlayer.caption.resolve('');await tick();eq(privatePlayer.writes.length,0,'Disabled history prevents both periodic and final native writes.');
 const replay=await mobile();replay.view.replay();replay.player.currentTime=71;replay.bus.emit('timeUpdate',{currentTime:71});replay.view.unmount();replay.gate.resolve();replay.caption.resolve('');await tick();ok(replay.writes.some(v=>v.position===71),'Effect setup/cleanup replay creates a fresh usable progress queue.');eq(replay.bus.count(),0);

 const domEvents=events(),docEvents=events(),desktopWrites=[],desktopGate=deferred();let desktopPlays=0;
 const element={duration:100,currentTime:0,addEventListener:domEvents.on,removeEventListener(name,fn){const handle=domEvents.on(name,fn);handle.remove();},canPlayType:()=>'',load(){},play:async()=>{desktopPlays++;},pause(){},removeAttribute(){}};
 // DOM removeEventListener must remove the registered handler, not a new wrapper.
 const registered=new Map();element.addEventListener=(name,fn)=>{registered.set(fn,domEvents.on(name,fn));};element.removeEventListener=(_name,fn)=>{registered.get(fn)?.remove();};
 const account={userId:'fixture-viewer',deviceEpoch:3,preferences:{...preferences}};
 const view=renderer(element);
 const document={hidden:false,addEventListener:docEvents.on,removeEventListener(_name,fn){document.handles.get(fn)?.remove();},handles:new Map()};
 document.addEventListener=(name,fn)=>{document.handles.set(fn,docEvents.on(name,fn));};
 const window={stream:{media:async()=>({hls:false,url:source.video}),captions:async()=>'',progress:async(user,epoch,value)=>{assert.equal(user,account.userId);assert.equal(epoch,account.deviceEpoch);desktopWrites.push({...value});if(desktopWrites.length===1)await desktopGate.promise;}}};
 const packages={...view.packages,'../../../shared/contracts':contracts,'../../../shared/progress':{ProgressQueue},'../../../shared/captions':tracks,'./session':{useSession:()=>({account})},'./request':{useRequest:()=>({value:source})},'./Collections':{ErrorBox:'error'}};
 const {Player}=await component('clients/desktop/src/renderer/Player.tsx',packages,{window,document});
 const tree=Player({id:source.titleId,next(){}});view.mount(tree.type,tree.props);await tick();domEvents.emit('loadedmetadata');eq(element.currentTime,24);eq(desktopPlays,1);
 element.currentTime=55;domEvents.emit('loadedmetadata');eq(element.currentTime,55,'Repeated Windows metadata does not replay the initial seek.');eq(desktopPlays,1);
 domEvents.emit('timeupdate');element.currentTime=79;view.unmount();desktopGate.resolve();await tick();eq(desktopWrites.map(v=>v.position),[55,79],'Windows cleanup preserves the final position.');eq(domEvents.count(),0);eq(docEvents.count(),0);
 console.log('PASS: '+checks+' actual native/Windows player resume, privacy, cleanup, replay and final-progress checks.');
}finally{await rm(temporary,{recursive:true,force:true});}
