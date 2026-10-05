import { database,row,now } from './storage';
import { HttpError } from './authorization';
import { viewingConfigurationSummary } from './billing-config';
export const PAYMENT_RECORD_FIELDS='id,provider,amount_minor,currency,period_months,status,created_at,paid_at,period_start,period_end';
export type PaymentRecord={id:string;provider:string;amount_minor:number;currency:string;period_months:1|12;status:string;created_at:number;paid_at:number;period_start:number;period_end:number};
export async function ownMembership(userId:string,requestedPage=1){
 if(!Number.isSafeInteger(requestedPage)||requestedPage<1)throw new HttpError('Choose a valid payment-history page.');
 const db=database(),time=now(),pageSize=20,where="user_id=?1 AND environment='live'";
 // Merge contiguous paid periods for the displayed expiry. A refunded middle
 // period creates a real gap; later renewal periods must not hide that gap.
 const prefix=`WITH own_orders AS (SELECT * FROM billing_orders WHERE ${where}),paid_windows AS (SELECT period_start,period_end,MAX(period_end) OVER (ORDER BY period_start,period_end ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS previous_end FROM own_orders WHERE status='paid' AND period_end>period_start),grouped_windows AS (SELECT *,SUM(CASE WHEN previous_end IS NULL OR period_start>previous_end THEN 1 ELSE 0 END) OVER (ORDER BY period_start,period_end) AS coverage_group FROM paid_windows),coverage AS (SELECT MIN(period_start) AS period_start,MAX(period_end) AS period_end FROM grouped_windows GROUP BY coverage_group),totals AS (SELECT COUNT(*) AS total FROM own_orders),paging AS (SELECT total,MAX(1,MIN(?2,CAST((total+19)/20 AS INTEGER))) AS page FROM totals) `;
 const results=await db.batch([
  db.prepare(prefix+"SELECT total,page,(SELECT MAX(period_end) FROM coverage WHERE period_start<=?3 AND period_end>?3) AS activeEnd,(SELECT MIN(period_start) FROM coverage WHERE period_start>?3) AS nextStart,(SELECT MAX(period_end) FROM coverage) AS lastEnd FROM paging").bind(userId,requestedPage,time),
  db.prepare(prefix+'SELECT '+PAYMENT_RECORD_FIELDS+' FROM own_orders ORDER BY created_at DESC,id LIMIT 20 OFFSET (SELECT (page-1)*20 FROM paging)').bind(userId,requestedPage)
 ]);
 const meta=results[0].results[0] as {total:number;page:number;activeEnd:number|null;nextStart:number|null;lastEnd:number|null};
 return {viewing:viewingConfigurationSummary(),automaticRenewal:false,gatewayConnected:false,membership:{status:meta.activeEnd?'active':meta.nextStart?'scheduled':meta.lastEnd?'expired':'none',expiresAt:meta.activeEnd??null,nextStartsAt:meta.nextStart??null},total:meta.total,page:meta.page,pages:Math.max(1,Math.ceil(meta.total/pageSize)),pageSize,records:results[1].results as PaymentRecord[]};
}
export async function ownPaymentRecord(userId:string,id:string){
 if(!id||id.length>180)throw new HttpError('Payment record not found.',404);
 const record=await row<PaymentRecord>('SELECT '+PAYMENT_RECORD_FIELDS+" FROM billing_orders WHERE id=? AND user_id=? AND environment='live' AND status IN ('paid','refunded','reversed')",id,userId);
 if(!record)throw new HttpError('Payment record not found.',404);
 return record;
}
export async function billingCounts(){
 return (await row<{liveOrders:number;paid:number;refunded:number;pending:number;sandboxOrders:number}>("SELECT COALESCE(SUM(environment='live'),0) AS liveOrders,COALESCE(SUM(environment='live' AND status='paid'),0) AS paid,COALESCE(SUM(environment='live' AND status IN ('refunded','reversed')),0) AS refunded,COALESCE(SUM(environment='live' AND status IN ('pending','failed')),0) AS pending,COALESCE(SUM(environment='sandbox'),0) AS sandboxOrders FROM billing_orders"))!;
}
