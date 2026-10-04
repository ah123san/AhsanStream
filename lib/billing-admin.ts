import type { Query } from './browse';
export const billingStatuses=['pending','failed','paid','refunded','reversed','cancelled','expired','review'] as const;
export const billingStatusLabel:Record<string,string>={pending:'Awaiting confirmation',failed:'Failed attempt',paid:'Payment confirmed',refunded:'Refunded',reversed:'Reversed',cancelled:'Cancelled',expired:'Expired',review:'Needs operator review'};
export type BillingAdminState={q:string;environment:'live'|'sandbox';status:string;page:number};
export function billingAdminPage(value:unknown){
 if(typeof value!=='string'||!/^\d{1,9}$/.test(value))return 1;
 return Math.max(1,Math.min(10000,Number(value)));
}
export function readBillingAdmin(query:Query):BillingAdminState{
 const status=typeof query.status==='string'&&billingStatuses.includes(query.status as typeof billingStatuses[number])?query.status:'';
 return {q:typeof query.q==='string'?query.q.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,200):'',environment:query.environment==='sandbox'?'sandbox':'live',status,page:billingAdminPage(query.page)};
}
function params(state:BillingAdminState,page:number){
 const query=new URLSearchParams();
 if(state.q)query.set('q',state.q);
 if(state.environment==='sandbox')query.set('environment','sandbox');
 if(state.status)query.set('status',state.status);
 if(page>1)query.set('page',String(page));
 return query;
}
export function billingOrdersUrl(state:BillingAdminState,page=state.page){
 const query=params(state,page);return '/admin/billing/orders'+(query.size?'?'+query.toString():'');
}
export function billingOrderUrl(id:string,state:BillingAdminState={q:'',environment:'live',status:'',page:1},eventPage=1){
 const query=params(state,state.page);if(eventPage>1)query.set('event_page',String(eventPage));
 return '/admin/billing/orders/'+encodeURIComponent(id)+(query.size?'?'+query.toString():'');
}
export function billingOrderReturn(value:unknown,id:string){
 const fallback=billingOrderUrl(id);
 if(typeof value!=='string'||value.length>2000||!value.startsWith('/')||value.startsWith('//'))return fallback;
 try{
  const url=new URL(value,'https://billing.local');
  if(url.origin!=='https://billing.local'||url.pathname!==fallback||url.hash)return fallback;
  for(const key of url.searchParams.keys())if(!['q','environment','status','page','event_page'].includes(key)||url.searchParams.getAll(key).length!==1)return fallback;
  const query=Object.fromEntries(url.searchParams);
  return billingOrderUrl(id,readBillingAdmin(query),billingAdminPage(query.event_page));
 }catch{return fallback;}
}
export function billingReviewNote(raw:string|null){
 if(!raw)return '';
 try{const value:unknown=JSON.parse(raw);if(value&&typeof value==='object'&&!Array.isArray(value)){const note=(value as Record<string,unknown>).note;return typeof note==='string'?note.slice(0,1000):'';}}catch{}
 return '';
}
