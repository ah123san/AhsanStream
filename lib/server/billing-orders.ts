import type { ChatGPTUser } from '@/app/chatgpt-auth';
import type { BillingAdminState } from '@/lib/billing-admin';
import { database,row,now } from './storage';
import { HttpError } from './authorization';
import type { BillingOrder } from './billing-ledger';
import { requireWriteAccess,writePermission } from './write-access';
export type OwnerOrder=BillingOrder&{email:string|null;account_name:string|null;unreviewed:number};
export type OwnerBillingEvent={id:string;event_id:string;kind:string;fingerprint:string;applied:number;received_at:number;review_id:string|null;review_email:string|null;review_details:string|null;review_created_at:number|null};
const pendingReview="EXISTS (SELECT 1 FROM billing_events e WHERE e.order_id=o.id AND e.kind='review' AND NOT EXISTS (SELECT 1 FROM audit_events a WHERE a.id='billing-review:'||e.id AND a.action='billing-review-note' AND a.target_id=e.id))";
const reviewCount="(SELECT COUNT(*) FROM billing_events e WHERE e.order_id=o.id AND e.kind='review' AND NOT EXISTS (SELECT 1 FROM audit_events a WHERE a.id='billing-review:'||e.id AND a.action='billing-review-note' AND a.target_id=e.id))";
export async function ownerBillingOrders(state:BillingAdminState){
 const clauses=['o.environment=?'],values:(string|number)[]=[state.environment],size=25;
 if(state.status==='review')clauses.push(pendingReview);else if(state.status){clauses.push('o.status=?');values.push(state.status);}
 if(state.q){clauses.push("instr(lower(o.id||char(10)||o.user_id||char(10)||COALESCE(m.email,'')||char(10)||COALESCE(o.provider_reference,'')),lower(?))>0");values.push(state.q);}
 const matched="SELECT o.id,o.user_id,o.request_id,o.provider,o.environment,o.provider_reference,o.amount_minor,o.currency,o.period_months,o.status,o.created_at,o.updated_at,o.paid_at,o.period_start,o.period_end,m.email,m.name AS account_name,"+reviewCount+" AS unreviewed FROM billing_orders o LEFT JOIN members m ON m.user_id=o.user_id WHERE "+clauses.join(' AND ');
 const prefix='WITH matched AS ('+matched+'),totals AS (SELECT COUNT(*) AS total FROM matched),paging AS (SELECT total,MAX(1,MIN(?,CAST((total+24)/25 AS INTEGER))) AS page FROM totals) ';
 const result=await database().batch([
  database().prepare(prefix+'SELECT total,page FROM paging').bind(...values,state.page),
  database().prepare(prefix+'SELECT * FROM matched ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET (SELECT (page-1)*25 FROM paging)').bind(...values,state.page)
 ]);
 const meta=result[0].results[0] as {total:number;page:number};
 return {items:result[1].results as OwnerOrder[],...meta,pages:Math.max(1,Math.ceil(meta.total/size))};
}
export async function ownerBillingOrder(id:string){
 if(!id||id.length>180)return null;
 return row<OwnerOrder>('SELECT o.*,m.email,m.name AS account_name,'+reviewCount+' AS unreviewed FROM billing_orders o LEFT JOIN members m ON m.user_id=o.user_id WHERE o.id=?',id);
}
export async function ownerBillingEvents(orderId:string,requested=1){
 const prefix="WITH matched AS (SELECT e.id,e.event_id,e.kind,e.fingerprint,e.applied,e.received_at,a.id AS review_id,a.actor_email AS review_email,a.details AS review_details,a.created_at AS review_created_at FROM billing_events e LEFT JOIN audit_events a ON a.id='billing-review:'||e.id AND a.action='billing-review-note' AND a.target_id=e.id WHERE e.order_id=?),totals AS (SELECT COUNT(*) AS total FROM matched),paging AS (SELECT total,MAX(1,MIN(?,CAST((total+24)/25 AS INTEGER))) AS page FROM totals) ";
 const result=await database().batch([
  database().prepare(prefix+'SELECT total,page FROM paging').bind(orderId,requested),
  database().prepare(prefix+'SELECT * FROM matched ORDER BY received_at DESC,id DESC LIMIT 25 OFFSET (SELECT (page-1)*25 FROM paging)').bind(orderId,requested)
 ]);
 const meta=result[0].results[0] as {total:number;page:number};
 return {...meta,pages:Math.max(1,Math.ceil(meta.total/25)),items:result[1].results as OwnerBillingEvent[]};
}
export async function recordBillingReview(owner:ChatGPTUser,orderId:string,eventId:string,expected:string,note:string){
 await requireWriteAccess(owner,'owner');const access=writePermission(owner,'owner');
 if(!orderId||orderId.length>180||!eventId||eventId.length>180||!/^[a-f0-9]{64}$/.test(expected)||!note.trim()||note.trim().length>1000||note.includes('\0'))throw new HttpError('Review this event and enter a note of up to 1,000 characters.');
 const event=await row<{fingerprint:string;kind:string}>('SELECT fingerprint,kind FROM billing_events WHERE id=? AND order_id=?',eventId,orderId);
 if(!event)throw new HttpError('Payment event not found.',404);
 if(event.kind!=='review')throw new HttpError('Only a review event needs an operator note.');
 if(event.fingerprint!==expected)throw new HttpError('The event changed. Reload and review it again.',409);
 const id='billing-review:'+eventId,details=JSON.stringify({orderId,note:note.trim(),changesPayment:false});
 const previous=()=>row<{action:string;target_id:string;details:string}>('SELECT action,target_id,details FROM audit_events WHERE id=?',id);
 const existing=await previous();
 if(existing){if(existing.action==='billing-review-note'&&existing.target_id===eventId&&existing.details===details)return {changed:false};throw new HttpError('An operator review is already recorded. Reload to read it.',409);}
 const result=await database().prepare("INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,'billing-review-note',?,?,? WHERE EXISTS (SELECT 1 FROM billing_events WHERE id=? AND order_id=? AND kind='review' AND fingerprint=?) AND "+access.clause+" ON CONFLICT(id) DO NOTHING").bind(id,owner.userId,owner.email,eventId,details,now(),eventId,orderId,expected,...access.values).run();
 if(result.meta.changes===1)return {changed:true};
 await requireWriteAccess(owner,'owner');
 const current=await previous();
 if(current?.action==='billing-review-note'&&current.target_id===eventId&&current.details===details)return {changed:false};
 throw new HttpError('The operator review changed. Reload before continuing.',409);
}
