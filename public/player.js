(() => {
 const video=document.getElementById('stream-video');if(!video||video.dataset.bound==='yes')return;video.dataset.bound='yes';
 const $=id=>document.getElementById(id),error=$('video-error'),status=$('progress-status'),resume=$('resume-actions'),playerStatus=$('player-status'),ur=video.dataset.language==='ur-Latn';
 const say=(en,urdu)=>{playerStatus.textContent=ur?urdu:en;playerStatus.hidden=false};
 let lastSave=0,saving=false,pendingSave=null,inFlightProgress='',started=false,pendingResume=null,nextTimer=null,sleepTimer=null,sleeping=false;
 let hls=null,hlsState='idle',mediaRecovery=0,hlsGeneration=0,libraryRequest=null,loadStarted=false;
 let away=false,playRequested=false;
 const isHls=video.dataset.streamType==='hls',buffer=$('buffering-status'),quality=$('player-quality'),audio=$('player-audio');
 const needsHls=isHls&&!video.canPlayType?.('application/vnd.apple.mpegurl');
 let offline=window.navigator?.onLine===false,problemKind=null,manifestTimer=null;
 let mediaProbe=null,mediaProbeGeneration=0,diagnosticAttempted=false;
 const accessLink=$('video-access-link'),signInHref=accessLink?.getAttribute?.('href')||'/signin';
 const accessActions={
  'signed-out':[signInHref,'Sign in','Sign in karein'],
  membership:['/membership','Check membership','Membership dekhein'],
  restricted:['/profile','Open profile','Profile kholein'],
  paused:['/playback-paused','View update','Website ka paigham dekhein']
 };
 const problems={
  generic:['Video could not play','Retry the video. If it still fails, report the problem so the video can be checked.','Video nahi chal saki','Video dobara try karein. Masla rahe to report karein taa ke video check ki ja sake.'],
  stopped:['Video loading stopped','Press Retry, then Play to load this video again.','Video ki loading ruk gayi','Video dobara load karne ke liye Retry, phir Play dabaein.'],
  network:['Video could not load','The video could not be downloaded. Check your connection and retry. If it still fails, report this video.','Video load nahi ho saki','Internet connection check karein aur video dobara try karein. Masla rahe to video report karein.'],
  offline:['You are offline','Reconnect to the Internet, then press Retry and Play.','Internet band hai','Internet wapas anay par Retry, phir Play dabaein.'],
  decode:['Video playback failed','The browser could not decode this video. Retry once; if it still fails, report the video or try another browser.','Video playback nahi ho saki','Browser ye video chala nahi saka. Aik baar dobara try karein; masla rahe to report karein ya doosra browser use karein.'],
  format:['Video cannot play in this browser','This video source or format may not be supported. Try another browser or report this video so its file and link can be checked.','Is browser mein video nahi chal rahi','Ye video source ya format shayad support na ho. Doosra browser try karein ya masla report karein.'],
  source:['Video source could not load','This video source could not load. Retry; if it still fails, report the video so its link or file can be checked.','Video ka source load nahi ho saka','Video dobara try karein. Masla rahe to report karein taa ke us ka link ya file check ki ja sake.'],
  missing:['Stream is unavailable','The video host could not find this stream. Report the problem so its link or file can be checked.','Stream available nahi hai','Video host ko ye stream nahi mili. Masla report karein taa ke link ya file check ki ja sake.'],
  access:['Stream access was refused','The video host refused access to this stream. Report the problem so its link or permissions can be checked.','Stream ki access nahi mili','Video host ne is stream ki access nahi di. Masla report karein taa ke link ya permissions check ki ja sakein.'],
  library:['Streaming player could not load','The streaming player could not load. Check your connection and press Retry.','Streaming player load nahi ho saka','Internet connection check karein aur Retry dabaein.'],
  slow:['Loading is taking longer','The video is still trying to load. You can wait, check your connection or press Retry.','Loading mein waqt lag raha hai','Video abhi load honay ki koshish kar rahi hai. Aap intezar, Internet check ya Retry kar sakte hain.'],
  'signed-out':['Sign in to continue','Sign in to check your viewing access, then reopen this video.','Dekhnay ke liye sign in karein','Apni viewing access check karne ke liye sign in karein, phir ye video dobara kholein.'],
  membership:['Check your membership','Your viewing access changed. Open Membership to check this account.','Apni membership dekhein','Aap ki viewing access badal gayi hai. Apne account ki membership check karein.'],
  restricted:['Account access changed','Open your profile or contact support to review your account access.','Account ki access badal gayi hai','Apni profile kholein ya access check karne ke liye support se rabta karein.'],
  paused:['Playback is temporarily paused','Please try again later. Check the website update or report the problem.','Video playback filhal band hai','Kuch dair baad try karein. Website ka paigham dekhein ya masla report karein.'],
  unavailable:['This video is unavailable','Choose another title or report this video so its file and access can be checked.','Ye video available nahi hai','Doosri movie ya episode dekhein, ya ye video report karein taa ke file aur access check ho sake.'],
  'storage-mismatch':['This video needs attention','The stored video needs an owner review. Report this video or choose another title.','Ye video check karni hai','Is video ko owner ke check karne ki zaroorat hai. Masla report karein ya doosri video dekhein.'],
  'file-changed':['Video changed while loading','Press Retry, then Play. If this keeps happening, report the video.','Loading ke dauran video badal gayi','Retry, phir Play dabaein. Masla baar baar aaye to video report karein.'],
  'storage-unavailable':['Video is temporarily unavailable','Retry in a moment. If it still fails, report this video.','Video filhal available nahi hai','Kuch dair baad dobara try karein. Masla rahe to video report karein.'],
  'storage-timeout':['Video loading timed out','Press Retry, then Play. If storage is still slow, wait a moment and retry.','Video ki loading ka waqt khatam ho gaya','Retry, phir Play dabaein. Loading phir bhi sust ho to kuch dair baad dobara try karein.'],
  'request-aborted':['Video loading was cancelled','Press Retry, then Play when you are ready.','Video ki loading cancel ho gayi','Jab tayyar hon to Retry, phir Play dabaein.'],
  'invalid-request':['Video could not load','Press Retry, then Play. Report this video if it still fails.','Video load nahi ho saki','Retry, phir Play dabaein. Masla rahe to video report karein.'],
  'stale-version':['Video has changed','Press Retry to load the current video, then Play.','Video badal gayi hai','Nayi video load karne ke liye Retry, phir Play dabaein.']
 };
 function cancelMediaProbe(){mediaProbeGeneration++;const probe=mediaProbe;mediaProbe=null;if(probe){clearTimeout(probe.timer);probe.controller.abort()}}
 function clearProblem(){cancelMediaProbe();diagnosticAttempted=false;error.hidden=true;problemKind=null;if(accessLink)accessLink.hidden=true}
 function showProblem(kind){
  if(away)return;if(offline&&['network','library','slow'].includes(kind))kind='offline';
  const copy=problems[kind]||problems.generic;problemKind=kind;
  $('video-error-heading').textContent=copy[ur?2:0];$('video-error-message').textContent=copy[ur?3:1];error.hidden=false;
  if(accessLink){const action=accessActions[kind];accessLink.hidden=!action;if(action){accessLink.setAttribute('href',action[0]);accessLink.textContent=action[ur?2:1]}}
 }
 function failPlayback(kind){
  if(needsHls)hlsState='error';clearTimeout(manifestTimer);manifestTimer=null;
  cancelNext();buffering(false);playRequested=false;automaticPlay=false;video.pause();updatePlayControl();playerStatus.hidden=true;showProblem(kind);
 }
 async function nativeFailure(kind){
  if(away||needsHls)return;
  if(diagnosticAttempted){if(mediaProbe)showProblem(kind);return;}
  failPlayback(kind);
  const src=video.dataset.videoSrc;
  // Diagnose only the Site's own protected uploads, never another host/sample.
  if(offline||!/^\/assets\/[a-zA-Z0-9_.-]+$/.test(src||''))return;
  diagnosticAttempted=true;const generation=++mediaProbeGeneration,controller=new AbortController(),probe={controller,timer:null};mediaProbe=probe;
  probe.timer=setTimeout(()=>{if(mediaProbe===probe)cancelMediaProbe()},4000);
  try{
   const response=await fetch(src,{method:'HEAD',credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'manual',signal:controller.signal});
   if(away||mediaProbe!==probe||generation!==mediaProbeGeneration||src!==video.dataset.videoSrc)return;
   const code=response.headers?.get('X-Stream-Media-Error'),expected={'signed-out':401,membership:403,restricted:403,paused:503,unavailable:404,'storage-mismatch':503,'file-changed':503,'storage-unavailable':503,'storage-timeout':503,'request-aborted':408,'invalid-request':400,'stale-version':412};
   if(Object.hasOwn(expected,code)&&response.status===expected[code])showProblem(code);
  }catch{ /* The immediate native error stays useful if diagnosis is unconfirmed. */ }
  finally{if(mediaProbe===probe){clearTimeout(probe.timer);mediaProbe=null}}
 }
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
  bufferTimer=null;
  if(!show&&problemKind==='slow'&&hlsState!=='loading')clearProblem();
  if(show)bufferTimer=setTimeout(()=>{bufferTimer=null;if(!away&&(!needsHls||hlsState==='ready')&&!video.paused&&video.readyState<3)showProblem('slow')},15000);
 }
 video.addEventListener('waiting',()=>buffering(true));video.addEventListener('stalled',()=>buffering(!video.paused));
 video.addEventListener('playing',()=>{buffering(false);if(!away&&!video.error&&(!needsHls||hlsState==='ready'))clearProblem()});video.addEventListener('canplay',()=>buffering(false));video.addEventListener('pause',()=>{playRequested=false;automaticPlay=false;updatePlayControl();buffering(false)});
 window.addEventListener('offline',()=>{offline=true;cancelMediaProbe();buffering(false);if(hlsState==='loading'||video.readyState<3&&(playRequested||!video.paused)||problemKind==='network'||problemKind==='library'||problemKind==='source')showProblem('offline');say('You are offline. Reconnect, then retry the video.','Internet band hai. Connection wapas anay par video dobara try karein.')});
 window.addEventListener('online',()=>{offline=false;if(problemKind==='offline')showProblem('network');say('Your connection is back. Press Play or retry the video.','Internet wapas aa gaya. Play ya dobara try karein.')});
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
 function releaseHls(){clearTimeout(manifestTimer);manifestTimer=null;hlsGeneration++;hlsState='idle';loadStarted=false;const old=hls;hls=null;old?.destroy()}
 function startHlsLoad(){if(!hls||hlsState!=='ready'||loadStarted)return;loadStarted=true;hls.startLoad(pendingResume??-1)}
 async function initializeHls(allowAutoplay=false){
  if(!needsHls||away||hlsState==='loading')return;
  rememberPosition();releaseHls();const generation=hlsGeneration;hlsState='loading';buffering(true);
  if(quality)$('quality-tool').hidden=true;if(audio)$('audio-tool').hidden=true;
  try{
   const Hls=await hlsLibrary();
   // A departed page or a newer retry must not receive this old initialization.
   if(away||generation!==hlsGeneration)return;
   if(!Hls.isSupported()){failPlayback('format');return;}
   const engine=new Hls({enableWorker:true,autoStartLoad:video.dataset.dataSaver!=='yes',startLevel:-1,capLevelToPlayerSize:true});hls=engine;
   const active=()=>!away&&generation===hlsGeneration&&hls===engine;
   engine.on(Hls.Events.MANIFEST_PARSED,()=>{
    if(!active()||hlsState!=='loading')return;clearTimeout(manifestTimer);manifestTimer=null;hlsState='ready';clearProblem();buffering(false);
    if(quality){quality.replaceChildren(new Option(ur?'Khudkar':'Auto','-1'));engine.levels.forEach((level,index)=>quality.add(new Option(level.height?`${level.height}p`:`${Math.round(level.bitrate/1000)} kbps`,String(index))));quality.value='-1';$('quality-tool').hidden=engine.levels.length<2;}
    if(video.dataset.dataSaver==='yes'&&engine.levels.length){const lowest=engine.levels.reduce((best,level,index)=>level.bitrate<engine.levels[best].bitrate?index:best,0);engine.autoLevelCapping=lowest;}
    if(playRequested||allowAutoplay&&automaticPlay)play();else say('Video ready. Press Play to watch.','Video tayyar hai. Dekhnay ke liye Play dabaein.');
   });
   engine.on(Hls.Events.AUDIO_TRACKS_UPDATED,(_,data)=>{if(!active()||!audio)return;audio.replaceChildren();data.audioTracks.forEach((track,index)=>audio.add(new Option(track.name||track.lang||`Audio ${index+1}`,String(index))));audio.value=String(engine.audioTrack);$('audio-tool').hidden=data.audioTracks.length<2;});
   engine.on(Hls.Events.AUDIO_TRACK_SWITCHED,(_,data)=>{if(active()&&audio)audio.value=String(data.id)});
   engine.on(Hls.Events.ERROR,(_,data)=>{
    if(!active()||hlsState==='error'||!data.fatal)return;
    const incompatible=[Hls.ErrorDetails.MANIFEST_INCOMPATIBLE_CODECS_ERROR,Hls.ErrorDetails.BUFFER_INCOMPATIBLE_CODECS_ERROR,Hls.ErrorDetails.BUFFER_ADD_CODEC_ERROR].includes(data.details);
    if(incompatible){failPlayback('format');return;}
    if(data.type===Hls.ErrorTypes.MEDIA_ERROR&&mediaRecovery<1){mediaRecovery++;buffering(false);engine.recoverMediaError();say('Recovering video playback…','Video playback dobara chalanay ki koshish…');return;}
    if(data.type===Hls.ErrorTypes.NETWORK_ERROR){const code=Number(data.response?.code);failPlayback(code===404||code===410?'missing':code===401||code===403?'access':'network');}
    else failPlayback(data.type===Hls.ErrorTypes.MEDIA_ERROR?'decode':'generic');
   });
   // This notice offers recovery without cancelling a stream that may still arrive.
   manifestTimer=setTimeout(()=>{manifestTimer=null;if(active()&&hlsState==='loading')showProblem('slow')},15000);
   engine.loadSource(video.dataset.videoSrc);engine.attachMedia(video);
  }catch{
   if(away||generation!==hlsGeneration)return;
   failPlayback(hls?'generic':'library');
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
 video.addEventListener('error',()=>{nativeFailure(({1:'stopped',2:'network',3:'decode',4:'format'})[video.error?.code]||'generic')});
 video.querySelector('source')?.addEventListener('error',()=>nativeFailure('source'));
 video.addEventListener('emptied',()=>{if(!needsHls)clearProblem()});
 video.addEventListener('loadeddata',()=>{if(!away&&!video.error&&(!needsHls||hlsState==='ready')){clearProblem();buffering(false)}});
 $('retry-video').addEventListener('click',()=>{clearProblem();mediaRecovery=0;rememberPosition();playRequested=false;automaticPlay=false;if(needsHls){releaseHls();initializeHls()}else video.load();updatePlayControl();say('Video reloaded. Press Play to try again.','Video dobara load ki gayi. Play dabaein.')});
 async function play(){
  if(away)return;playRequested=true;automaticPlay=false;updatePlayControl();
  if(needsHls&&hlsState!=='ready'){initializeHls();say('Preparing the video player…','Video player tayyar ho raha hai…');return;}
  const generation=hlsGeneration;startHlsLoad();playerStatus.hidden=true;try{await video.play()}catch{if(away||generation!==hlsGeneration)return;playRequested=false;updatePlayControl();say('Press Play in the video controls to start watching.','Video controls mein Play daba kar dekhein.')}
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
 async function sendProgress(body){
  saving=true;inFlightProgress=body;lastSave=Date.now();
  const controller=new AbortController();let timedOut=false;
  const timeout=setTimeout(()=>{timedOut=true;controller.abort()},12000);
  try{
   const response=await fetch('/api/progress',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,signal:controller.signal});
   if(!response.ok)throw new Error('save');const result=await response.json();
   if(result.disabled){video.dataset.saveProgress='no';pendingSave=null;status.textContent=ur?'Watch history band hai.':'Watch history is turned off.'}
   else status.textContent=ur?'Watch progress save ho gayi.':'Watch progress saved.';
  }catch{
   lastSave=0;
   status.textContent=timedOut?(ur?'Progress save mein waqt zyada lag gaya. Dekhte waqt dobara try hogi.':'Progress save timed out. It will retry while you watch.'):(ur?'Progress save nahi ho saki. Dobara try hogi.':'Progress could not save. It will retry while you watch.');
  }finally{
   clearTimeout(timeout);saving=false;inFlightProgress='';
   const next=pendingSave;pendingSave=null;if(next&&video.dataset.saveProgress==='yes')sendProgress(next);
  }
 }
 function save(force=false){
  if(video.dataset.saveProgress!=='yes'||!started||!Number.isFinite(video.duration)||video.duration<1||!Number.isFinite(video.currentTime)||video.currentTime<0||away&&!force||needsHls&&hlsState!=='ready')return;
  const body=JSON.stringify({titleId:video.dataset.titleId,episodeId:video.dataset.episodeId,position:video.currentTime,duration:video.duration});
  if(saving){if(force)pendingSave=body===inFlightProgress?null:body;return;}
  if(!force&&Date.now()-lastSave<15000)return;
  return sendProgress(body);
 }
 video.addEventListener('timeupdate',()=>save());video.addEventListener('pause',()=>save(true));video.addEventListener('ended',()=>{playRequested=false;updatePlayControl();save(true);startNext()});
 window.addEventListener('pagehide',()=>{save(true);away=true;cancelMediaProbe();playRequested=false;automaticPlay=false;if(needsHls){rememberPosition();video.pause();releaseHls()}updatePlayControl();cancelNext();clearTimeout(sleepTimer);sleeping=false;$('sleep-timer').value='0';buffering(false)});
 window.addEventListener('pageshow',event=>{if(!event.persisted||!away)return;away=false;offline=window.navigator?.onLine===false;updatePlayControl();if(needsHls){mediaRecovery=0;clearProblem();initializeHls();say('Player restored. Press Play to continue.','Player wapas tayyar hai. Jaari rakhnay ke liye Play dabaein.')}});
 if(video.dataset.shortcuts==='yes')document.addEventListener('keydown',event=>{if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.repeat||event.target.closest?.('input,textarea,select,button,a,summary,[contenteditable]'))return;const key=event.key.toLowerCase();if(!['k',' ','j','l','m','f','c'].includes(key))return;event.preventDefault();if(key==='k'||key===' ')video.paused?play():video.pause();if(key==='j')seek(video.currentTime-10);if(key==='l')seek(video.currentTime+10);if(key==='m')video.muted=!video.muted;if(key==='f')fullscreen();if(key==='c'&&subtitleButton)setCaptions(!tracks().some(t=>t.mode==='showing'))});
 if(needsHls)initializeHls(true);
 if(automaticPlay&&!needsHls)play();
})();
