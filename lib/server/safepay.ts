import { safepayConfig,type SafepayConfig } from './billing-config';
import { boundedBytes } from './request-body';
import { HttpError } from './authorization';
import type { BillingOrder,ConfirmedBillingEvent } from './billing-ledger';
import { attachPaymentReference,recordConfirmedBillingEvent } from './billing-ledger';
import { row,now } from './storage';
import { activeMembershipOffer } from './billing-offer';
type Json=Record<string,unknown>;
export const PAYMENT_BODY_LIMIT=64*1024;
function object(value:unknown):Json{if(!value||typeof value!=='object'||Array.isArray(value))throw new HttpError('The payment response needs a review.',503);return value as Json;}
function token(value:unknown,prefix:string){if(typeof value!=='string'||!new RegExp('^'+prefix+'[A-Za-z0-9_-]{16,160}$').test(value))throw new HttpError('Invalid payment identifier.');return value;}
function verifyOrderMetadata(value:unknown,order:BillingOrder){
 if(value===undefined)return;
 const metadata=object(value);
 if((metadata.order_id!==undefined&&metadata.order_id!==order.id)||(metadata.period_months!==undefined&&metadata.period_months!==order.period_months))throw new HttpError('The provider order reference or duration does not match.',409);
}
async function providerRequest(config:SafepayConfig,path:string,method='GET',payload?:Json):Promise<Json>{
 let response:Response;
 try{response=await fetch(config.apiOrigin+path,{method,headers:{Accept:'application/json','X-SFPY-MERCHANT-SECRET':config.secretKey,...(method==='POST'?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});}
 catch{throw new HttpError('Payment confirmation is temporarily unavailable. Retry this saved order.',503);}
 if(!response.ok){void response.body?.cancel().catch(()=>{});throw new HttpError('The payment provider could not confirm this request. Retry or contact support.',503);}
 const bytes=await boundedBytes(response,PAYMENT_BODY_LIMIT);let payloadData:unknown;
 try{payloadData=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new HttpError('The payment response needs a review.',503);}
 const result=object(payloadData),status=result.status;
 if(status!==undefined&&Array.isArray(object(status).errors)&&(object(status).errors as unknown[]).length)throw new HttpError('The payment provider could not confirm this request.',503);
 return result;
}
function verifiedTracker(result:Json,config:SafepayConfig,order:BillingOrder,expectedReference?:string){
 const tracker=object(object(result.data).tracker),quote=object(object(tracker.purchase_totals).quote_amount);
 const reference=token(tracker.token,'track_'),environment=config.environment==='sandbox'?'sandbox':'production';
 if((expectedReference&&reference!==expectedReference)||tracker.client!==config.publicKey||tracker.environment!==environment||quote.amount!==order.amount_minor||quote.currency!==order.currency)throw new HttpError('The provider payment does not match its saved order.',409);
 verifyOrderMetadata(tracker.metadata,order);
 return {reference,state:typeof tracker.state==='string'?tracker.state:''};
}
export async function prepareSafepayOrder(order:BillingOrder,config=safepayConfig()){
 if(order.provider!=='safepay'||order.environment!==config.environment)throw new HttpError('Payment environment does not match this order.',409);
 if(!['USD','PKR'].includes(order.currency)||![1,12].includes(order.period_months))throw new HttpError('This order price or duration needs an owner review.',409);
 if(order.provider_reference)return order;
 if(config.environment==='live'){
  const offer=await activeMembershipOffer(),plan=offer.plans.find(item=>item.periodMonths===order.period_months);
  if(!plan||plan.amountMinor!==order.amount_minor||plan.currency!==order.currency)throw new HttpError('The membership offer changed before checkout. Review your saved order.',409);
 }
 const result=await providerRequest(config,'/order/payments/v3/','POST',{merchant_api_key:config.publicKey,intent:'CYBERSOURCE',mode:'payment',entry_mode:'raw',currency:order.currency,amount:order.amount_minor,metadata:{order_id:order.id,period_months:order.period_months},include_fees:false});
 const tracker=verifiedTracker(result,config,order);if(tracker.state!=='TRACKER_STARTED')throw new HttpError('The new checkout is not ready.',409);
 // Do not expose an unbound tracker URL. If two starts overlap, use the winner.
 try{return await attachPaymentReference(order.id,tracker.reference);}catch(error){
  const saved=await row<BillingOrder>('SELECT * FROM billing_orders WHERE id=?',order.id);
  if(error instanceof HttpError&&error.status===409&&saved?.provider_reference&&saved.status==='pending')return saved;
  throw error;
 }
}
export async function safepayCheckoutUrl(order:BillingOrder,config=safepayConfig()){
 if(order.provider!=='safepay'||order.environment!==config.environment||!order.provider_reference||!['pending','failed'].includes(order.status))throw new HttpError('This checkout cannot be reopened.',409);
 const result=await providerRequest(config,'/client/passport/v1/token','POST');
 if(typeof result.data!=='string'||result.data.length<16||result.data.length>4096||/[\s\x00-\x1f]/.test(result.data))throw new HttpError('The checkout authentication token is unavailable.',503);
 const url=new URL('/embedded/',config.checkoutOrigin);
 // URL contract checked against official @sfpy/node-core 0.3.5 Checkout.js.
 url.searchParams.set('environment',config.environment==='sandbox'?'sandbox':'production');url.searchParams.set('tracker',order.provider_reference);url.searchParams.set('tbt',result.data);url.searchParams.set('source','hosted');
 const returnPath=order.environment==='sandbox'?'/admin/billing/checkout':'/membership/checkout';
 for(const [key,returned] of [['redirect_url','success'],['cancel_url','cancelled']])url.searchParams.set(key,config.siteOrigin+returnPath+'?id='+encodeURIComponent(order.id)+'&returned='+returned);
 return url.href;
}
export async function reconcileSafepayOrder(order:BillingOrder,config=safepayConfig(),{signedCapture=false}:{signedCapture?:boolean}={}){
 if(order.provider!=='safepay'||order.environment!==config.environment||!order.provider_reference)throw new HttpError('The saved payment is not ready for confirmation.',409);
 token(order.provider_reference,'track_');
 const result=await providerRequest(config,'/reporter/api/v1/payments/'+encodeURIComponent(order.provider_reference)),tracker=verifiedTracker(result,config,order,order.provider_reference);
 const kinds:Record<string,ConfirmedBillingEvent['kind']>={TRACKER_ENDED:'paid',TRACKER_REFUNDED:'refunded',TRACKER_REVERSED:'reversed',TRACKER_CANCELLED:'cancelled',TRACKER_EXPIRED:'expired'};
 const kind=kinds[tracker.state];
 if(kind&&!(signedCapture&&kind==='paid'))await recordConfirmedBillingEvent({provider:'safepay',environment:order.environment,eventId:'reconcile:'+order.provider_reference+':'+tracker.state,orderId:order.id,reference:order.provider_reference,kind,amountMinor:order.amount_minor,currency:order.currency});
 return {state:tracker.state,confirmed:!!kind};
}
export async function verifySafepaySignature(raw:ArrayBuffer,signature:string,config=safepayConfig()){
 if(!/^[a-fA-F0-9]{128}$/.test(signature))throw new HttpError('Payment signature is missing or invalid.',401);
 const bytes=Uint8Array.from(signature.match(/../g)!,value=>parseInt(value,16));
 const secrets=[config.webhookSecret,...(config.previousWebhookSecret?[config.previousWebhookSecret]:[])];
 const results=await Promise.all(secrets.map(async secret=>{
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-512'},false,['verify']);
  return crypto.subtle.verify('HMAC',key,bytes,raw);
 }));
 if(!results.some(Boolean))throw new HttpError('Payment signature is missing or invalid.',401);
}
export async function handleSafepayEvent(request:Request){
 const config=safepayConfig(),signature=request.headers.get('X-SFPY-SIGNATURE')||'';
 // Reject absent/ambiguous signatures before consuming an untrusted body.
 if(!/^[a-fA-F0-9]{128}$/.test(signature))throw new HttpError('Payment signature is missing or invalid.',401);
 if((request.headers.get('Content-Type')||'').split(';',1)[0].trim().toLowerCase()!=='application/json')throw new HttpError('Send the payment event as JSON.',415);
 const bytes=await boundedBytes(request,PAYMENT_BODY_LIMIT);await verifySafepaySignature(bytes,signature,config);
 let parsed:unknown;try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new HttpError('Invalid signed payment event.');}
 let envelope:Json;try{envelope=object(parsed);}catch{throw new HttpError('Invalid signed payment event.');}
 const eventId=token(envelope.token,'evt_');
 if(envelope.version!=='2.0.0'||envelope.merchant_api_key!==config.publicKey||typeof envelope.type!=='string')throw new HttpError('The signed payment event does not match this merchant.',409);
 const supported=['payment.succeeded','payment.failed','payment.refunded','authorization.reversed','void.succeeded'];
 if(!supported.includes(envelope.type))return {accepted:true,ignored:true};
 let data:Json;try{data=object(envelope.data);}catch{throw new HttpError('Invalid signed payment values.');}
 const reference=token(data.tracker,'track_');
 const order=await row<BillingOrder>("SELECT * FROM billing_orders WHERE provider='safepay' AND environment=? AND provider_reference=?",config.environment,reference);
 if(!order)throw new HttpError('The payment event has no matching saved order.',409);
 if(data.intent!=='CYBERSOURCE')throw new HttpError('Unexpected payment intent.',409);
 verifyOrderMetadata(data.metadata,order);
 const base={provider:'safepay',environment:order.environment,eventId,orderId:order.id,reference,amountMinor:order.amount_minor,currency:order.currency};
 let event:ConfirmedBillingEvent;
 if(envelope.type==='payment.succeeded'){
  if(data.state!=='TRACKER_ENDED'||data.amount!==order.amount_minor||data.currency!==order.currency)throw new HttpError('The signed amount or currency does not match.',409);
  let charged:Json;try{charged=object(data.charged_at);}catch{throw new HttpError('A captured payment needs its confirmation date.');}
  if(!Number.isSafeInteger(charged.seconds)||Number(charged.seconds)<1||Number(charged.seconds)>now()+300||Number(charged.seconds)<order.created_at-300)throw new HttpError('Invalid captured payment date.');
  event={...base,kind:'paid',paidAt:charged.seconds as number};
 }else if(envelope.type==='payment.refunded'){
  if(data.currency!==order.currency||!Number.isSafeInteger(data.refund_amount)||Number(data.refund_amount)<1||Number(data.refund_amount)>order.amount_minor||!Number.isSafeInteger(data.balance)||Number(data.balance)<0||Number(data.balance)>order.amount_minor||!['TRACKER_REFUNDED','TRACKER_PARTIAL_REFUND'].includes(String(data.state))||(data.state==='TRACKER_REFUNDED'&&data.balance!==0)||(data.state==='TRACKER_PARTIAL_REFUND'&&Number(data.balance)<1))throw new HttpError('Invalid signed refund values.',409);
  // Partial refunds keep the membership. The reporter confirms a cumulative
  // full refund even when the final notification was for a smaller refund.
  event={...base,kind:data.state==='TRACKER_REFUNDED'?'refunded':'review',evidenceHash:await hashEvidence([data.refund_amount,data.balance,data.state])};
 }else if(envelope.type==='payment.failed')event={...base,kind:'failed'};
 else if(envelope.type==='authorization.reversed'){
  if(data.state!=='TRACKER_REVERSED')throw new HttpError('Invalid signed reversal state.',409);event={...base,kind:'reversed'};
 }else{
  // Voiding a refund must not silently revive membership. Record a review.
  event={...base,kind:'review',evidenceHash:await hashEvidence([data.void_type??null,data.state??null])};
 }
 // Do not grant from a historical success notification if the provider now
 // confirms a full refund/reversal. Reconcile first, then deduplicate the event.
 const confirmation=await reconcileSafepayOrder(order,config,{signedCapture:envelope.type==='payment.succeeded'});
 if(envelope.type==='payment.succeeded'&&!['TRACKER_ENDED','TRACKER_PARTIAL_REFUND','TRACKER_REFUNDED','TRACKER_REVERSED','TRACKER_VOIDED','TRACKER_DISPUTED'].includes(confirmation.state))throw new HttpError('The captured payment has not been confirmed by the provider. Retry confirmation.',503);
 if(envelope.type==='void.succeeded'&&data.void_type==='CAPTURE'&&data.state==='TRACKER_VOIDED'&&confirmation.state==='TRACKER_VOIDED')event={...event,kind:'reversed'};
 if(envelope.type==='payment.succeeded'&&['TRACKER_VOIDED','TRACKER_DISPUTED'].includes(confirmation.state)){
  // Keep the original event semantics independent of a mutable reporter state.
  // Its review has a separate stable ID; no captured grant is recorded here.
  const review=await recordConfirmedBillingEvent({...base,eventId:'review:'+eventId,kind:'review',evidenceHash:await hashEvidence([data.amount,data.currency,event.paidAt])});
  return {accepted:true,duplicate:review.duplicate,applied:false,reviewRequired:true};
 }
 const recorded=await recordConfirmedBillingEvent(event);
 return {accepted:true,duplicate:recorded.duplicate,applied:recorded.applied};
}
async function hashEvidence(value:unknown[]){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))).map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
