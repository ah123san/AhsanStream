import { env } from 'cloudflare:workers';
import { annualPlan } from './billing-plan';
import { configuredViewingMode,safepayConfig } from './billing-config';
import { HttpError } from './authorization';
import { protectedCatalogReady } from './viewing-access';
export async function activeAnnualOffer(){
 const config=safepayConfig();
 if(config.environment!=='live'||configuredViewingMode()!=='paid')throw new HttpError('Live membership checkout is not open.',503);
 const saved=await annualPlan(),values=env as unknown as Record<string,unknown>;
 if(!saved.plan.amountMinor||values.STREAM_ACTIVE_PLAN_HASH!==saved.token)throw new HttpError('The annual price needs an owner approval before checkout.',503);
 if(!await protectedCatalogReady())throw new HttpError('Paid delivery needs an owner review before checkout.',503);
 return {plan:saved.plan,token:saved.token,config};
}
export async function availableAnnualOffer(){
 try{const {plan,token}=await activeAnnualOffer();return {plan,token};}catch{return null;}
}
