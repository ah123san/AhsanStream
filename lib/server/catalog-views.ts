import { cache } from 'react';
import { films as samples, type Episode, type Film } from '@/lib/catalog';
import { database } from './storage';
import { media, toFilm, type TitleRow } from './catalog';
import type { ProgressRow } from './viewer';

type SampleSetting = { value: string };
type RecommendationRow = TitleRow & { episode_count: number };
type HistoryRow = { id: string; title: string; poster_asset: string | null; poster_url: string | null };
type HistoryEpisode = Pick<Episode, 'id' | 'season' | 'number' | 'title'>;
type HistoryTitle = Pick<Film, 'id' | 'title' | 'image'> & { episodes?: HistoryEpisode[] };
const showSamples = (results: { results: unknown[] }) => (results.results as SampleSetting[])[0]?.value !== '0';

// Cards need episode counts, not every episode's full playback data.
export const titleRecommendations = cache(async (excludeId: string): Promise<Film[]> => {
 const db = database(), results = await db.batch([
  db.prepare("SELECT t.*, (SELECT COUNT(*) FROM episodes e WHERE e.title_id=t.id) AS episode_count FROM titles t WHERE t.status='published' AND t.id<>? ORDER BY t.updated_at DESC LIMIT 3").bind(excludeId),
  db.prepare("SELECT value FROM settings WHERE key='show_samples'")
 ]);
 const films: Film[] = (results[0].results as RecommendationRow[]).map(record => {
  const film = toFilm(record, []);
  return { ...film, duration: record.type === 'series' ? `${record.episode_count} episodes` : record.duration, episodes: undefined };
 });
 if (showSamples(results[1])) films.push(...samples.filter(film => film.id !== excludeId).slice(0, 3 - films.length));
 return films;
});

// The caller supplies the viewer's 30 most recent saved positions. Only those
// titles and requested episodes are read; drafts are never included.
export async function historyTitles(history: ProgressRow[]): Promise<Map<string, HistoryTitle>> {
 const ids = new Set(history.map(item => item.title_id));
 if (!ids.size) return new Map();
 const db = database(), titleIds = JSON.stringify([...ids]), episodeIds = JSON.stringify([...new Set(history.map(item => item.episode_id).filter(Boolean))]);
 const results = await db.batch([
  db.prepare("SELECT id,title,poster_asset,poster_url FROM titles WHERE status='published' AND id IN (SELECT value FROM json_each(?))").bind(titleIds),
  db.prepare("SELECT e.id,e.title_id,e.season,e.number,e.title FROM episodes e JOIN titles t ON t.id=e.title_id WHERE t.status='published' AND e.title_id IN (SELECT value FROM json_each(?)) AND e.id IN (SELECT value FROM json_each(?)) ORDER BY e.season,e.number").bind(titleIds, episodeIds),
  db.prepare("SELECT value FROM settings WHERE key='show_samples'")
 ]);
 const episodes = new Map<string, HistoryEpisode[]>();
 for (const episode of results[1].results as (HistoryEpisode & { title_id: string })[]) {
  const group = episodes.get(episode.title_id) || [];
  group.push(episode); episodes.set(episode.title_id, group);
 }
 const titles = new Map<string, HistoryTitle>();
 for (const record of results[0].results as HistoryRow[]) titles.set(record.id, {
  id: record.id, title: record.title, image: media(record.poster_asset, record.poster_url) || '/images/empty-poster.svg', episodes: episodes.get(record.id)
 });
 if (showSamples(results[2])) for (const film of samples) if (ids.has(film.id) && !titles.has(film.id)) titles.set(film.id, film);
 return titles;
}

// Settings needs available genre names, not titles or episode payloads.
export const catalogGenres = cache(async (): Promise<string[]> => {
 const db = database(), results = await db.batch([
  db.prepare("SELECT DISTINCT g.value AS genre FROM titles t,json_each(t.genres) g WHERE t.status='published' AND g.type='text'"),
  db.prepare("SELECT value FROM settings WHERE key='show_samples'")
 ]);
 const genres = (results[0].results as { genre: string }[]).map(record => record.genre);
 if (showSamples(results[1])) genres.push(...samples.flatMap(film => film.genres));
 return [...new Set(genres)];
});
