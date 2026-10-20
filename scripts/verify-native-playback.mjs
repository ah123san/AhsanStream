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
 const playback=ts.transpileModule(await readFile('clients/shared/playback.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 await writeFile(path.join(temporary,'playback.js'),playback);
 const recovery=await import(pathToFileURL(path.join(temporary,'playback.js')).href);
 const {PlaybackBookmarks,PlaybackBookmark,PlaybackWatchdog,finiteSeek}=recovery;
 for(const [position,duration,delta,expected] of [[20,100,10,30],[5,100,-10,0],[99,100,10,100],[NaN,100,10,null],[20,NaN,10,null],[20,Infinity,10,null],[20,0,10,null],[20,100,NaN,null]])eq(finiteSeek(position,duration,delta),expected,'Seeking never assigns an invalid media position.');
 const bookmarks=new PlaybackBookmarks(),first=bookmarks.select('alice-device1/movie','video-a');first.remember(61,100,true);
 eq(bookmarks.select('alice-device1/movie','video-a').resume(12,true),61,'Retry retains the latest valid position.');
 eq(bookmarks.select('bob-device1/movie','video-a').resume(12,true),12,'Another account cannot inherit a retry bookmark.');
 first.remember(90,100,true);eq(bookmarks.select('bob-device1/movie','video-a').resume(12,true),12,'Late old-player work cannot overwrite the new account bookmark.');
 eq(bookmarks.select('bob-device2/movie','video-a').resume(8,true),8,'Reconnected device gets a separate bookmark.');
 const replaced=bookmarks.select('bob-device2/movie','video-b');eq(replaced.resume(6,true),6,'A changed media source does not reuse an old timestamp.');replaced.remember(50,100,true);eq(replaced.resume(6,false),0);eq(replaced.resume(6,true),6,'Privacy clears in-memory progress.');
 let timerSequence=0;const timers=new Map(),notices=[];const clock={set(callback,delay){eq(delay,15000);const id=++timerSequence;timers.set(id,callback);return id;},clear(id){timers.delete(id);}};
 const watchdog=new PlaybackWatchdog(value=>notices.push(value),clock);watchdog.waiting();watchdog.waiting();eq(timers.size,1,'Repeated loading events do not postpone recovery indefinitely.');const obsolete=[...timers.values()][0];watchdog.ready();obsolete();eq(notices,[false],'A late timeout cannot undo ready playback.');watchdog.waiting();[...timers.values()][0]();eq(notices,[false,true],'A stalled load exposes recovery after fifteen seconds.');const late=[...timers.values()][0];watchdog.close();late();eq(notices,[false,true],'Unmounted recovery cannot update state.');eq(timers.size,0);watchdog.waiting();eq(timers.size,0);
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
 async function mobile({ready=true,privacy=true,autoplay=true,dataSaver=false,bookmark=new PlaybackBookmark('fixture','video')}={}){
  const bus=events(),background=events(),writes=[],gate=deferred(),caption=deferred();let plays=0,pauses=0;
  const player={status:ready?'readyToPlay':'loading',duration:100,currentTime:0,availableSubtitleTracks:[],play(){plays++;},pause(){pauses++;},addListener:bus.on};
  const prefs={...preferences,historyEnabled:privacy,autoplay,dataSaver};
  const client={mediaUrl:x=>x,mediaHeaders:()=>({}),progressSink:()=>async value=>{writes.push({...value});if(writes.length===1)await gate.promise;},captions:async()=>caption.promise};
  const view=renderer();
  const packages={...view.packages,'react-native':{AppState:{addEventListener:background.on},Modal:'modal',ScrollView:'scroll',Text:'text',View:'view'},'expo-video':{VideoView:'video',useVideoPlayer:(_source,setup)=>{setup(player);return player;}},'../../shared/contracts':contracts,'../../shared/captions':tracks,'../../shared/progress':{ProgressQueue},'../../shared/playback':recovery,'./session':{useSession:()=>({client,account:{preferences:prefs}})},'./ui':{Body:'body',Button:'button',ErrorBox:'error',Loading:'loading',useRequest:()=>({value:source})}};
  const {VideoPlayer}=await component('clients/mobile/src/Player.tsx',packages);let retries=0;
  const props={source,bookmark,retry(){retries++;},next(){}};view.mount(VideoPlayer,props);
  return {player,bus,background,view,writes,gate,caption,prefs,bookmark,render:()=>view.mount(VideoPlayer,props),retries:()=>retries,plays:()=>plays,pauses:()=>pauses};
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
 function find(node,predicate){if(!node||typeof node!=='object')return null;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const result=find(child,predicate);if(result)return result;}return null;}
 const broken=await mobile();broken.player.currentTime=63;broken.bus.emit('timeUpdate',{currentTime:63});broken.player.currentTime=0;broken.bus.emit('statusChange',{status:'error',error:{message:'raw provider detail'}});broken.bus.emit('playingChange',{isPlaying:false});
 const retry=find(broken.render(),node=>node.type==='button'&&node.props.children==='Retry video');ok(retry,'Fatal Android/iOS playback exposes a retry control.');retry.props.onPress();eq(broken.retries(),1,'Retry delegates to a fresh authorized playback request.');eq(broken.bookmark.resume(24,true),63);broken.view.unmount();broken.gate.resolve();broken.caption.resolve('');await tick();eq(broken.writes.map(v=>v.position),[63,63],'A failed player reset cannot overwrite the bookmark with zero.');
 const retried=await mobile({bookmark:broken.bookmark,dataSaver:true});eq(retried.player.currentTime,63,'A replacement player starts at the captured retry position.');eq(retried.plays(),0,'Retry still respects data saver.');retried.player.duration=NaN;const forward=find(retried.render(),node=>node.type==='button'&&node.props.children==='Forward 10 seconds');forward.props.onPress();eq(retried.player.currentTime,63,'Unknown duration does not corrupt the native seek position.');retried.view.unmount();retried.gate.resolve();retried.caption.resolve('');await tick();

 const domEvents=events(),docEvents=events(),desktopWrites=[],desktopGate=deferred();let desktopPlays=0;
 const element={duration:100,currentTime:0,addEventListener:domEvents.on,removeEventListener(name,fn){const handle=domEvents.on(name,fn);handle.remove();},canPlayType:()=>'',load(){},play:async()=>{desktopPlays++;},pause(){},removeAttribute(){}};
 // DOM removeEventListener must remove the registered handler, not a new wrapper.
 const registered=new Map();element.addEventListener=(name,fn)=>{if(!registered.has(name))registered.set(name,new Map());registered.get(name).set(fn,domEvents.on(name,fn));};element.removeEventListener=(name,fn)=>{registered.get(name)?.get(fn)?.remove();};
 const account={userId:'fixture-viewer',deviceEpoch:3,preferences:{...preferences}};
 const view=renderer(element);
 const document={hidden:false,addEventListener:docEvents.on,removeEventListener(_name,fn){document.handles.get(fn)?.remove();},handles:new Map()};
 document.addEventListener=(name,fn)=>{document.handles.set(fn,docEvents.on(name,fn));};
 const window={stream:{media:async()=>({hls:false,url:source.video}),captions:async()=>'',progress:async(user,epoch,value)=>{assert.equal(user,account.userId);assert.equal(epoch,account.deviceEpoch);desktopWrites.push({...value});if(desktopWrites.length===1)await desktopGate.promise;}}};
 const packages={...view.packages,'../../../shared/contracts':contracts,'../../../shared/progress':{ProgressQueue},'../../../shared/playback':recovery,'../../../shared/captions':tracks,'./session':{useSession:()=>({account})},'./request':{useRequest:()=>({value:source})},'./Collections':{ErrorBox:'error'}};
 const {VideoPlayer}=await component('clients/desktop/src/renderer/Player.tsx',packages,{window,document});let desktopRetries=0;
 const desktopBookmark=new PlaybackBookmark('fixture','video'),desktopProps={source,bookmark:desktopBookmark,retry(){desktopRetries++;},next(){}};view.mount(VideoPlayer,desktopProps);await tick();domEvents.emit('loadedmetadata');eq(element.currentTime,24);eq(desktopPlays,1);
 element.currentTime=55;domEvents.emit('loadedmetadata');eq(element.currentTime,55,'Repeated Windows metadata does not replay the initial seek.');eq(desktopPlays,1);
 domEvents.emit('timeupdate');element.currentTime=79;domEvents.emit('timeupdate');element.currentTime=0;domEvents.emit('error');domEvents.emit('pause');const desktopRetry=find(view.mount(VideoPlayer,desktopProps),node=>node.type==='button'&&node.props.children==='Retry video');ok(desktopRetry,'Windows fatal playback exposes recovery.');desktopRetry.props.onClick();eq(desktopRetries,1);view.unmount();desktopGate.resolve();await tick();eq(desktopWrites.map(v=>v.position),[55,79],'Windows cleanup preserves the final valid position after media reset.');eq(desktopBookmark.resume(24,true),79);eq(domEvents.count(),0);eq(docEvents.count(),0);
 console.log('PASS: '+checks+' actual native/Windows player resume, privacy, cleanup, replay and final-progress checks.');
}finally{await rm(temporary,{recursive:true,force:true});}
