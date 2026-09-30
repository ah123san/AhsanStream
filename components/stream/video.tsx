'use client';
import { useRef, useState } from 'react';
import { Info, RotateCw } from 'lucide-react';
export default function Video({src, poster, title, projectUrl}: {src: string; poster: string; title: string; projectUrl: string}) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);
  function retry() { setError(false); video.current?.load(); }
  // The native play control stays available even if client JavaScript is delayed.
  return <><div className="video-shell"><video ref={video} controls playsInline preload="metadata" poster={poster} aria-label={`${title} video player`} onError={() => setError(true)} onLoadedData={() => setError(false)}>
    <source src={src} type="video/mp4" />Your browser does not support this video. <a href={src}>Open video directly</a>
  </video></div><div className="player-help"><p>Press the play button inside the player. Use its controls for volume and fullscreen.</p><a href={src} target="_blank" rel="noreferrer">Open video directly</a></div>
  {error && <div className="playback-error" role="alert"><Info size={22} /><div><h2>Video couldn’t load</h2><p>The video host may be unavailable. Try again or open the video directly.</p></div><button className="button secondary" onClick={retry}><RotateCw size={16} />Try again</button><a href={projectUrl} target="_blank" rel="noreferrer">Original film project</a></div>}</>;
}
