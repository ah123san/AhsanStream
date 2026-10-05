import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { row } from '@/lib/server/storage';
import type { BillingOrder } from '@/lib/server/billing-ledger';
import { safepayCheckoutUrl } from '@/lib/server/safepay';
import { money,membershipPlans,periodLabel } from '@/lib/billing';
import { annualPlan } from '@/lib/server/billing-plan';
import { FormFeedback } from '@/components/admin/forms';
import type { Query } from '@/lib/browse';
export default async function SandboxCheckout({searchParams}:{searchParams:Promise<Query>}){
 const owner=await adminPage('/admin/billing/checkout','owner'),query=await searchParams,id=typeof query.id==='string'?query.id:'';
 if(!id||id.length>180)notFound();
 const order=await row<BillingOrder>("SELECT * FROM billing_orders WHERE id=? AND user_id=? AND provider='safepay' AND environment='sandbox'",id,owner.userId);if(!order)notFound();
 let checkoutUrl:string|null=null,unavailable=false;
 if(order.provider_reference&&['pending','failed'].includes(order.status))try{checkoutUrl=await safepayCheckoutUrl(order);}catch{unavailable=true;}
 const unfinished=order.status==='pending'&&!order.provider_reference,saved=unfinished?await annualPlan():null,plan=saved?membershipPlans(saved).find(item=>item.periodMonths===order.period_months):null,canPrepare=saved?.raw!==null&&!!plan&&plan.amountMinor===order.amount_minor&&plan.currency===order.currency;
 return <><div className="admin-heading"><div><span className="section-kicker">OWNER SANDBOX TEST</span><h1>Test membership checkout</h1><p>No real money is charged. This test does not grant a live membership.</p></div><a className="button secondary" href="/admin/billing">Back to billing</a></div>
  <section className="admin-panel"><h2>{money(order.amount_minor,order.currency)} · {periodLabel(order.period_months)}</h2><p>Manual renewal · no automatic future charge</p><p>Saved status: <strong>{order.status}</strong></p><p className="muted">Order: {order.id}</p>
   {(query.returned==='success'||query.returned==='cancelled')&&<p className="notice" role="status">Returned from the provider. Use “Check with Safepay” for server confirmation; the return link does not confirm payment.</p>}
   {query.notice==='checked'&&<p className="notice" role="status">The provider status was checked against this saved order.</p>}
   {query.notice==='prepared'&&<p className="notice" role="status">This saved test checkout is prepared. Payment is not confirmed yet.</p>}
   {checkoutUrl&&<a className="button primary" target="_top" rel="noreferrer" href={checkoutUrl}>Open Safepay test checkout</a>}
   {unavailable&&<p role="status">The checkout link is temporarily unavailable. Check the saved order before starting another test.</p>}
   {unfinished&&(canPrepare&&saved?<form className="checkout-recovery" action="/api/admin/billing/checkout" method="post" data-api-form><FormFeedback/><h3>Finish preparing this test</h3><p>Retry the saved order using its original price and duration, without creating a second invoice.</p><input type="hidden" name="action" value="resume"/><input type="hidden" name="order_id" value={order.id}/><input type="hidden" name="expected_plan" value={saved.token}/><label className="check-field"><input name="confirm_sandbox" value="yes" type="checkbox" required/>I reviewed this saved test price and duration. No real payment will be made.</label><button className="button primary" type="submit">Retry this test checkout</button></form>:<p role="status">These test prices no longer match the saved order. Review the order before starting a different test.</p>)}
   {order.provider_reference&&<form action="/api/admin/billing/checkout" method="post" data-api-form><FormFeedback/><input type="hidden" name="action" value="check"/><input type="hidden" name="order_id" value={order.id}/><button className="button secondary" type="submit">Check with Safepay</button></form>}
   {order.period_end>0&&<p>Recorded test period ends {new Date(order.period_end*1000).toLocaleDateString('en-GB',{timeZone:'UTC'})} (UTC).</p>}
  </section><section className="admin-panel"><h2>Keep sandbox results separate</h2><p>Test successes, failures, cancellation, expired checkout, retries and refunds in the provider dashboard. Private hosting can block external webhooks before they reach this website. A manual status check verifies the provider record; it does not verify external event delivery.</p><p>Do not use real cards in sandbox tests or treat these records as income. The live launch still needs merchant approval, configured event delivery and recorded acceptance.</p></section>
 </>;
}
