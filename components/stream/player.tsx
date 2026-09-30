import { ChevronLeft, Play, Volume2 } from 'lucide-react';
import { Film, findFilm } from '@/lib/catalog';
import { Credits, Footer } from './shared';
import Video from './video';
export default function Player({ film, episodeId }: {film: Film; episodeId?: string}) {
  const episode = film.episodes?.find(e => e.id === episodeId) || film.episodes?.[0];
  const current = episode ? findFilm(episode.filmId)! : film;
  const next = film.episodes?.find(e => e.number === (episode?.number || 0) + 1);
  return <><main className="watch-page"><div className="watch-top"><a href={`/title/${film.id}`} className="back-link"><ChevronLeft size={18} />Back to {film.title}</a><span className="watch-open">OPEN FILM · FREE TO WATCH</span></div><div className="watch-layout"><section className="watch-main"><Video key={current.id} src={current.video!} poster={current.image} title={current.title} projectUrl={current.source} />
  <div className="player-caption"><span><Volume2 size={15} />{current.language}</span><span>{current.playbackLabel}</span></div><div className="watch-description"><div className="eyebrow">{episode ? `SAMPLE SEASON 1 · EPISODE ${episode.number}` : 'NOW WATCHING'}</div><h1>{current.title}</h1><div className="hero-meta"><span>{current.year}</span><span>{current.genres.join(' · ')}</span></div><p>{current.description}</p></div>{next && <div className="next-episode"><a href={`/watch/${film.id}?episode=${next.id}`} className="button secondary"><Play size={16} />Next episode: {next.title}</a></div>}<Credits film={current} /></section>
  {film.episodes && <aside className="watch-episodes"><div className="section-heading"><h2>Season 1</h2><span>{film.episodes.length} episodes</span></div><p className="muted">Open Cinema · Sample collection</p>{film.episodes.map(ep => <a key={ep.id} className={'queue-item ' + (ep.id === episode?.id ? 'current' : '')} href={`/watch/${film.id}?episode=${ep.id}`} aria-current={ep.id === episode?.id ? 'page' : undefined}><img src={findFilm(ep.filmId)!.image} alt="" /><div><span>EPISODE {ep.number}</span><h3>{ep.title}</h3><p>{ep.id === episode?.id ? 'Selected · ' : ''}{ep.duration}</p></div><Play size={16} /></a>)}</aside>}</div></main><Footer /></>;
}
