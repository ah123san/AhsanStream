import { adminPage } from '@/lib/server/authorization';
import { ownerBillingOrders } from '@/lib/server/billing-orders';
import { billingStatuses,billingStatusLabel,readBillingAdmin,billingOrdersUrl,billingOrderUrl } from '@/lib/billing-admin';
import { money,periodLabel } from '@/lib/billing';
import { Field } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export default async function PaymentOrders({searchParams}:{searchParams:Promise<Query>}){
 await adminPage('/admin/billing/orders','owner');
 const state=readBillingAdmin(await searchParams),result=await ownerBillingOrders(state),current={...state,page:result.page};
 return <><div className="admin-heading"><div><span className="section-kicker">OWNER CONTROLS</span><h1>Payment orders</h1><p>Review saved order prices and confirmation events. These records are not a bank-settlement or profit report.</p></div><a className="button secondary" href="/admin/billing">Membership controls</a></div>
  <form className="admin-panel admin-search" action="/admin/billing/orders">
   <Field label="Search payment orders" hint="Order ID, account ID, verified email or provider reference."><Input name="q" type="search" defaultValue={state.q} maxLength={200}/></Field>
   <Field label="Environment"><NativeSelect name="environment" defaultValue={state.environment}><option value="live">Live records</option><option value="sandbox">Sandbox tests</option></NativeSelect></Field>
   <Field label="Payment status"><NativeSelect name="status" defaultValue={state.status}><option value="">All statuses</option>{billingStatuses.map(status=><option key={status} value={status}>{billingStatusLabel[status]}</option>)}</NativeSelect></Field>
   <button className="button secondary" type="submit">Apply filters</button><a className="text-button" href="/admin/billing/orders">Clear filters</a>
  </form>
  <section className="admin-panel"><h2>{result.total} matching {state.environment==='sandbox'?'sandbox':'live'} orders</h2><div className="membership-records">{result.items.map(order=><article key={order.id} data-payment-order={order.id}><div><strong>{money(order.amount_minor,order.currency)} · {periodLabel(order.period_months)}</strong><p>{billingStatusLabel[order.status]||order.status} · {new Date(order.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</p><p>{order.email||'Account contact unavailable'} · {order.user_id}</p><p className="muted">Order: {order.id} · {order.provider} · {order.environment}</p>{order.unreviewed>0&&<p><strong>{order.unreviewed} events need operator review</strong></p>}</div><a className="button secondary" href={billingOrderUrl(order.id,current)}>Review order</a></article>)}</div>{!result.items.length&&<p>{state.q||state.status?'No orders match these filters.':'No saved orders in this environment yet.'}</p>}</section>
  <nav className="pagination" aria-label="Payment order pages">{result.page>1&&<a className="button secondary" href={billingOrdersUrl(state,result.page-1)}>Previous</a>}<span aria-current="page">Page {result.page} / {result.pages}</span>{result.page<result.pages&&<a className="button secondary" href={billingOrdersUrl(state,result.page+1)}>Next</a>}</nav>
 </>;
}
