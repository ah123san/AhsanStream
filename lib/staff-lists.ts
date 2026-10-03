import type { Query } from './browse';
export type StaffListState={q:string;status:string;page:number};
export function readStaffList(query:Query):StaffListState {
 const q=typeof query.q==='string'?query.q.trim().slice(0,200):'',rawPage=typeof query.page==='string'?Number(query.page):1;
 const status=typeof query.status==='string'&&['open','in_progress','resolved'].includes(query.status)?query.status:'';
 return {q,status,page:Number.isFinite(rawPage)?Math.max(1,Math.min(10000,Math.floor(rawPage)||1)):1};
}
export function staffListUrl(base:'/admin/activity'|'/admin/support',state:StaffListState,page=state.page) {
 const query=new URLSearchParams();
 if(state.q)query.set('q',state.q);
 if(base==='/admin/support'&&state.status)query.set('status',state.status);
 if(page>1)query.set('page',String(page));
 return base+(query.size?'?'+query.toString():'');
}
export function auditDetails(raw:string):Record<string,unknown> {
 try{const value:unknown=JSON.parse(raw);return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};}catch{return {};}
}
