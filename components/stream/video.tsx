import { chatGPTSignInPath } from '@/app/chatgpt-auth';
import { timeLabel } from '@/lib/server/viewer';
export default function Video({src,poster,title,projectUrl,subtitle,subtitleLanguage='en',titleId,episodeId,signedIn,resumeAt}: {src:string;poster:string;title:string;projectUrl:string;subtitle?:string;subtitleLanguage?:string;titleId:string;episodeId:string;signedIn:boolean;resumeAt:number}) {
 const returnTo=`/watch/${titleId}${episodeId?`?episode=${episodeId}`:''}`;
 return <><div className="video-shell"><video id="stream-video" controls playsInline preload="metadata" poster={poster} aria-label={`${title} video player`} data-title-id={titleId} data-episode-id={episodeId} data-save-progress={signedIn?'yes':'no'} data-resume-at={resumeAt}>
 <source src={src} type="video/mp4"/>{subtitle&&<track kind="subtitles" src={subtitle} srcLang={subtitleLanguage} label={subtitleLanguage.toUpperCase()}/>}Your browser does not support this video. <a href={src}>Open video directly</a></video></div>
 <div className="player-help"><p>{resumeAt>0?`Resume available from ${timeLabel(resumeAt)}. `:''}Use the player controls for playback, volume and fullscreen.</p><a href={src} target="_blank" rel="noreferrer">Open video directly</a></div>
 <div className="resume-actions" id="resume-actions" hidden={resumeAt<=0}><button type="button" className="button secondary" id="resume-video">Resume from {timeLabel(resumeAt)}</button><button type="button" className="button glass" id="restart-video">Start from beginning</button></div>
 <p id="progress-status" className="progress-status" aria-live="polite">{signedIn?'Your watch progress saves while you watch.':<a href={chatGPTSignInPath(returnTo)}>Sign in to save your watch progress</a>}</p>
 <div id="video-error" className="playback-error" role="alert" hidden><div><h2>Video couldn’t load</h2><p>Try again or open the video directly.</p></div><button type="button" className="button secondary" id="retry-video">Try again</button>{projectUrl&&<a href={projectUrl} target="_blank" rel="noreferrer">Original film project</a>}</div><script src="/player.js" defer/>
 </>;
}
