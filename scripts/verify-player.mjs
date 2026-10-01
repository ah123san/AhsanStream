// Behavioral checks of the small playback enhancement; this is not browser/codec QA.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/player.js',import.meta.url),'utf8');
let checks=0;
function check(value,message){assert.ok(value,message);checks++;}
function setup(options={}){
 const elements=new Map(),timers=new Map(),intervals=new Map(),calls=[],navigation=[];let id=0;
 class Node{
  constructor(name){this.name=name;this.hidden=true;this.dataset={};this.value='';this.textContent='';this.events={};this.attributes={};this.options=[];}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn)}
  emit(type,event={}){for(const fn of this.events[type]||[])fn({target:this,...event})}
  setAttribute(key,value){this.attributes[key]=value}
  closest(){return null}
  replaceChildren(...items){this.options=items}
  add(item){this.options.push(item)}
 }
 const names=['stream-video','video-error','progress-status','resume-actions','player-status','player-tools','player-speed','toggle-subtitles','retry-video','resume-video','restart-video','seek-back','seek-forward','player-fullscreen','player-pip','sleep-timer','next-countdown','next-seconds','cancel-next','buffering-status','player-quality','player-audio','quality-tool','audio-tool'];
 for(const name of names)elements.set(name,new Node(name));
 const video=elements.get('stream-video'),track={kind:'subtitles',mode:'disabled'},tracks=[track];tracks.addEventListener=()=>{};
 Object.assign(video,{duration:52,currentTime:0,readyState:1,paused:true,volume:1,muted:false,playbackRate:1,textTracks:tracks});
 Object.assign(video.dataset,{saveProgress:'yes',titleId:'movie-1',episodeId:'episode-1',resumeAt:'18',speed:'1.5',volume:'35',startMuted:'yes',autoplay:'no',subtitles:'yes',shortcuts:'yes',autoNext:'yes',nextUrl:'/watch/movie-1?episode=episode-2',language:'en',...options});
 video.play=async()=>{if(options.rejectPlay)throw new Error('gesture');video.paused=false;video.emit('play')};
 video.pause=()=>{video.paused=true;video.emit('pause')};video.load=()=>{calls.push({load:true})};video.querySelector=()=>new Node('source');video.requestFullscreen=async()=>{calls.push({full:true})};video.requestPictureInPicture=async()=>{calls.push({pip:true})};
 const document=new Node('document');document.getElementById=name=>elements.get(name)||null;document.pictureInPictureEnabled=true;document.fullscreenElement=null;document.exitFullscreen=async()=>{};
 const window=new Node('window');
 let activeHls=null;
 class FakeHls{
  static Events={MANIFEST_PARSED:'manifest',AUDIO_TRACKS_UPDATED:'audio',AUDIO_TRACK_SWITCHED:'switched',ERROR:'error'};
  static ErrorTypes={MEDIA_ERROR:'media'};
  static isSupported(){return !options.hlsUnsupported}
  constructor(config){activeHls=this;this.config=config;this.events={};this.levels=[{height:360,bitrate:400000},{height:720,bitrate:1000000}];this.audioTrack=0;this.autoLevelCapping=-1;this.recoveries=0;this.starts=0;this.destroyed=false;}
  on(type,fn){this.events[type]=fn}
  emit(type,data={}){this.events[type]?.(type,data)}
  loadSource(src){this.src=src}
  attachMedia(media){this.video=media}
  startLoad(){this.starts++}
  recoverMediaError(){this.recoveries++}
  destroy(){this.destroyed=true}
 }
 window.Hls=FakeHls;video.canPlayType=()=>options.nativeHls?'probably':'';
 const context={document,window,URL,Option:class{constructor(text,value){this.text=text;this.value=value}},location:{origin:'https://app.test',assign:value=>navigation.push(value)},fetch:async(url,request)=>{calls.push({url,request});return {ok:true,json:async()=>({saved:true})}},setTimeout:fn=>{timers.set(++id,fn);return id},clearTimeout:timer=>timers.delete(timer),setInterval:fn=>{intervals.set(++id,fn);return id},clearInterval:timer=>intervals.delete(timer)};
 vm.runInNewContext(source,context);
 return {video,track,elements,calls,navigation,document,window,timers,intervals,hls:()=>activeHls,click:name=>elements.get(name).emit('click'),change:(name,value)=>{elements.get(name).value=value;elements.get(name).emit('change')},key:(value,target)=>{const event={key:value,target:target||document,preventDefault(){this.prevented=true}};document.emit('keydown',event);return event},tick:()=>{for(const fn of [...intervals.values()])fn()},flush:async()=>{await new Promise(resolve=>setImmediate(resolve))}};
}
const a=setup();check(a.video.volume===.35&&a.video.muted&&a.video.playbackRate===1.5,'Saved playback preferences apply');check(a.track.mode==='showing','Default captions enabled');check(!a.elements.get('player-tools').hidden,'Tools available after initialization');
a.click('resume-video');check(a.video.currentTime===18&&!a.video.paused,'Resume starts at saved position');a.change('player-speed','2');check(a.video.playbackRate===2,'Speed control changes actual playback');a.click('seek-forward');check(a.video.currentTime===28,'Forward seek');a.click('seek-back');check(a.video.currentTime===18,'Back seek');a.click('toggle-subtitles');check(a.track.mode==='disabled','Caption button toggles actual track');a.key('m');check(!a.video.muted,'Keyboard mute');a.key('j');check(a.video.currentTime===8,'Keyboard seek');
const typed=a.key('l',{closest:()=>true});check(!typed.prevented&&a.video.currentTime===8,'Typing in fields is not intercepted');a.key('f');a.click('player-pip');await a.flush();check(a.calls.some(c=>c.full)&&a.calls.some(c=>c.pip),'Fullscreen and PiP request native APIs');
a.video.emit('timeupdate');await a.flush();const saved=a.calls.find(c=>c.url==='/api/progress');check(!!saved,'Progress posts while watching');check(JSON.parse(saved.request.body).titleId==='movie-1'&&JSON.parse(saved.request.body).episodeId==='episode-1','Progress saves the active title/episode');a.video.emit('timeupdate');await a.flush();check(a.calls.filter(c=>c.url==='/api/progress').length===1,'Progress is throttled');
a.video.emit('ended');check(!a.elements.get('next-countdown').hidden,'Next-episode countdown appears');a.tick();check(a.elements.get('next-seconds').textContent==='7','Countdown advances');a.click('cancel-next');for(let n=0;n<10;n++)a.tick();check(a.navigation.length===0&&a.elements.get('next-countdown').hidden,'Cancellation prevents next navigation');a.video.emit('ended');for(let n=0;n<8;n++)a.tick();check(a.navigation[0]==='/watch/movie-1?episode=episode-2&continue=1','Next navigation includes automatic-continuation intent');
a.change('sleep-timer','15');check(a.timers.size===1,'Sleep timer armed');for(const fn of a.timers.values())fn();check(a.video.paused&&a.elements.get('sleep-timer').value==='0','Sleep timer pauses video');a.video.emit('ended');check(a.elements.get('next-countdown').hidden,'Sleep timer prevents automatic next');a.click('retry-video');check(a.calls.some(c=>c.load),'Retry reloads media');a.video.emit('error');check(!a.elements.get('video-error').hidden,'Media errors expose recovery');a.video.emit('loadeddata');check(a.elements.get('video-error').hidden,'Successful media load clears error');
const b=setup({saveProgress:'no',shortcuts:'no',autoNext:'no'});b.click('restart-video');b.video.emit('timeupdate');b.video.emit('ended');await b.flush();check(!b.calls.some(c=>c.url==='/api/progress'),'History disabled sends no progress');b.key('j');check(b.video.currentTime===0,'Disabled shortcuts do not seek');check(b.elements.get('next-countdown').hidden,'Disabled auto-next never starts');
const c=setup({resumeAt:'0',autoplay:'yes',rejectPlay:true});await c.flush();check(!c.elements.get('player-status').hidden&&c.elements.get('player-status').textContent.includes('Press Play'),'Blocked autoplay gives useful recovery');
const d=setup({nextUrl:'https://outside.test/watch/x'});d.video.emit('ended');for(let n=0;n<8;n++)d.tick();check(d.navigation.length===0,'Next episode cannot redirect off-site');
const e=setup({streamType:'hls',videoSrc:'https://media.test/master.m3u8',dataSaver:'yes'});await e.flush();check(e.hls()?.src==='https://media.test/master.m3u8'&&e.hls().video===e.video,'HLS source attaches to the actual video');check(e.hls().config.autoStartLoad===false,'HLS data saver defers segment loading');e.hls().emit('manifest');check(!e.elements.get('quality-tool').hidden&&e.elements.get('player-quality').options.length===3,'Manifest exposes actual available qualities');check(e.hls().autoLevelCapping===0,'Data saver caps automatic selection to the lowest supplied bitrate');e.change('player-quality','1');check(e.hls().loadLevel===1&&e.hls().autoLevelCapping===-1,'Manual quality selection updates the HLS engine');e.hls().emit('audio',{audioTracks:[{name:'English'},{name:'Hindi'}]});check(!e.elements.get('audio-tool').hidden&&e.elements.get('player-audio').options.length===2,'Available audio tracks appear');e.change('player-audio','1');check(e.hls().audioTrack===1,'Audio selection changes the HLS engine');e.video.emit('play');check(e.hls().starts===1,'Playback starts deferred HLS loading');e.hls().emit('error',{fatal:true,type:'media'});check(e.hls().recoveries===1,'First fatal media error attempts recovery');e.hls().emit('error',{fatal:true,type:'media'});check(!e.elements.get('video-error').hidden&&e.hls().recoveries===1,'Repeated fatal error exposes retry without a recovery loop');e.video.emit('waiting');check(!e.elements.get('buffering-status').hidden,'Waiting exposes a loading state');e.video.emit('playing');check(e.elements.get('buffering-status').hidden,'Playback clears loading state');e.window.emit('offline');check(e.elements.get('player-status').textContent.includes('offline'),'Offline gives clear guidance');e.window.emit('pagehide');check(e.hls().destroyed,'Leaving releases HLS resources');
const f=setup({streamType:'hls',hlsUnsupported:true});await f.flush();check(!f.elements.get('video-error').hidden,'Unsupported HLS exposes a recoverable error');const g=setup({streamType:'hls',nativeHls:true,autoplay:'yes',resumeAt:'0'});await g.flush();check(g.hls()===null&&!g.video.paused,'Native HLS avoids the library and honors autoplay');
console.log(`PASS: ${checks} playback behavior checks (existing controls plus HLS quality/audio, buffering, recovery and native fallback; not browser/codec QA).`);
