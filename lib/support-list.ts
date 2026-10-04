import type { Query } from './browse';
import { readStaffList, type StaffListState } from './staff-lists';

export type SupportListState = StaffListState;
export type SupportContext = { title?: string; episode?: string };
export const supportListPageSize = 25;
export const readSupportList = (query: Query): SupportListState => readStaffList(query);

export function supportListUrl(state: SupportListState, page = state.page, context: SupportContext = {}): string {
 const query = new URLSearchParams();
 if (state.q) query.set('q', state.q);
 if (state.status) query.set('status', state.status);
 if (page > 1) query.set('page', String(page));
 if (context.title) query.set('title', context.title);
 if (context.title && context.episode) query.set('episode', context.episode);
 return '/support' + (query.size ? '?' + query : '');
}

// Return context is navigation only. It never determines ticket ownership.
export function supportReturnPath(value: string): string | undefined {
 if (value === '/support') return value;
 if (!value.startsWith('/support?') || value.length > 3200 || value.includes('#')) return;
 const query = new URLSearchParams(value.slice('/support?'.length));
 if ([...query.keys()].some(key => !['q','status','page','title','episode'].includes(key) || query.getAll(key).length !== 1)) return;
 const q=query.get('q'), status=query.get('status'), page=query.get('page'), title=query.get('title'), episode=query.get('episode');
 if (q !== null && q.length > 200 || status !== null && !['','open','in_progress','resolved'].includes(status) || page !== null && (!/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000) || title !== null && title.length > 80 || episode !== null && (episode.length > 80 || !title)) return;
 return supportListUrl(readSupportList(Object.fromEntries(query)), Number(page || 1), { title: title || undefined, episode: episode || undefined });
}
