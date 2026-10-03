import type { Query } from './browse';

export type HistoryFilter='all'|'ongoing'|'finished';
export type HistoryState={filter:HistoryFilter;page:number};
export const historyPageSize=24;
export function readHistoryState(query:Query):HistoryState{
 const filter=typeof query.filter==='string'?query.filter:'';
 const page=typeof query.page==='string'?Number(query.page):1;
 return {filter:filter==='ongoing'||filter==='finished'?filter:'all',page:Number.isFinite(page)?Math.max(1,Math.min(10000,Math.floor(page)||1)):1};
}
export function historyUrl(state:HistoryState,changes:Partial<HistoryState>={}):string{
 const next={...state,...changes},query=new URLSearchParams();
 if(next.filter!=='all')query.set('filter',next.filter);
 if(next.page>1)query.set('page',String(next.page));
 return '/profile/history'+(query.size?'?'+query:'');
}
// Removal forms may return only to this account's bounded history view.
export function historyReturnPath(value:string):string{
 if(value==='/profile/history')return value;
 if(!value.startsWith('/profile/history?')||value.length>160)return '/profile/history';
 const query=new URLSearchParams(value.slice('/profile/history?'.length));
 if([...query.keys()].some(key=>!['filter','page'].includes(key))||query.getAll('filter').length>1||query.getAll('page').length>1)return '/profile/history';
 const filter=query.get('filter'),page=query.get('page');
 if(filter!==null&&!['all','ongoing','finished'].includes(filter)||page!==null&&(!/^[1-9]\d{0,4}$/.test(page)||Number(page)>10000))return '/profile/history';
 return historyUrl(readHistoryState(Object.fromEntries(query)));
}
