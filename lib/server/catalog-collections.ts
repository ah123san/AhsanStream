import { films as samples, type Film } from '@/lib/catalog';
import type { BrowseState } from '@/lib/browse';
import { libraryPageSize, type LibraryState } from '@/lib/library';
import { database } from './storage';
import { toCardFilm, type CardRow } from './catalog';

const PAGE_SIZE = 24;
type Selection = { id: string; is_sample: number };
type IndexRow = Selection & { title: string; type: string; year: number; genres: string; description?: string };
type Counts = { total: number; collection_total: number };
export type CollectionPage = { films: Film[]; total: number; collectionTotal: number; page: number; pages: number; genres: string[]; featured?: Film; personal: Film[]; samplesVisible: boolean };

// Only four bundled samples are passed as JSON. They remain outside the owned
// database catalog, with their original order and optional visibility.
const sampleIndex = JSON.stringify(samples.map((film, position) => ({ id: film.id, title: film.title, type: film.type, year: film.year, genres: film.genres, description: film.description, position })));
const collectionSQL = `WITH collection AS (
 SELECT id,0 AS is_sample,title,type,year,genres,description,updated_at,-rowid AS position FROM titles WHERE status='published'
 UNION ALL
 SELECT json_extract(value,'$.id'),1,json_extract(value,'$.title'),json_extract(value,'$.type'),json_extract(value,'$.year'),json_extract(value,'$.genres'),json_extract(value,'$.description'),0,json_extract(value,'$.position')
 FROM json_each(?) WHERE COALESCE((SELECT value FROM settings WHERE key='show_samples'),'1')<>'0'
)`;
const featuredOrder = 'is_sample,updated_at DESC,position';
function pageNumbers(total: number, requested: number) {
 const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
 return { page: Math.min(requested, pages), pages };
}
function filters(state: BrowseState) {
 const parts: string[] = [], values: string[] = [];
 if (state.type !== 'all') { parts.push('c.type=?'); values.push(state.type); }
 if (state.genre !== 'All genres') { parts.push('EXISTS (SELECT 1 FROM json_each(c.genres) g WHERE g.value=?)'); values.push(state.genre); }
 return { where: parts.join(' AND ') || '1', values };
}
async function cards(selections: Selection[]) {
 const ids = [...new Set(selections.filter(item => !item.is_sample).map(item => item.id))];
 const records = ids.length ? await database().prepare("SELECT t.*, (SELECT COUNT(*) FROM episodes e WHERE e.title_id=t.id) AS episode_count FROM titles t WHERE t.status='published' AND t.id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(ids)).all<CardRow>() : { results: [] as CardRow[] };
 const uploaded = new Map(records.results.map(record => [record.id, toCardFilm(record)]));
 const bundled = new Map(samples.map(film => [film.id, film]));
 return selections.map(item => (item.is_sample ? bundled : uploaded).get(item.id)).filter((film): film is Film => !!film);
}

export async function collectionPage(state: BrowseState, favoriteGenres: string[] = []): Promise<CollectionPage> {
 const db = database(), requested = state.page || 1, browsing = !state.q && state.type === 'all' && state.genre === 'All genres';
 const statement = (sql: string, ...values: (string | number)[]) => db.prepare(collectionSQL + sql).bind(sampleIndex, ...values);
 const { where, values } = filters(state);
 let selected: Selection[], total: number, collectionTotal: number, page: number, pages: number, genres: string[], samplesVisible: boolean;
 const extra = browsing ? [
  statement(' SELECT id,is_sample FROM collection ORDER BY ' + featuredOrder + ' LIMIT 1'),
  favoriteGenres.length ? statement(' SELECT id,is_sample FROM collection c WHERE EXISTS (SELECT 1 FROM json_each(c.genres) g WHERE g.value IN (SELECT value FROM json_each(?))) ORDER BY ' + featuredOrder + ' LIMIT 4', JSON.stringify(favoriteGenres)) : db.prepare('SELECT id,0 AS is_sample FROM titles WHERE 0'),
 ] : [];
 let featured: Selection[], personal: Selection[];
 if (state.q || state.sort === 'az') {
  // Preserve JavaScript Unicode case folding and localeCompare exactly. Search
  // and A–Z read a compact index, never all posters/playback/episode payloads.
  const results = await db.batch([
   statement(` SELECT id,is_sample,title,type,year,genres${state.q ? ',description' : ''} FROM collection ORDER BY ${featuredOrder}`), ...extra
  ]);
  const index = results[0].results as IndexRow[], q = state.q.toLowerCase();
  const matches = index.filter(item => (state.type === 'all' || item.type === state.type) && (state.genre === 'All genres' || (JSON.parse(item.genres) as string[]).includes(state.genre)) && (!q || `${item.title} ${(JSON.parse(item.genres) as string[]).join(' ')} ${item.description}`.toLowerCase().includes(q)));
  if (state.sort === 'az') matches.sort((a, b) => a.title.localeCompare(b.title));
  if (state.sort === 'year') matches.sort((a, b) => b.year - a.year);
  total = matches.length; collectionTotal = index.length; ({ page, pages } = pageNumbers(total, requested));
  selected = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  genres = [...new Set(index.flatMap(item => JSON.parse(item.genres) as string[]))].sort();
  samplesVisible = index.some(item => !!item.is_sample);
  featured = (results[1]?.results || []) as Selection[]; personal = (results[2]?.results || []) as Selection[];
 } else {
  const matched = `,matched AS (SELECT * FROM collection c WHERE ${where})`, order = state.sort === 'year' ? 'year DESC,' + featuredOrder : featuredOrder;
  const results = await db.batch([
   statement(matched + ' SELECT COUNT(*) AS total,(SELECT COUNT(*) FROM collection) AS collection_total FROM matched', ...values),
   statement(matched + ` SELECT id,is_sample FROM matched ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET (SELECT (MIN(?,MAX(1,(COUNT(*)+${PAGE_SIZE - 1})/${PAGE_SIZE}))-1)*${PAGE_SIZE} FROM matched)`, ...values, requested),
   statement(" SELECT DISTINCT g.value AS genre FROM collection c,json_each(c.genres) g WHERE g.type='text'"),
   statement(' SELECT COUNT(*) AS n FROM collection WHERE is_sample=1'), ...extra
  ]);
  const counts = results[0].results[0] as Counts;
  total = Number(counts.total); collectionTotal = Number(counts.collection_total); ({ page, pages } = pageNumbers(total, requested));
  selected = results[1].results as Selection[]; genres = (results[2].results as { genre: string }[]).map(item => item.genre).sort();
  samplesVisible = Number((results[3].results[0] as { n: number }).n) > 0;
  featured = (results[4]?.results || []) as Selection[]; personal = (results[5]?.results || []) as Selection[];
 }
 const visibleSelections = [...selected, ...(browsing ? featured : []), ...(browsing ? personal : [])];
 const loaded = await cards(visibleSelections), lookup = new Map(loaded.map(film => [`${film.sample ? 1 : 0}:${film.id}`, film]));
 const resolve = (items: Selection[]) => items.map(item => lookup.get(`${item.is_sample}:${item.id}`)).filter((film): film is Film => !!film);
 return { films: resolve(selected), total, collectionTotal, page, pages, genres, featured: browsing ? resolve(featured)[0] : undefined, personal: browsing ? resolve(personal) : [], samplesVisible };
}

export async function savedCollectionPage(userId: string, state: LibraryState) {
 const db = database(), library = `,saved AS (SELECT c.id,c.is_sample,c.title,c.type,c.year,l.created_at FROM collection c JOIN library_items l ON l.title_id=c.id WHERE l.user_id=? AND (c.is_sample=0 OR NOT EXISTS (SELECT 1 FROM titles t WHERE t.id=c.id AND t.status='published')))`, conditions: string[] = [], values: string[] = [];
 if (state.q) { conditions.push('instr(lower(title),lower(?))>0'); values.push(state.q); }
 if (state.type !== 'all') { conditions.push('type=?'); values.push(state.type); }
 const matched = `,matched AS (SELECT * FROM saved WHERE ${conditions.join(' AND ') || '1'})`, prefix = collectionSQL + library + matched;
 const order = state.sort === 'az' ? 'title COLLATE NOCASE,id' : state.sort === 'year' ? 'year DESC,created_at DESC,id' : 'created_at DESC,id';
 const results = await db.batch([
  db.prepare(prefix + ' SELECT COUNT(*) AS n,(SELECT COUNT(*) FROM saved) AS saved_total FROM matched').bind(sampleIndex, userId, ...values),
  db.prepare(prefix + ` SELECT id,is_sample FROM matched ORDER BY ${order} LIMIT ${libraryPageSize} OFFSET (SELECT (MIN(?,MAX(1,(COUNT(*)+${libraryPageSize - 1})/${libraryPageSize}))-1)*${libraryPageSize} FROM matched)`).bind(sampleIndex, userId, ...values, state.page)
 ]);
 const counts = results[0].results[0] as { n: number; saved_total: number }, total = Number(counts.n), pages = Math.max(1, Math.ceil(total / libraryPageSize)), page = Math.min(state.page, pages);
 return { films: await cards(results[1].results as Selection[]), total, savedTotal: Number(counts.saved_total), page, pages };
}
