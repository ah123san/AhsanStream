(() => {
 const video=document.getElementById('stream-video');if(!video)return;
 const error=document.getElementById('video-error'),status=document.getElementById('progress-status'),resume=document.getElementById('resume-actions');
 let lastSave=0,saving=false,started=false;
 const resumeAt=Number(video.dataset.resumeAt)||0;
 video.addEventListener('error',()=>{error.hidden=false});
 const source=video.querySelector('source');if(source)source.addEventListener('error',()=>{error.hidden=false});
 video.addEventListener('loadeddata',()=>{error.hidden=true});
 document.getElementById('retry-video').addEventListener('click',()=>{error.hidden=true;video.load()});
 document.getElementById('resume-video').addEventListener('click',()=>{if(video.readyState>=1){video.currentTime=Math.min(resumeAt,Math.max(0,video.duration-1));resume.hidden=true;video.play().catch(()=>{})}else{status.textContent='Wait for the video to load, then press Resume.'}});
 document.getElementById('restart-video').addEventListener('click',()=>{video.currentTime=0;resume.hidden=true;video.play().catch(()=>{})});
 video.addEventListener('play',()=>{started=true;resume.hidden=true});
 async function save(force=false){
  if(video.dataset.saveProgress!=='yes'||!started||!Number.isFinite(video.duration)||video.duration<1||saving)return;
  if(!force&&Date.now()-lastSave<15000)return;
  lastSave=Date.now();saving=true;
  try{const response=await fetch('/api/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({titleId:video.dataset.titleId,episodeId:video.dataset.episodeId,position:video.currentTime,duration:video.duration}),keepalive:force});if(!response.ok)throw new Error('save');status.textContent='Watch progress saved.'}catch{status.textContent='Progress could not save. It will retry while you watch.'}finally{saving=false}
 }
 video.addEventListener('timeupdate',()=>save());video.addEventListener('pause',()=>save(true));video.addEventListener('ended',()=>save(true));window.addEventListener('pagehide',()=>save(true));
})();
