(() => {
 const video=document.getElementById('stream-video');if(!video||video.dataset.bound==='yes')return;video.dataset.bound='yes';
 const $=id=>document.getElementById(id),error=$('video-error'),status=$('progress-status'),resume=$('resume-actions'),playerStatus=$('player-status'),ur=video.dataset.language==='ur-Latn';
 const say=(en,urdu)=>{playerStatus.textContent=ur?urdu:en;playerStatus.hidden=false};
 let lastSave=0,saving=false,started=false,pendingResume=null,nextTimer=null,sleepTimer=null,sleeping=false;
 let hls=null,hlsState='idle',mediaRecovery=0,hlsGeneration=0,libraryRequest=null,loadStarted=false;
 let away=false,playRequested=false;
 const isHls=video.dataset.streamType==='hls',buffer=$('buffering-status'),quality=$('player-quality'),audio=$('player-audio');
 const needsHls=isHls&&!video.canPlayType?.('application/vnd.apple.mpegurl');
 const playButton=$('player-play');
 function updatePlayControl(){
  if(!playButton)return;const active=!away&&(playRequested||!video.paused);
  $('player-play-label').textContent=active?'Pause':'Play';$('player-play-icon').hidden=active;$('player-pause-icon').hidden=!active;
  playButton.setAttribute('aria-label',active?(ur?'Video pause karein':'Pause video'):(ur?'Video chalaein':'Play video'));
 }
 let bufferTimer=null;
 function buffering(show){
  if(buffer)buffer.hidden=!show;
  clearTimeout(bufferTimer);
  if(show)bufferTimer=setTimeout(()=>{if(!video.paused&&video.readyState<3)say('The video is taking longer to load. Check your connection or retry.','Video load honay mein waqt lag raha hai. Internet check karein ya dobara try karein.')},15000);
 }
 video.addEventListener('waiting',()=>buffering(true));video.addEventListener('stalled',()=>buffering(!video.paused));
 video.addEventListener('playing',()=>buffering(false));video.addEventListener('canplay',()=>buffering(false));video.addEventListener('pause',()=>{playRequested=false;automaticPlay=false;updatePlayControl();buffering(false)});
 window.addEventListener('offline',()=>{buffering(false);say('You are offline. Reconnect, then retry the video.','Internet band hai. Connection wapas anay par video dobara try karein.')});
 window.addEventListener('online',()=>say('Your connection is back. Press Play or retry the video.','Internet wapas aa gaya. Play ya dobara try karein.'));
 function hlsLibrary(){
  if(window.Hls)return Promise.resolve(window.Hls);
  if(libraryRequest)return libraryRequest;
  libraryRequest=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='/vendor/hls.js?v=1.7.3';script.async=true;
   const timeout=setTimeout(()=>{script.remove();reject(new Error('HLS player did not load'))},12000);
   script.onload=()=>{clearTimeout(timeout);window.Hls?resolve(window.Hls):reject(new Error('HLS player is unavailable'))};
   script.onerror=()=>{clearTimeout(timeout);script.remove();reject(new Error('HLS player did not load'))};document.head.appendChild(script);
  }).finally(()=>{libraryRequest=null});
  return libraryRequest;
 }
 function rememberPosition(){if(pendingResume===null&&Number.isFinite(video.currentTime)&&video.currentTime>0)pendingResume=video.currentTime}
 function releaseHls(){hlsGeneration++;hlsState='idle';loadStarted=false;const old=hls;hls=null;old?.destroy()}
 function startHlsLoad(){if(!hls||hlsState!=='ready'||loadStarted)return;loadStarted=true;hls.startLoad(pendingResume??-1)}
 async function initializeHls(allowAutoplay=false){
  if(!needsHls||away||hlsState==='loading')return;
  rememberPosition();releaseHls();const generation=hlsGeneration;hlsState='loading';buffering(true);
  if(quality)$('quality-tool').hidden=true;if(audio)$('audio-tool').hidden=true;
  try{
   const Hls=await hlsLibrary();
   // A departed page or a newer retry must not receive this old initialization.
   if(away||generation!==hlsGeneration)return;
   if(!Hls.isSupported())throw new Error('HLS is not supported on this device');
   const engine=new Hls({enableWorker:true,autoStartLoad:video.dataset.dataSaver!=='yes',startLevel:-1,capLevelToPlayerSize:true});hls=engine;
   const active=()=>!away&&generation===hlsGeneration&&hls===engine;
   engine.on(Hls.Events.MANIFEST_PARSED,()=>{
    if(!active())return;hlsState='ready';error.hidden=true;buffering(false);
    if(quality){quality.replaceChildren(new Option(ur?'Khudkar':'Auto','-1'));engine.levels.forEach((level,index)=>quality.add(new Option(level.height?`${level.height}p`:`${Math.round(level.bitrate/1000)} kbps`,String(index))));quality.value='-1';$('quality-tool').hidden=engine.levels.length<2;}
    if(video.dataset.dataSaver==='yes'&&engine.levels.length){const lowest=engine.levels.reduce((best,level,index)=>level.bitrate<engine.levels[best].bitrate?index:best,0);engine.autoLevelCapping=lowest;}
    if(playRequested||allowAutoplay&&automaticPlay)play();
   });
   engine.on(Hls.Events.AUDIO_TRACKS_UPDATED,(_,data)=>{if(!active()||!audio)return;audio.replaceChildren();data.audioTracks.forEach((track,index)=>audio.add(new Option(track.name||track.lang||`Audio ${index+1}`,String(index))));audio.value=String(engine.audioTrack);$('audio-tool').hidden=data.audioTracks.length<2;});
   engine.on(Hls.Events.AUDIO_TRACK_SWITCHED,(_,data)=>{if(active()&&audio)audio.value=String(data.id)});
   engine.on(Hls.Events.ERROR,(_,data)=>{if(!active()||!data.fatal)return;buffering(false);if(data.type===Hls.ErrorTypes.MEDIA_ERROR&&mediaRecovery<1){mediaRecovery++;engine.recoverMediaError();say('Recovering video playback…','Video playback dobara chalanay ki koshish…')}else{hlsState='error';playRequested=false;automaticPlay=false;updatePlayControl();error.hidden=false;say('This stream could not load. Retry or report the video problem.','Ye stream load nahi ho saki. Dobara try karein ya masla report karein.')}});
   engine.loadSource(video.dataset.videoSrc);engine.attachMedia(video);
  }catch{
   if(away||generation!==hlsGeneration)return;
   hlsState='error';playRequested=false;automaticPlay=false;updatePlayControl();buffering(false);error.hidden=false;say('This HLS stream could not start on this device. Try another browser or report the problem.','Is device par HLS stream shuru nahi ho saki. Doosra browser try karein ya masla report karein.');
  }
 }
 quality?.addEventListener('change',()=>{if(!hls)return;const level=Number(quality.value);if(!Number.isInteger(level)||level< -1||level>=hls.levels.length)return;hls.autoLevelCapping=-1;hls.loadLevel=level;say('Video quality updated. Buffered video may finish before it changes.','Video quality badal di gayi. Pehle se loaded video ke baad nayi quality aa sakti hai.')});
 audio?.addEventListener('change',()=>{if(hls){hls.audioTrack=Number(audio.value);say('Audio track changed.','Audio zubaan badal di gayi.')}});
 const resumeAt=Number(video.dataset.resumeAt)||0,speed=Number(video.dataset.speed)||1;
 let automaticPlay=video.dataset.autoplay==='yes'&&resumeAt<=0;
 try{video.volume=Math.min(1,Math.max(0,Number(video.dataset.volume)/100));video.muted=video.dataset.startMuted==='yes';video.playbackRate=speed}catch{}
 $('player-tools').hidden=false;updatePlayControl();
 const speedControl=$('player-speed');speedControl.addEventListener('change',()=>{try{video.playbackRate=Number(speedControl.value)}catch{say('This playback speed is not available.','Ye playback speed available nahi hai.')}});
 video.addEventListener('ratechange',()=>{speedControl.value=String(video.playbackRate)});
 const tracks=()=>Array.from(video.textTracks).filter(t=>t.kind==='subtitles'||t.kind==='captions');
 function setCaptions(show){tracks().forEach((track,i)=>{track.mode=show&&i===0?'showing':'disabled'});$('toggle-subtitles')?.setAttribute('aria-pressed',String(show&&tracks().length>0))}
 const subtitleButton=$('toggle-subtitles');if(subtitleButton){setCaptions(video.dataset.subtitles==='yes');subtitleButton.addEventListener('click',()=>setCaptions(!tracks().some(t=>t.mode==='showing')));video.textTracks.addEventListener('change',()=>subtitleButton.setAttribute('aria-pressed',String(tracks().some(t=>t.mode==='showing'))));}
 video.addEventListener('error',()=>{if(away)return;if(hlsState!=='loading')error.hidden=false;buffering(false)});video.querySelector('source')?.addEventListener('error',()=>{if(!away&&!needsHls)error.hidden=false});video.addEventListener('loadeddata',()=>{if(!away){error.hidden=true;buffering(false)}});
 $('retry-video').addEventListener('click',()=>{error.hidden=true;mediaRecovery=0;rememberPosition();playRequested=false;automaticPlay=false;if(needsHls){releaseHls();initializeHls()}else video.load();updatePlayControl();say('Video reloaded. Press Play to try again.','Video dobara load ki gayi. Play dabaein.')});
 async function play(){
  if(away)return;playRequested=true;automaticPlay=false;updatePlayControl();
  if(needsHls&&hlsState!=='ready'){initializeHls();say('Preparing the video player…','Video player tayyar ho raha hai…');return;}
  const generation=hlsGeneration;startHlsLoad();try{await video.play()}catch{if(away||generation!==hlsGeneration)return;playRequested=false;updatePlayControl();say('Press Play in the video controls to start watching.','Video controls mein Play daba kar dekhein.')}
 }
 playButton?.addEventListener('click',()=>{if(playRequested||!video.paused){const pending=playRequested&&video.paused;playRequested=false;automaticPlay=false;video.pause();updatePlayControl();if(pending)say('Playback cancelled. Press Play when you are ready.','Play rok di gayi. Jab tayyar hon Play dabaein.')}else play()});
 function seek(seconds){if(!Number.isFinite(video.duration)||!Number.isFinite(seconds))return false;video.currentTime=Math.max(0,Math.min(seconds,Math.max(0,video.duration-.1)));return true}
 function startAt(seconds){pendingResume=seconds;if(video.readyState>=1&&seek(seconds))pendingResume=null;else if(!needsHls)video.load();resume.hidden=true;play()}
 video.addEventListener('loadedmetadata',()=>{if(away)return;if(pendingResume!==null&&seek(pendingResume))pendingResume=null;if(subtitleButton)setCaptions(video.dataset.subtitles==='yes')});
 $('resume-video').addEventListener('click',()=>startAt(resumeAt));$('restart-video').addEventListener('click',()=>startAt(0));
 $('seek-back').addEventListener('click',()=>seek(video.currentTime-10));$('seek-forward').addEventListener('click',()=>seek(video.currentTime+10));
 const full=$('player-fullscreen');if(!video.requestFullscreen&&!video.webkitEnterFullscreen)full.hidden=true;
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(video.requestFullscreen)await video.requestFullscreen();else video.webkitEnterFullscreen?.()}catch{say('Use the video’s fullscreen control on this device.','Is device par video ka fullscreen control use karein.')}}full.addEventListener('click',fullscreen);
 const pip=$('player-pip');if(document.pictureInPictureEnabled&&video.requestPictureInPicture){pip.hidden=false;pip.addEventListener('click',async()=>{try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await video.requestPictureInPicture()}catch{say('Start the video before opening picture in picture.','Floating video kholne se pehle video Play karein.')}})}
 $('sleep-timer').addEventListener('change',()=>{clearTimeout(sleepTimer);sleeping=false;const minutes=Number($('sleep-timer').value);if(minutes>0){sleepTimer=setTimeout(()=>{sleeping=true;cancelNext();video.pause();$('sleep-timer').value='0';say('Sleep timer finished. Playback paused.','Sleep timer mukammal. Video pause kar di gayi.')},minutes*60000);say(`Playback will pause in ${minutes} minutes.`,`${minutes} minutes baad video pause ho jayegi.`)}else say('Sleep timer is off.','Sleep timer band hai.')});
 function cancelNext(){if(nextTimer!==null)clearInterval(nextTimer);nextTimer=null;if($('next-countdown'))$('next-countdown').hidden=true}
 $('cancel-next')?.addEventListener('click',cancelNext);
 function startNext(){const next=video.dataset.nextUrl;if(video.dataset.autoNext!=='yes'||!next||sleeping||!$('next-countdown'))return;cancelNext();let remaining=8;$('next-seconds').textContent='8';$('next-countdown').hidden=false;nextTimer=setInterval(()=>{remaining--;$('next-seconds').textContent=String(remaining);if(remaining<=0){cancelNext();const url=new URL(next,location.origin);if(url.origin===location.origin&&url.pathname.startsWith('/watch/')){url.searchParams.set('continue','1');location.assign(url.pathname+url.search)}}},1000)}
 video.addEventListener('play',()=>{if(away)return;started=true;playRequested=true;automaticPlay=false;updatePlayControl();resume.hidden=true;cancelNext();if(needsHls&&hlsState!=='ready')initializeHls();else startHlsLoad()});
 async function save(force=false){
  if(video.dataset.saveProgress!=='yes'||!started||!Number.isFinite(video.duration)||video.duration<1||saving||away&&!force||needsHls&&hlsState!=='ready')return;
  if(!force&&Date.now()-lastSave<15000)return;lastSave=Date.now();saving=true;
  try{const response=await fetch('/api/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({titleId:video.dataset.titleId,episodeId:video.dataset.episodeId,position:video.currentTime,duration:video.duration}),keepalive:force});if(!response.ok)throw new Error('save');const result=await response.json();if(result.disabled){video.dataset.saveProgress='no';status.textContent=ur?'Watch history band hai.':'Watch history is turned off.'}else status.textContent=ur?'Watch progress save ho gayi.':'Watch progress saved.'}catch{status.textContent=ur?'Progress save nahi ho saki. Dobara try hogi.':'Progress could not save. It will retry while you watch.'}finally{saving=false}
 }
 video.addEventListener('timeupdate',()=>save());video.addEventListener('pause',()=>save(true));video.addEventListener('ended',()=>{playRequested=false;updatePlayControl();save(true);startNext()});
 window.addEventListener('pagehide',()=>{save(true);away=true;playRequested=false;automaticPlay=false;if(needsHls){rememberPosition();video.pause();releaseHls()}updatePlayControl();cancelNext();clearTimeout(sleepTimer);sleeping=false;$('sleep-timer').value='0';buffering(false)});
 window.addEventListener('pageshow',event=>{if(!event.persisted||!away)return;away=false;updatePlayControl();if(needsHls){mediaRecovery=0;error.hidden=true;initializeHls();say('Player restored. Press Play to continue.','Player wapas tayyar hai. Jaari rakhnay ke liye Play dabaein.')}});
 if(video.dataset.shortcuts==='yes')document.addEventListener('keydown',event=>{if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.repeat||event.target.closest?.('input,textarea,select,button,a,summary,[contenteditable]'))return;const key=event.key.toLowerCase();if(!['k',' ','j','l','m','f','c'].includes(key))return;event.preventDefault();if(key==='k'||key===' ')video.paused?play():video.pause();if(key==='j')seek(video.currentTime-10);if(key==='l')seek(video.currentTime+10);if(key==='m')video.muted=!video.muted;if(key==='f')fullscreen();if(key==='c'&&subtitleButton)setCaptions(!tracks().some(t=>t.mode==='showing'))});
 if(needsHls)initializeHls(true);
 if(automaticPlay&&!needsHls)play();
})();
