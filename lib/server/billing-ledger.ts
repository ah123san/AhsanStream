import { membershipEnd,membershipPlans,billingPlanId,type BillingPlanId } from '../billing';
import { annualPlan,billingHash } from './billing-plan';
import { database,row,now } from './storage';
import { HttpError } from './authorization';
import { requireWriteAccess,writePermission } from './write-access';
export type BillingEnvironment='sandbox'|'live';
export type BillingOrder={id:string;user_id:string;request_id:string;provider:string;environment:BillingEnvironment;provider_reference:string|null;amount_minor:number;currency:string;period_months:1|12;status:string;created_at:number;updated_at:number;paid_at:number;period_start:number;period_end:number};
export type ConfirmedBillingEvent={provider:string;environment:BillingEnvironment;eventId:string;orderId:string;reference:string;kind:'paid'|'failed'|'refunded'|'reversed'|'cancelled'|'expired'|'review';amountMinor:number;currency:string;paidAt?:number;evidenceHash?:string};
function identifier(value:string,label:string){if(typeof value!=='string'||!value||value.length>180||!/^[A-Za-z0-9_.:-]+$/.test(value))throw new HttpError(`Invalid ${label}.`);}
function providerValues(provider:string,environment:BillingEnvironment){identifier(provider,'payment provider');if(environment!=='sandbox'&&environment!=='live')throw new HttpError('Invalid payment environment.');}
/** Internal server boundary only. The provider adapter authenticates signed
 * bytes and verifies saved references/amounts before recording events.
 * HTTP creators select a fixed Owner/viewer scope; verified events remain
 * recordable after later suspension and never bypass viewing permissions. */
export async function createBillingOrder(userId:string,requestId:string,provider:string,environment:BillingEnvironment,expectedPlanToken:string,selected:BillingPlanId='yearly',accessPermission?:'owner'|'viewer'):Promise<BillingOrder>{
 if(typeof userId!=='string'||!userId||userId.length>512)throw new HttpError('Invalid account.');identifier(requestId,'payment request');providerValues(provider,environment);
 if(accessPermission!==undefined&&accessPermission!=='owner'&&accessPermission!=='viewer')throw new HttpError('Invalid checkout access scope.');
 if(accessPermission)await requireWriteAccess({userId},accessPermission);
 try{billingPlanId(selected);}catch(error){throw new HttpError((error as Error).message);}
 const duration=selected==='monthly'?1:12;
 const previous=await row<BillingOrder>('SELECT * FROM billing_orders WHERE user_id=? AND request_id=?',userId,requestId);
 if(previous){if(previous.provider!==provider||previous.environment!==environment||previous.period_months!==duration)throw new HttpError('This payment request belongs to another checkout or plan.',409);return previous;}
 const saved=await annualPlan(),{raw,token}=saved,plan=membershipPlans(saved).find(item=>item.id===selected);
 if(raw===null||!plan)throw new HttpError('The owner has not saved this membership price.',409);
 if(token!==expectedPlanToken)throw new HttpError('The membership prices changed. Review them before checkout.',409);
 const id=crypto.randomUUID(),time=now();
 const limited=provider==='safepay'&&environment==='live';
 const quota=limited?" AND (SELECT COUNT(*) FROM billing_orders WHERE user_id=? AND provider='safepay' AND environment='live' AND created_at>=?)<10 AND (SELECT COUNT(*) FROM billing_orders WHERE user_id=? AND provider='safepay' AND environment='live' AND created_at>=?)<30":'';
 const accessGuard=accessPermission?writePermission({userId},accessPermission):null;
 await database().prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,amount_minor,currency,period_months,status,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,'pending',?,? WHERE EXISTS (SELECT 1 FROM settings WHERE key='annual_membership_plan' AND value=?)"+(accessGuard?' AND '+accessGuard.clause:'')+quota+" ON CONFLICT(user_id,request_id) DO NOTHING").bind(id,userId,requestId,provider,environment,plan.amountMinor,plan.currency,plan.periodMonths,time,time,raw,...(accessGuard?.values||[]),...(limited?[userId,time-3600,userId,time-86400]:[])).run();
 if(accessPermission)await requireWriteAccess({userId},accessPermission);
 const order=await row<BillingOrder>('SELECT * FROM billing_orders WHERE user_id=? AND request_id=?',userId,requestId);
 if(!order&&limited){const current=await row<{value:string}>("SELECT value FROM settings WHERE key='annual_membership_plan'");if(current?.value===raw)throw new HttpError('Too many new checkout orders. Retry a saved order or try again later.',429);}
 if(!order||order.provider!==provider||order.environment!==environment||order.period_months!==duration)throw new HttpError('The payment request changed. Review your checkout.',409);
 return order;
}
export async function attachPaymentReference(orderId:string,reference:string){
 identifier(orderId,'order');identifier(reference,'payment reference');
 const order=await row<BillingOrder>('SELECT * FROM billing_orders WHERE id=?',orderId);if(!order)throw new HttpError('Payment order not found.',404);
 if(order.provider_reference===reference)return order;
 if(order.provider_reference!==null||order.status!=='pending')throw new HttpError('This order already has a payment reference.',409);
 const result=await database().prepare("UPDATE billing_orders SET provider_reference=?,updated_at=? WHERE id=? AND provider_reference IS NULL AND status='pending' AND NOT EXISTS (SELECT 1 FROM billing_orders AS assigned WHERE assigned.id<>? AND assigned.provider=? AND assigned.environment=? AND assigned.provider_reference=?)").bind(reference,now(),orderId,orderId,order.provider,order.environment,reference).run();
 if(result.meta.changes!==1){const current=await row<BillingOrder>('SELECT * FROM billing_orders WHERE id=?',orderId);if(current?.provider_reference===reference)return current;throw new HttpError('The payment order changed.',409);}
 return (await row<BillingOrder>('SELECT * FROM billing_orders WHERE id=?',orderId))!;
}
export async function recordConfirmedBillingEvent(event:ConfirmedBillingEvent){
 providerValues(event.provider,event.environment);identifier(event.eventId,'payment event');identifier(event.orderId,'order');identifier(event.reference,'payment reference');
 if(!['paid','failed','refunded','reversed','cancelled','expired','review'].includes(event.kind)||!Number.isSafeInteger(event.amountMinor)||event.amountMinor<1||!['PKR','USD'].includes(event.currency)||(event.evidenceHash!==undefined&&!/^[a-f0-9]{64}$/.test(event.evidenceHash)))throw new HttpError('Invalid confirmed payment values.');
 const time=now(),paidAt=event.paidAt??time;
 if(!Number.isSafeInteger(paidAt)||paidAt<1||paidAt>time+300)throw new HttpError('Invalid confirmed payment date.');
 // Stable semantic values omit delivery counters/receive time. Retried events
 // without paidAt remain identical rather than depending on this server clock.
 const fingerprint=await billingHash(JSON.stringify([event.provider,event.environment,event.eventId,event.orderId,event.reference,event.kind,event.amountMinor,event.currency,event.paidAt??null,event.evidenceHash??null]));
 const existing=()=>row<{fingerprint:string;applied:number}>('SELECT fingerprint,applied FROM billing_events WHERE provider=? AND environment=? AND event_id=?',event.provider,event.environment,event.eventId);
 for(let attempt=0;attempt<8;attempt++){
  const duplicate=await existing();if(duplicate){if(duplicate.fingerprint!==fingerprint)throw new HttpError('The confirmed payment event changed.',409);return {duplicate:true,applied:false,previouslyApplied:!!duplicate.applied};}
  const order=await row<BillingOrder>('SELECT * FROM billing_orders WHERE id=?',event.orderId);
  if(!order||order.provider!==event.provider||order.environment!==event.environment||order.provider_reference!==event.reference||order.amount_minor!==event.amountMinor||order.currency!==event.currency||![1,12].includes(order.period_months))throw new HttpError('The confirmed payment does not match its saved order.',409);
  if(event.kind==='paid'&&paidAt<order.created_at-300)throw new HttpError('The payment date predates its order.',409);
  const final=order.status==='refunded'||order.status==='reversed',grant=event.kind==='paid'&&!final&&order.status!=='paid';
  const tail=grant?await row<{end:number}>('SELECT COALESCE(MAX(period_end),0) AS end FROM billing_orders WHERE user_id=? AND environment=? AND status=\'paid\'',order.user_id,order.environment):{end:0};
  const start=grant?Math.max(paidAt,tail!.end):order.period_start,end=grant?membershipEnd(start,order.period_months):order.period_end;
  const status=event.kind==='refunded'?(order.status==='reversed'?'reversed':'refunded'):event.kind==='reversed'?'reversed':grant?'paid':['failed','cancelled','expired'].includes(event.kind)&&!final&&order.status!=='paid'?event.kind:order.status;
  const changed=status!==order.status||grant,id=crypto.randomUUID(),db=database();
  const tailGuard=grant?' AND COALESCE((SELECT MAX(period_end) FROM billing_orders WHERE user_id=? AND environment=? AND status=\'paid\'),0)=?':'';
  const results=await db.batch([
   db.prepare(`INSERT INTO billing_events (id,provider,environment,event_id,order_id,kind,fingerprint,applied,received_at) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM billing_orders WHERE id=? AND status=? AND updated_at=? AND paid_at=? AND period_start=? AND period_end=? AND provider_reference=? AND amount_minor=? AND currency=? AND period_months=? AND user_id=? AND provider=? AND environment=?${tailGuard}) ON CONFLICT(provider,environment,event_id) DO NOTHING`).bind(id,event.provider,event.environment,event.eventId,event.orderId,event.kind,fingerprint,changed?1:0,time,order.id,order.status,order.updated_at,order.paid_at,order.period_start,order.period_end,order.provider_reference,order.amount_minor,order.currency,order.period_months,order.user_id,order.provider,order.environment,...(grant?[order.user_id,order.environment,tail!.end]:[])),
   db.prepare('UPDATE billing_orders SET status=?,updated_at=?,paid_at=?,period_start=?,period_end=? WHERE id=? AND user_id=? AND provider=? AND environment=? AND EXISTS (SELECT 1 FROM billing_events WHERE id=? AND applied=1)').bind(status,time,grant?paidAt:order.paid_at,start,end,order.id,order.user_id,order.provider,order.environment,id),
   db.prepare("INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,'','billing-event',?,?,? WHERE EXISTS (SELECT 1 FROM billing_events WHERE id=?)").bind(id,'payment-provider:'+event.provider,order.id,JSON.stringify({kind:event.kind,environment:event.environment,applied:changed}),time,id)
  ]);
  if(results[0].meta.changes===1)return {duplicate:false,applied:changed};
 }
 throw new HttpError('The membership changed during confirmation. Retry the verified payment event.',503);
}
