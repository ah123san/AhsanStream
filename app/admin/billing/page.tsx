import { adminPage } from '@/lib/server/authorization';
import { annualPlan } from '@/lib/server/billing-plan';
import { billingCounts } from '@/lib/server/membership';
import { priceInput,money,membershipPlans,periodLabel } from '@/lib/billing';
import { billingConfigurationSummary,viewingConfigurationSummary } from '@/lib/server/billing-config';
import { rows } from '@/lib/server/storage';
import { availableMembershipOffer } from '@/lib/server/billing-offer';
import { Field,FormFeedback } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import PlanCards from '@/components/account/membership-plans';
import type { Query } from '@/lib/browse';
export default async function Billing({searchParams}:{searchParams:Promise<Query>}){
 const owner=await adminPage('/admin/billing','owner'),configuration=billingConfigurationSummary(),viewing=viewingConfigurationSummary();
 const [saved,counts,query,sandbox,offer]=await Promise.all([annualPlan(),billingCounts(),searchParams,rows<{id:string;amount_minor:number;currency:string;period_months:1|12;status:string;created_at:number}>("SELECT id,amount_minor,currency,period_months,status,created_at FROM billing_orders WHERE user_id=? AND provider='safepay' AND environment='sandbox' ORDER BY created_at DESC,id LIMIT 10",owner.userId),availableMembershipOffer()]);
 const {plan,monthlyPlan,token,raw}=saved,plans=membershipPlans(saved);
 return <>
  <div className="admin-heading"><div><span className="section-kicker">OWNER CONTROLS</span><h1>Membership & payments</h1><p>Set monthly and yearly prices, test checkout and review payment records.</p></div><a className="button secondary" href="/admin/billing/orders">Review all payment orders</a></div>
  {query.notice==='saved'&&<p className="notice" role="status">{viewing==='free'?'Membership drafts saved. Viewing remains free.':'Membership drafts saved. Changed prices need a new owner approval before checkout.'}</p>}
  <div className="metrics-grid"><section className="admin-panel metric"><span>Viewing</span><strong>{viewing==='free'?'Free':viewing==='paid'?'Membership required':'Needs review'}</strong><p>{viewing==='free'?'Membership is not required to watch.':'Activation and price approval are protected runtime settings.'}</p></section><section className="admin-panel metric"><span>Payment gateway</span><strong>{configuration.configured?'Settings configured':'Not connected'}</strong><p>{configuration.environment==='sandbox'?'Sandbox only · no real charges.':'Live checkout needs release and price approval; no automatic charges.'}</p></section><section className="admin-panel metric"><span>Recorded live orders</span><strong>{counts.liveOrders}</strong><p>{counts.paid} paid · {counts.refunded} refunded/reversed · {counts.pending} pending/failed</p><p>{counts.sandboxOrders} sandbox records are counted separately.</p></section></div>
  <section className="admin-panel"><h2>{raw===null?'Your starting prices':'Saved price preview'}</h2><p>{raw===null?'$1 USD for one month and $10 USD for one year are your starting drafts. Save both prices below before testing checkout.':'These are the saved prices. Editing the form does not change them until you save.'}</p><PlanCards plans={plans} token={token} intent="preview"/></section>
  <section className="admin-panel"><h2>Monthly & yearly drafts</h2><p>Save the full payment for each period in one currency. This does not publish a paid offer or charge anyone.</p>
   {!monthlyPlan&&<p className="notice">Your earlier annual PKR price is preserved. Enter a monthly price to prepare both plans; existing orders retain their original price, currency and one-year duration.</p>}
   <form action="/api/admin/billing" method="post" data-api-form><FormFeedback/><input type="hidden" name="expected_plan" value={token}/>
    <div className="membership-price-fields"><Field label="Currency" hint="Both plans use this currency. Previous orders keep their saved currency."><NativeSelect name="currency" defaultValue={plan.currency} required><option value="USD">USD · US dollar</option><option value="PKR">PKR · Pakistani rupee</option></NativeSelect></Field>
    <Field label="Monthly price" hint="The full price for one calendar month, with up to two decimal places."><Input name="monthly_price" inputMode="decimal" required maxLength={10} defaultValue={monthlyPlan?priceInput(monthlyPlan.amountMinor):''} placeholder="Monthly price"/></Field>
    <Field label="Yearly price" hint="The full price for one calendar year, with up to two decimal places."><Input name="annual_price" inputMode="decimal" required maxLength={10} defaultValue={priceInput(plan.amountMinor)} placeholder="Yearly price"/></Field></div>
    <p className="admin-hint">Each renewal requires a new payment by the viewer; no automatic debit is configured. Prices and durations on existing orders are preserved. The gateway must accept the selected currency and amount.</p>
    <label className="check-field"><input name="confirm_draft" type="checkbox" value="yes" required/>{viewing==='free'?'I am saving a draft price. Viewing will stay free.':'I am saving a draft price. This does not approve it for new checkout.'}</label>
    <button type="submit" className="button primary">Save both plan drafts</button>
   </form>
  </section>
  <section className="admin-panel"><h2>Checkout approval</h2><p><strong>{offer?'Customer checkout is open':'New customer checkout is closed'}</strong></p><p>After real provider and launch checks, protected hosting settings must approve this exact saved set of prices. Changing either price or currency pauses new purchases until the new version is approved; existing invoices keep their values.</p>{raw!==null&&<details className="staff-onboarding"><summary>Reviewed membership price token</summary><p className="admin-hint">This token identifies both saved prices and the currency; it is not a payment secret. Review both amounts and manual renewal terms before using it for protected approval.</p><code className="billing-plan-token">{token}</code></details>}</section>
  <section className="admin-panel"><h2>Test checkout with Safepay</h2><p>Test each saved plan separately. Owner sandbox payments never grant a live membership.</p>
   {configuration.configured&&configuration.environment==='sandbox'&&raw!==null?<PlanCards plans={plans} token={token} intent="sandbox"/>:<p role="status">Save the drafts and configure the protected sandbox settings before a test checkout can start.</p>}
   {sandbox.length>0&&<><h3>Latest {sandbox.length} sandbox tests</h3><div className="membership-records">{sandbox.map(order=><article key={order.id}><div><strong>{money(order.amount_minor,order.currency)} · {periodLabel(order.period_months)}</strong><p>{order.status} · {new Date(order.created_at*1000).toLocaleDateString('en-GB',{timeZone:'UTC'})} (UTC)</p></div><a className="button secondary" href={'/admin/billing/checkout?id='+encodeURIComponent(order.id)}>Review test</a></article>)}</div></>}
  </section>
  <section className="admin-panel"><h2>Before live checkout can open</h2><p>Confirm an eligible provider account, both plan prices, currency and manual renewal terms. Configure protected runtime keys, verify external signed events can reach this hosting, and record real sandbox success, failure, expiry, monthly/yearly renewals and refund results.</p><p className="admin-hint">Configured settings do not establish a tested connection. Recorded orders are database activity, not a verified income or bank-settlement report. There is no manual “mark paid” control.</p><div className="form-actions"><a className="button secondary" href="/admin/handover">Open completion milestones</a><a className="button secondary" href="/membership">View membership screen</a></div></section>
 </>;
}
