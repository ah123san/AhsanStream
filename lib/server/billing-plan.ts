import { cache } from 'react';
import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { defaultAnnualPlan,defaultMonthlyPlan,priceMinor,type AnnualPlan,type BillingCurrency } from '../billing';
import { database,row,now } from './storage';
import { HttpError } from './authorization';
import { requireWriteAccess,writePermission } from './write-access';
const key='annual_membership_plan';
type SavedPlans={version:2;monthlyAmountMinor:number;annualAmountMinor:number;currency:BillingCurrency;renewal:'manual';status:'draft'};
const validAmount=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=1&&value<=100000000;
export async function billingHash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(byte=>byte.toString(16).padStart(2,'0')).join('');}
export const annualPlan=cache(async()=>{
 const saved=await row<{value:string}>('SELECT value FROM settings WHERE key=?',key),raw=saved?.value??null;
 let plan:AnnualPlan={...defaultAnnualPlan},monthlyPlan:AnnualPlan|null={...defaultMonthlyPlan};
 if(raw!==null){
  let parsed:unknown;try{parsed=JSON.parse(raw);}catch{throw new HttpError('The saved membership prices need an owner review.',503);}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new HttpError('The saved membership prices need an owner review.',503);
  const item=parsed as Record<string,unknown>,fields=Object.keys(item).sort().join(',');
  // Keep the exact original settings key and legacy PKR quote. Old annual
  // drafts do not acquire an invented monthly price or a changed currency.
  if(fields==='amountMinor,currency,renewal,status'&&validAmount(item.amountMinor)&&item.currency==='PKR'&&item.renewal==='manual'&&item.status==='draft'){
   plan=item as AnnualPlan;monthlyPlan=null;
  }else if(fields==='annualAmountMinor,currency,monthlyAmountMinor,renewal,status,version'&&item.version===2&&validAmount(item.monthlyAmountMinor)&&validAmount(item.annualAmountMinor)&&(item.currency==='USD'||item.currency==='PKR')&&item.renewal==='manual'&&item.status==='draft'){
   plan={amountMinor:item.annualAmountMinor as number,currency:item.currency,renewal:'manual',status:'draft'};
   monthlyPlan={...plan,amountMinor:item.monthlyAmountMinor as number};
  }else throw new HttpError('The saved membership prices need an owner review.',503);
 }
 return {plan,monthlyPlan,raw,token:await billingHash(raw===null?'absent':raw)};
});
export async function saveAnnualPlan(user:ChatGPTUser,form:FormData){
 await requireWriteAccess(user,'owner');
 const dual=form.has('monthly_price')||form.has('currency');
 const allowed=new Set(['annual_price','expected_plan','confirm_draft',...(dual?['monthly_price','currency']:[])]);
 for(const name of form.keys())if(!allowed.has(name)||form.getAll(name).length!==1)throw new HttpError('Reload the membership-price form before saving.');
 if(form.get('confirm_draft')!=='yes')throw new HttpError('Confirm that this saves a draft price without activating payments.');
 const expected=form.get('expected_plan');if(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected))throw new HttpError('Reload the membership-price form before saving.',409);
 const price=form.get('annual_price');if(typeof price!=='string')throw new HttpError('Enter an annual price.');
 let amount:number;try{amount=priceMinor(price.trim());}catch(error){throw new HttpError((error as Error).message);}
 const current=await annualPlan();if(current.token!==expected)throw new HttpError('The membership prices changed. Copy your prices, refresh and review before saving.',409);
 let plan:AnnualPlan={amountMinor:amount,currency:'PKR',renewal:'manual',status:'draft'},monthlyPlan:AnnualPlan|null=null;
 if(dual){
  const currency=form.get('currency'),monthly=form.get('monthly_price');
  if(currency!=='USD'&&currency!=='PKR')throw new HttpError('Choose USD or PKR for both plans.');
  if(typeof monthly!=='string')throw new HttpError('Enter a monthly price.');
  let monthlyAmount:number;try{monthlyAmount=priceMinor(monthly.trim());}catch(error){throw new HttpError((error as Error).message);}
  plan={...plan,currency};monthlyPlan={...plan,amountMinor:monthlyAmount};
 }else if(current.raw!==null&&current.monthlyPlan)throw new HttpError('Reload the form and review both membership prices before saving.',409);
 const saved:SavedPlans|AnnualPlan=monthlyPlan?{version:2,monthlyAmountMinor:monthlyPlan.amountMinor,annualAmountMinor:plan.amountMinor,currency:plan.currency,renewal:'manual',status:'draft'}:plan,value=JSON.stringify(saved);
 if(current.raw===value)return {changed:false,plan,monthlyPlan};
 const id=crypto.randomUUID(),time=now(),db=database(),permission=writePermission(user,'owner'),priceGuard=current.raw===null?'NOT EXISTS (SELECT 1 FROM settings WHERE key=?)':'EXISTS (SELECT 1 FROM settings WHERE key=? AND value=?)';
 const guard=priceGuard+' AND '+permission.clause,values=[...(current.raw===null?[key]:[key,current.raw]),...permission.values];
 const results=await db.batch([
  db.prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,'billing-plan-draft',?, ?,? WHERE ${guard}`).bind(id,user.userId,user.email,key,JSON.stringify({...saved,activatesPayments:false}),time,...values),
  db.prepare('INSERT INTO settings (key,value) SELECT ?,? WHERE EXISTS (SELECT 1 FROM audit_events WHERE id=?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,value,id)
 ]);
 if(results[0].meta.changes!==1||results[1].meta.changes!==1){await requireWriteAccess(user,'owner');throw new HttpError('The membership prices changed. Refresh and review before saving.',409);}
 return {changed:true,plan,monthlyPlan};
}
