(() => {
 const video=document.getElementById('stream-video');if(!video||video.dataset.bound==='yes')return;video.dataset.bound='yes';
 const $=id=>document.getElementById(id),error=$('video-error'),status=$('progress-status'),resume=$('resume-actions'),playerStatus=$('player-status'),ur=video.dataset.language==='ur-Latn';
 const say=(en,urdu)=>{playerStatus.textContent=ur?urdu:en;playerStatus.hidden=false};
 let lastSave=0,saving=false,started=false,pendingResume=null,nextTimer=null,sleepTimer=null,sleeping=false;
 const resumeAt=Number(video.dataset.resumeAt)||0,speed=Number(video.dataset.speed)||1;
 try{video.volume=Math.min(1,Math.max(0,Number(video.dataset.volume)/100));video.muted=video.dataset.startMuted==='yes';video.playbackRate=speed}catch{}
 $('player-tools').hidden=false;
 const speedControl=$('player-speed');speedControl.addEventListener('change',()=>{try{video.playbackRate=Number(speedControl.value)}catch{say('This playback speed is not available.','Ye playback speed available nahi hai.')}});
 video.addEventListener('ratechange',()=>{speedControl.value=String(video.playbackRate)});
 const tracks=()=>Array.from(video.textTracks).filter(t=>t.kind==='subtitles'||t.kind==='captions');
 function setCaptions(show){tracks().forEach((track,i)=>{track.mode=show&&i===0?'showing':'disabled'});$('toggle-subtitles')?.setAttribute('aria-pressed',String(show&&tracks().length>0))}
 const subtitleButton=$('toggle-subtitles');if(subtitleButton){setCaptions(video.dataset.subtitles==='yes');subtitleButton.addEventListener('click',()=>setCaptions(!tracks().some(t=>t.mode==='showing')));video.textTracks.addEventListener('change',()=>subtitleButton.setAttribute('aria-pressed',String(tracks().some(t=>t.mode==='showing'))));}
 video.addEventListener('error',()=>{error.hidden=false});video.querySelector('source')?.addEventListener('error',()=>{error.hidden=false});video.addEventListener('loadeddata',()=>{error.hidden=true});
 $('retry-video').addEventListener('click',()=>{error.hidden=true;video.load();say('Video reloaded. Press Play to try again.','Video dobara load ki gayi. Play dabaein.')});
 async function play(){try{await video.play()}catch{say('Press Play in the video controls to start watching.','Video controls mein Play daba kar dekhein.')}}
 function seek(seconds){if(!Number.isFinite(video.duration))return;video.currentTime=Math.max(0,Math.min(seconds,Math.max(0,video.duration-.1)))}
 function startAt(seconds){pendingResume=seconds;if(video.readyState>=1){seek(seconds);pendingResume=null;}else video.load();resume.hidden=true;play()}
 video.addEventListener('loadedmetadata',()=>{if(pendingResume!==null){seek(pendingResume);pendingResume=null;}if(subtitleButton)setCaptions(video.dataset.subtitles==='yes')});
 $('resume-video').addEventListener('click',()=>startAt(resumeAt));$('restart-video').addEventListener('click',()=>startAt(0));
 $('seek-back').addEventListener('click',()=>seek(video.currentTime-10));$('seek-forward').addEventListener('click',()=>seek(video.currentTime+10));
 const full=$('player-fullscreen');if(!video.requestFullscreen&&!video.webkitEnterFullscreen)full.hidden=true;
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(video.requestFullscreen)await video.requestFullscreen();else video.webkitEnterFullscreen?.()}catch{say('Use the video’s fullscreen control on this device.','Is device par video ka fullscreen control use karein.')}}full.addEventListener('click',fullscreen);
 const pip=$('player-pip');if(document.pictureInPictureEnabled&&video.requestPictureInPicture){pip.hidden=false;pip.addEventListener('click',async()=>{try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await video.requestPictureInPicture()}catch{say('Start the video before opening picture in picture.','Floating video kholne se pehle video Play karein.')}})}
 $('sleep-timer').addEventListener('change',()=>{clearTimeout(sleepTimer);sleeping=false;const minutes=Number($('sleep-timer').value);if(minutes>0){sleepTimer=setTimeout(()=>{sleeping=true;cancelNext();video.pause();$('sleep-timer').value='0';say('Sleep timer finished. Playback paused.','Sleep timer mukammal. Video pause kar di gayi.')},minutes*60000);say(`Playback will pause in ${minutes} minutes.`,`${minutes} minutes baad video pause ho jayegi.`)}else say('Sleep timer is off.','Sleep timer band hai.')});
 function cancelNext(){if(nextTimer!==null)clearInterval(nextTimer);nextTimer=null;if($('next-countdown'))$('next-countdown').hidden=true}
 $('cancel-next')?.addEventListener('click',cancelNext);
 function startNext(){const next=video.dataset.nextUrl;if(video.dataset.autoNext!=='yes'||!next||sleeping||!$('next-countdown'))return;cancelNext();let remaining=8;$('next-seconds').textContent='8';$('next-countdown').hidden=false;nextTimer=setInterval(()=>{remaining--;$('next-seconds').textContent=String(remaining);if(remaining<=0){cancelNext();const url=new URL(next,location.origin);if(url.origin===location.origin&&url.pathname.startsWith('/watch/')){url.searchParams.set('continue','1');location.assign(url.pathname+url.search)}}},1000)}
 video.addEventListener('play',()=>{started=true;resume.hidden=true;cancelNext()});
 async function save(force=false){
  if(video.dataset.saveProgress!=='yes'||!started||!Number.isFinite(video.duration)||video.duration<1||saving)return;
  if(!force&&Date.now()-lastSave<15000)return;lastSave=Date.now();saving=true;
  try{const response=await fetch('/api/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({titleId:video.dataset.titleId,episodeId:video.dataset.episodeId,position:video.currentTime,duration:video.duration}),keepalive:force});if(!response.ok)throw new Error('save');const result=await response.json();if(result.disabled){video.dataset.saveProgress='no';status.textContent=ur?'Watch history band hai.':'Watch history is turned off.'}else status.textContent=ur?'Watch progress save ho gayi.':'Watch progress saved.'}catch{status.textContent=ur?'Progress save nahi ho saki. Dobara try hogi.':'Progress could not save. It will retry while you watch.'}finally{saving=false}
 }
 video.addEventListener('timeupdate',()=>save());video.addEventListener('pause',()=>save(true));video.addEventListener('ended',()=>{save(true);startNext()});window.addEventListener('pagehide',()=>{save(true);cancelNext();clearTimeout(sleepTimer)});
 if(video.dataset.shortcuts==='yes')document.addEventListener('keydown',event=>{if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.repeat||event.target.closest?.('input,textarea,select,button,a,summary,[contenteditable]'))return;const key=event.key.toLowerCase();if(!['k',' ','j','l','m','f','c'].includes(key))return;event.preventDefault();if(key==='k'||key===' ')video.paused?play():video.pause();if(key==='j')seek(video.currentTime-10);if(key==='l')seek(video.currentTime+10);if(key==='m')video.muted=!video.muted;if(key==='f')fullscreen();if(key==='c'&&subtitleButton)setCaptions(!tracks().some(t=>t.mode==='showing'))});
 if(video.dataset.autoplay==='yes'&&resumeAt<=0)play();
})();
