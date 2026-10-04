import { cache } from 'react';
import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { defaultAnnualPlan,priceMinor,type AnnualPlan } from '../billing';
import { database,row,now } from './storage';
import { HttpError } from './authorization';
const key='annual_membership_plan';
export async function billingHash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(byte=>byte.toString(16).padStart(2,'0')).join('');}
export const annualPlan=cache(async()=>{
 const saved=await row<{value:string}>('SELECT value FROM settings WHERE key=?',key),raw=saved?.value??null;
 let plan:AnnualPlan=defaultAnnualPlan;
 if(raw!==null){
  let parsed:unknown;try{parsed=JSON.parse(raw);}catch{throw new HttpError('The saved annual plan needs an owner review.',503);}
  const item=parsed as AnnualPlan;
  if(!item||typeof item!=='object'||!Number.isSafeInteger(item.amountMinor)||item.amountMinor<1||item.amountMinor>100000000||item.currency!=='PKR'||item.renewal!=='manual'||item.status!=='draft'||Object.keys(item).sort().join(',')!=='amountMinor,currency,renewal,status')throw new HttpError('The saved annual plan needs an owner review.',503);
  plan=item;
 }
 return {plan,raw,token:await billingHash(raw===null?'absent':raw)};
});
export async function saveAnnualPlan(user:ChatGPTUser,form:FormData){
 const allowed=new Set(['annual_price','expected_plan','confirm_draft']);
 for(const name of form.keys())if(!allowed.has(name)||form.getAll(name).length!==1)throw new HttpError('Reload the annual-plan form before saving.');
 if(form.get('confirm_draft')!=='yes')throw new HttpError('Confirm that this saves a draft price without activating payments.');
 const expected=form.get('expected_plan');if(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected))throw new HttpError('Reload the annual-plan form before saving.',409);
 const price=form.get('annual_price');if(typeof price!=='string')throw new HttpError('Enter an annual price.');
 let amount:number;try{amount=priceMinor(price.trim());}catch(error){throw new HttpError((error as Error).message);}
 const current=await annualPlan();if(current.token!==expected)throw new HttpError('The annual plan changed. Copy your price, refresh and review before saving.',409);
 const plan:AnnualPlan={amountMinor:amount,currency:'PKR',renewal:'manual',status:'draft'},value=JSON.stringify(plan);
 if(current.raw===value)return {changed:false,plan};
 const id=crypto.randomUUID(),time=now(),db=database(),guard=current.raw===null?'NOT EXISTS (SELECT 1 FROM settings WHERE key=?)':'EXISTS (SELECT 1 FROM settings WHERE key=? AND value=?)';
 const values=current.raw===null?[key]:[key,current.raw];
 const results=await db.batch([
  db.prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,'billing-plan-draft',?, ?,? WHERE ${guard}`).bind(id,user.userId,user.email,key,JSON.stringify({amountMinor:amount,currency:'PKR',renewal:'manual',activatesPayments:false}),time,...values),
  db.prepare('INSERT INTO settings (key,value) SELECT ?,? WHERE EXISTS (SELECT 1 FROM audit_events WHERE id=?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,value,id)
 ]);
 if(results[0].meta.changes!==1||results[1].meta.changes!==1)throw new HttpError('The annual plan changed. Refresh and review before saving.',409);
 return {changed:true,plan};
}
