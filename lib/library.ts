import type { Query } from './browse';

export type LibraryState = { q: string; type: 'all' | 'movie' | 'series'; sort: 'saved' | 'az' | 'year'; page: number };
export const libraryPageSize = 24;
export const libraryReturnLimit = 2600;

export function readLibraryState(query: Query): LibraryState {
 const one = (key: string) => typeof query[key] === 'string' ? query[key] as string : '';
 const type = one('type'), sort = one('sort'), page = Number(one('page'));
 return {
  q: one('q').trim().slice(0, 200),
  type: type === 'movie' || type === 'series' ? type : 'all',
  sort: sort === 'az' || sort === 'year' ? sort : 'saved',
  page: Number.isFinite(page) ? Math.max(1, Math.min(10000, Math.floor(page) || 1)) : 1
 };
}

export function libraryUrl(state: LibraryState, changes: Partial<LibraryState> = {}): string {
 const next = { ...state, ...changes }, query = new URLSearchParams();
 if (next.q) query.set('q', next.q);
 if (next.type !== 'all') query.set('type', next.type);
 if (next.sort !== 'saved') query.set('sort', next.sort);
 if (next.page > 1) query.set('page', String(next.page));
 return '/library' + (query.size ? '?' + query : '');
}

// Only this account's native list view is a permitted post-save destination.
// Reject ambiguous/oversized targets before normalization, then encode all text.
export function libraryReturnPath(value: string): string | undefined {
 if (value === '/library') return value;
 if (!value.startsWith('/library?') || value.length > libraryReturnLimit || value.includes('#')) return;
 const query = new URLSearchParams(value.slice('/library?'.length));
 if ([...query.keys()].some(key => !['q', 'type', 'sort', 'page'].includes(key)) || [...query.keys()].some(key => query.getAll(key).length !== 1)) return;
 const q = query.get('q'), type = query.get('type'), sort = query.get('sort'), page = query.get('page');
 if (q !== null && q.length > 200 || type !== null && !['all', 'movie', 'series'].includes(type) || sort !== null && !['saved', 'az', 'year'].includes(sort) || page !== null && (!/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) return;
 return libraryUrl(readLibraryState(Object.fromEntries(query)));
}
