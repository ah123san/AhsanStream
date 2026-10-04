export type AnnualPlan={amountMinor:number;currency:'PKR';renewal:'manual';status:'draft'};
export const defaultAnnualPlan:AnnualPlan={amountMinor:0,currency:'PKR',renewal:'manual',status:'draft'};
export function priceMinor(value:string){
 if(!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(value))throw new Error('Enter a PKR price with at most two decimal places.');
 const [whole,fraction='']=value.split('.'),amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(amount)||amount<1||amount>100000000)throw new Error('Choose an annual price between PKR 0.01 and PKR 1,000,000.');
 return amount;
}
export function priceInput(amount:number){return (amount/100).toFixed(2);}
export function money(amount:number,currency='PKR'){return `${currency} ${new Intl.NumberFormat('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100)}`;}
export function annualEnd(start:number){
 if(!Number.isSafeInteger(start)||start<1||start>4102444800)throw new Error('Invalid membership period.');
 const date=new Date(start*1000),year=date.getUTCFullYear()+1,month=date.getUTCMonth(),day=date.getUTCDate();
 const lastDay=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 return Math.floor(Date.UTC(year,month,Math.min(day,lastDay),date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds())/1000);
}
export function billingPage(value:unknown){
 if(value===undefined)return 1;
 if(typeof value!=='string'||!/^\d{1,9}$/.test(value)||Number(value)<1)throw new Error('Choose a valid payment-history page.');
 return Number(value);
}
