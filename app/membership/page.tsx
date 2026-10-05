import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import AccountWorkspace from '@/components/account/workspace';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { getAccess } from '@/lib/server/access';
import { ownMembership } from '@/lib/server/membership';
import { billingPage,money,membershipPlans,periodLabel } from '@/lib/billing';
import type { Query } from '@/lib/browse';
import { availableMembershipOffer } from '@/lib/server/billing-offer';
import { annualPlan } from '@/lib/server/billing-plan';
import PlanCards from '@/components/account/membership-plans';
export const dynamic='force-dynamic';
export const metadata={title:'Membership & payments',robots:{index:false,follow:false}};
const date=(value:number)=>new Date(value*1000).toLocaleDateString('en-GB',{timeZone:'UTC'});
export default async function Membership({searchParams}:{searchParams:Promise<Query>}){
 const user=await getChatGPTUser();if(!user)return <><Header active="none"/><AuthCard returnTo="/membership"/><Footer/></>;
 const access=await getAccess(user);const query=await searchParams;let requested=1;try{requested=billingPage(query.page);}catch{requested=1;}
 const [preferences,data,offer,draft]=await Promise.all([getPreferences(user),ownMembership(user.userId,requested),access.status==='active'?availableMembershipOffer():null,annualPlan().catch(()=>null)]),ur=preferences.language==='ur-Latn';
 const statuses:Record<string,string>=ur?{pending:'Tasdeeq ka intezar',failed:'Payment ki koshish nakaam',paid:'Payment confirmed',refunded:'Refund ho gaya',reversed:'Payment wapas ho gayi',cancelled:'Checkout cancel ho gaya',expired:'Checkout expire ho gaya'}:{pending:'Awaiting confirmation',failed:'Payment attempt failed',paid:'Payment confirmed',refunded:'Refunded',reversed:'Reversed',cancelled:'Checkout cancelled',expired:'Checkout expired'};
 return <><Header active="none"/><main id="main-content" className="account-page information-page"><div className="page-heading"><h1>{ur?'Membership aur payments':'Membership & payments'}</h1><p>{ur?'Viewing access aur apnay payment records dekhein.':'Review viewing access and your own payment records.'}</p></div><AccountWorkspace active="membership" language={preferences.language}>
  {query.notice==='unavailable'&&<p className="notice" role="status">{ur?'Is video ka access abhi verify nahi ho saka. Dobara koshish karein ya support se rabta karein.':'Video access could not be verified. Retry or contact support.'}</p>}
  {query.notice==='required'&&<p className="notice" role="status">{ur?'Is video ke liye current membership chahiye. Support se rabta karein.':'This video requires a current membership. Contact support for help.'}</p>}
  <section className="panel"><h2>{data.viewing==='free'?(ur?'Dekhna filhaal free hai':'Watching is currently free'):data.viewing==='paid'?(ur?'Membership access':'Membership access'):(ur?'Viewing access verify nahi ho saka':'Viewing access could not be verified')}</h2>
   <p>{data.viewing==='free'?(ur?'Movies aur series dekhne ke liye paid membership ki zaroorat nahi. Checkout aur automatic payments active nahi hain.':'You do not need a paid membership to watch movies and series. Checkout and automatic payments are not active.'):offer?(ur?'Membership access ke liye neeche plan, price aur terms dekhein. Koi automatic future charge nahi hota.':'Review the membership plans, prices and terms below. There is no automatic future charge.'):(ur?'Apnay records neeche dekhein. Naye checkout abhi open nahi hain; payment ya access ki madad ke liye support se rabta karein.':'Review your records below. New checkout is not open; contact support for payment or access help.')}</p>
   {data.membership.status==='active'&&<p>{ur?'Aap ki recorded membership':'Your recorded membership'}: {ur?'valid hai':'valid'} {date(data.membership.expiresAt!)} (UTC).</p>}
   {data.membership.status==='scheduled'&&<p>{ur?'Aap ka agla recorded period shuru hoga':'Your next recorded period starts'} {date(data.membership.nextStartsAt!)} (UTC).</p>}
   {data.membership.status==='expired'&&<p>{ur?'Pichli recorded membership expire ho chuki hai.':'The previous recorded membership has expired.'}</p>}
   <div className="form-actions"><a className="button primary" href="/">{ur?'Collection dekhein':'Browse the collection'}</a><a className="button secondary" href="/support">{ur?'Payment ya account ki madad':'Payment or account help'}</a></div>
  </section>
  {(offer||draft)&&<section className="panel membership-plans-section" aria-labelledby="membership-plans-heading"><div className="membership-section-heading"><div><span className="section-kicker">{ur?'AHSAN STREAM MEMBERSHIP':'AHSAN STREAM MEMBERSHIP'}</span><h2 id="membership-plans-heading">{offer?(ur?'Apna plan chunein':'Choose your plan'):(ur?'Aanay walay membership plans':'Membership plan preview')}</h2></div><span className="member-badge">{ur?'Manual renewal':'Manual renewal'}</span></div>
   <p>{offer?(ur?'Period payment confirm hone par, ya pehle se paid periods ke baad, shuru hota hai. Dono plans ka catalog ek hi hai.':'Your period starts on payment confirmation or after your existing paid periods. Both plans have the same catalog.'):(ur?'Yeh draft prices hain. In par abhi payment nahi hoti.':'These are draft prices. They are not open for purchase.')} {!offer&&data.viewing==='free'&&(ur?'Dekhna filhaal free hai.':'Watching is currently free.')}</p>
   <PlanCards plans={offer?.plans||membershipPlans(draft!)} token={offer?.token||draft!.token} language={preferences.language} intent={offer?'purchase':'preview'} renewal={data.membership.status==='active'}/>
   {offer&&<div className="membership-payment-terms"><p>{ur?'Calendar mahina ya saal UTC mein count hota hai. Har renewal ke liye aap khud nayi payment karein ge; koi automatic future charge nahi.':'Periods use calendar months or years in UTC. Every renewal requires a new payment from you; there is no automatic future charge.'}</p><p>{ur?'Payment Safepay ki website par hoti hai. Card details Ahsan Stream save nahi karta. Refund ki request support par bhejein; confirmed refund ya reversal se access badal sakta hai.':'Payment takes place on Safepay. Ahsan Stream does not store card details. Send refund requests to support; a confirmed refund or reversal can change access.'}</p><a className="text-button" href="/terms">{ur?'Istemaal ki terms':'Terms of use'}</a></div>}
  </section>}
  <section className="panel"><h2>{ur?'Aap ke payment records':'Your payment records'}</h2><p>{data.total} {ur?'records · aap ke payments':'records · your payments'}</p>
   {!data.records.length?<p>{ur?'Abhi aap ka koi payment record nahi hai.':'You have no payment records yet.'}</p>:<div className="membership-records">{data.records.map(record=><article key={record.id}><div><strong>{money(record.amount_minor,record.currency)} · {periodLabel(record.period_months,preferences.language)}</strong><p>{statuses[record.status]||record.status} · {date(record.created_at)} (UTC)</p><p className="muted">{ur?'Order':'Order'}: {record.id}</p>{record.period_end>0&&<p>{date(record.period_start)} – {date(record.period_end)} (UTC)</p>}</div>{record.provider==='safepay'&&['pending','failed'].includes(record.status)&&<a className="button secondary" href={'/membership/checkout?id='+encodeURIComponent(record.id)}>{ur?'Order review karein':'Review order'}</a>}{['paid','refunded','reversed'].includes(record.status)&&<a className="button secondary" href={`/api/membership/receipt?id=${encodeURIComponent(record.id)}`}>{ur?'Record download karein':'Download record'}</a>}</article>)}</div>}
   {data.pages>1&&<nav className="pagination" aria-label={ur?'Payment records ke pages':'Payment record pages'}>{data.page>1&&<a className="button secondary" href={`/membership?page=${data.page-1}`}>{ur?'Pichla':'Previous'}</a>}<span aria-current="page">{data.page} / {data.pages}</span>{data.page<data.pages&&<a className="button secondary" href={`/membership?page=${data.page+1}`}>{ur?'Agla':'Next'}</a>}</nav>}
   <p className="muted">{ur?'Payment records ki copy Settings ke data download mein bhi milti hai. Viewing profile clear karne se payment records remove nahi hotay.':'Payment records are also included in your Settings data download. Clearing a viewing profile keeps payment records.'}</p>
  </section>
 </AccountWorkspace></main><Footer/></>;
}
