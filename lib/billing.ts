export type BillingCurrency='USD'|'PKR';
export type BillingPlanId='monthly'|'yearly';
export type AnnualPlan={amountMinor:number;currency:BillingCurrency;renewal:'manual';status:'draft'};
export type MembershipPlan=AnnualPlan&{id:BillingPlanId;periodMonths:1|12};
export const defaultAnnualPlan:AnnualPlan={amountMinor:1000,currency:'USD',renewal:'manual',status:'draft'};
export const defaultMonthlyPlan:AnnualPlan={amountMinor:100,currency:'USD',renewal:'manual',status:'draft'};
export function membershipPlans(saved:{plan:AnnualPlan;monthlyPlan:AnnualPlan|null}):MembershipPlan[]{
 return [...(saved.monthlyPlan?[{...saved.monthlyPlan,id:'monthly' as const,periodMonths:1 as const}]:[]),{...saved.plan,id:'yearly',periodMonths:12}];
}
export function billingPlanId(value:unknown):BillingPlanId{
 if(value!=='monthly'&&value!=='yearly')throw new Error('Choose a monthly or yearly plan.');
 return value;
}
export function periodPlanId(months:number):BillingPlanId{
 if(months!==1&&months!==12)throw new Error('This membership duration needs an owner review.');
 return months===1?'monthly':'yearly';
}
export function periodLabel(months:number,language='en'){
 const id=periodPlanId(months);return language==='ur-Latn'?(id==='monthly'?'aik mahina':'aik saal'):(id==='monthly'?'one month':'one year');
}
export function annualSaving(plans:MembershipPlan[]){
 const monthly=plans.find(plan=>plan.id==='monthly'),yearly=plans.find(plan=>plan.id==='yearly');
 return monthly&&yearly&&monthly.currency===yearly.currency?Math.max(0,monthly.amountMinor*12-yearly.amountMinor):0;
}
export function priceMinor(value:string){
 if(!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(value))throw new Error('Enter a price with at most two decimal places.');
 const [whole,fraction='']=value.split('.'),amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(amount)||amount<1||amount>100000000)throw new Error('Choose a price between 0.01 and 1,000,000 in the selected currency.');
 return amount;
}
export function priceInput(amount:number){return (amount/100).toFixed(2);}
export function money(amount:number,currency='PKR'){
 const value=new Intl.NumberFormat('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100);
 return currency==='USD'?`$${value} USD`:`${currency} ${value}`;
}
export function membershipEnd(start:number,months:number){
 if(!Number.isSafeInteger(start)||start<1||start>4102444800||(months!==1&&months!==12))throw new Error('Invalid membership period.');
 const date=new Date(start*1000),target=date.getUTCMonth()+months,year=date.getUTCFullYear()+Math.floor(target/12),month=target%12,day=date.getUTCDate();
 const lastDay=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 return Math.floor(Date.UTC(year,month,Math.min(day,lastDay),date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds())/1000);
}
export function annualEnd(start:number){return membershipEnd(start,12);}
export function billingPage(value:unknown){
 if(value===undefined)return 1;
 if(typeof value!=='string'||!/^\d{1,9}$/.test(value)||Number(value)<1)throw new Error('Choose a valid payment-history page.');
 return Number(value);
}
