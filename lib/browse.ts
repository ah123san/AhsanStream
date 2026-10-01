export type BrowseState = { q: string; type: 'all' | 'movie' | 'series'; genre: string; sort: 'featured' | 'az' | 'year'; page?:number };
export type Query = Record<string, string | string[] | undefined>;
export const genres = ['All genres', 'Adventure', 'Animation', 'Fantasy', 'Sci-Fi', 'Comedy', 'Action'];
export function readBrowseState(query: Query): BrowseState {
  const one = (key: string) => typeof query[key] === 'string' ? query[key] as string : '';
  const type = one('type');
  const sort = one('sort');
  return { q: one('q').trim().slice(0, 200), type: type === 'movie' || type === 'series' ? type : 'all', genre: one('genre').trim().slice(0,60) || 'All genres', sort: sort === 'az' || sort === 'year' ? sort : 'featured', page:Math.max(1,Math.min(10000,Math.floor(Number(one('page'))||1))) };
}
export function browseUrl(state: BrowseState, changes: Partial<BrowseState> = {}): string {
  const next = { ...state, ...changes };
  const query = new URLSearchParams();
  if (next.q) query.set('q', next.q);
  if (next.type !== 'all') query.set('type', next.type);
  if (next.genre !== 'All genres') query.set('genre', next.genre);
  if (next.sort !== 'featured') query.set('sort', next.sort);
  if((changes.page||0)>1)query.set('page',String(changes.page));
  return query.size ? `/?${query.toString()}` : '/';
}
