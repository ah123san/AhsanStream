import { env } from 'cloudflare:workers';
import { annualPlan } from './billing-plan';
import { membershipPlans } from '../billing';
import { configuredViewingMode,safepayConfig } from './billing-config';
import { HttpError } from './authorization';
import { protectedCatalogReady } from './viewing-access';
export async function activeMembershipOffer(){
 const config=safepayConfig();
 if(config.environment!=='live'||configuredViewingMode()!=='paid')throw new HttpError('Live membership checkout is not open.',503);
 const saved=await annualPlan(),values=env as unknown as Record<string,unknown>;
 if(saved.raw===null||values.STREAM_ACTIVE_PLAN_HASH!==saved.token)throw new HttpError('The membership prices need an owner approval before checkout.',503);
 if(!await protectedCatalogReady())throw new HttpError('Paid delivery needs an owner review before checkout.',503);
 return {plans:membershipPlans(saved),token:saved.token,config};
}
export async function availableMembershipOffer(){
 try{const {plans,token}=await activeMembershipOffer();return {plans,token};}catch{return null;}
}
