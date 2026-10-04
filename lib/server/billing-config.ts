import { env } from 'cloudflare:workers';
import { HttpError } from './authorization';
export type SafepayConfig={environment:'sandbox'|'live';apiOrigin:string;checkoutOrigin:string;publicKey:string;secretKey:string;webhookSecret:string;previousWebhookSecret:string|null;siteOrigin:string};
const settings=()=>env as unknown as Record<string,unknown>;
function text(values:Record<string,unknown>,key:string){return typeof values[key]==='string'?values[key] as string:'';}
function protectedValue(value:string){return value.length>=16&&value.length<=2048&&!/[\s\x00-\x1f\x7f]/.test(value);}
export function safepayConfig():SafepayConfig{
 const values=settings(),environment=text(values,'SAFEPAY_ENVIRONMENT');
 if(environment!=='sandbox'&&environment!=='live')throw new HttpError('Payment configuration is not ready.',503);
 if(environment==='live'&&text(values,'STREAM_PAID_RELEASE_APPROVED')!=='yes')throw new HttpError('Live payments have not been approved on this deployment.',503);
 const publicKey=text(values,'SAFEPAY_PUBLIC_KEY'),secretKey=text(values,'SAFEPAY_SECRET_KEY'),webhookSecret=text(values,'SAFEPAY_WEBHOOK_SECRET'),previous=text(values,'SAFEPAY_WEBHOOK_SECRET_PREVIOUS');
 if(!/^sec_[A-Za-z0-9_-]{16,180}$/.test(publicKey)||![secretKey,webhookSecret].every(protectedValue)||(previous&&!protectedValue(previous)))throw new HttpError('Payment configuration is not ready.',503);
 const source=text(values,'STREAM_BILLING_ORIGIN');let origin:URL;
 try{origin=new URL(source);}catch{throw new HttpError('The payment return address is not configured.',503);}
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new HttpError('The payment return address needs an owner review.',503);
 return {environment,apiOrigin:environment==='sandbox'?'https://sandbox.api.getsafepay.com':'https://api.getsafepay.com',checkoutOrigin:environment==='sandbox'?'https://sandbox.api.getsafepay.com':'https://getsafepay.com',publicKey,secretKey,webhookSecret,previousWebhookSecret:previous||null,siteOrigin:origin.origin};
}
export function billingConfigurationSummary(){
 try{const config=safepayConfig();return {configured:true,environment:config.environment,liveApproved:config.environment==='live',callbackPath:'/api/billing/safepay'};}
 catch{return {configured:false,environment:null,liveApproved:false,callbackPath:'/api/billing/safepay'};}
}
// A trusted runtime setting is the only paid-viewing switch. The owner must
// record practical release acceptance before setting its separate approval.
export function configuredViewingMode(){
 const values=settings(),mode=text(values,'STREAM_VIEWING_MODE')||'free';
 if(mode!=='free'&&mode!=='paid')throw new HttpError('Viewing configuration needs an owner review.',503);
 if(mode==='paid'&&(text(values,'STREAM_PAID_RELEASE_APPROVED')!=='yes'||safepayConfig().environment!=='live'))throw new HttpError('Paid viewing is not approved on this deployment.',503);
 return mode;
}
export function viewingConfigurationSummary(){try{return configuredViewingMode();}catch{return 'unavailable' as const;}}
