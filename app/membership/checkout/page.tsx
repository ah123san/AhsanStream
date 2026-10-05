import AccountWorkspace from '@/components/account/workspace';
import { notFound } from 'next/navigation';
import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import { FormFeedback } from '@/components/admin/forms';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getAccess } from '@/lib/server/access';
import { getPreferences } from '@/lib/server/account';
import { row } from '@/lib/server/storage';
import type { BillingOrder } from '@/lib/server/billing-ledger';
import { safepayCheckoutUrl } from '@/lib/server/safepay';
import { availableMembershipOffer } from '@/lib/server/billing-offer';
import { money,periodLabel } from '@/lib/billing';
import type { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export const metadata={title:'Your membership checkout',robots:{index:false,follow:false}};
export default async function Checkout({searchParams}:{searchParams:Promise<Query>}){
 const query=await searchParams,id=typeof query.id==='string'?query.id:'',user=await getChatGPTUser();
 if(!id||id.length>180)notFound();
 if(!user)return <><Header active="none"/><AuthCard returnTo={'/membership/checkout?id='+encodeURIComponent(id)}/><Footer/></>;
 const [access,preferences,order]=await Promise.all([getAccess(user),getPreferences(user),row<BillingOrder>("SELECT * FROM billing_orders WHERE id=? AND user_id=? AND provider='safepay' AND environment='live'",id,user.userId)]);
 if(!order)notFound();
 const ur=preferences.language==='ur-Latn',statuses:Record<string,string>=ur?{pending:'Tasdeeq ka intezar',failed:'Payment ki koshish nakaam',paid:'Payment confirmed',refunded:'Refund ho gaya',reversed:'Payment wapas ho gayi',cancelled:'Checkout cancel ho gaya',expired:'Checkout expire ho gaya'}:{pending:'Awaiting confirmation',failed:'Payment attempt failed',paid:'Payment confirmed',refunded:'Refunded',reversed:'Reversed',cancelled:'Checkout cancelled',expired:'Checkout expired'};
 let checkoutUrl:string|null=null,unavailable=false;
 if(access.status!=='suspended'&&order.provider_reference&&['pending','failed'].includes(order.status))try{checkoutUrl=await safepayCheckoutUrl(order);}catch{unavailable=true;}
 const unfinished=access.status!=='suspended'&&order.status==='pending'&&!order.provider_reference,offer=unfinished?await availableMembershipOffer():null,plan=offer?.plans.find(item=>item.periodMonths===order.period_months);
 const canPrepare=!!plan&&plan.amountMinor===order.amount_minor&&plan.currency===order.currency;
 return <><Header active="none"/><main id="main-content" className="account-page information-page"><div className="page-heading"><h1>{ur?'Aap ka membership checkout':'Your membership checkout'}</h1><p>{ur?'Apni saved price, duration aur payment status dekhein.':'Review your saved price, duration and payment status.'}</p></div>
  <AccountWorkspace active="membership" language={preferences.language}><section className="panel"><h2>{money(order.amount_minor,order.currency)} · {periodLabel(order.period_months,preferences.language)}</h2><p>{ur?'Manual renewal · koi automatic future charge nahi. Period payment confirm hone par, ya pehle se paid periods ke baad, shuru hota hai.':'Manual renewal · no automatic future charge. The period starts on confirmation or after your existing paid periods.'}</p><p>{ur?'Saved status':'Saved status'}: <strong>{statuses[order.status]||order.status}</strong></p><p className="muted">Order: {order.id}</p>
   {(query.returned==='success'||query.returned==='cancelled')&&<p className="notice" role="status">{ur?'Provider se wapas aa gaye hain. Neeche status check karein; return link payment ka saboot nahi hai.':'You returned from the provider. Check the saved status below; a return link is not payment confirmation.'}</p>}
   {query.notice==='checked'&&<p className="notice" role="status">{ur?'Provider ka status is saved order ke saath verify kiya gaya.':'The provider status was checked against this saved order.'}</p>}
   {query.notice==='prepared'&&<p className="notice" role="status">{ur?'Isi saved order ka checkout tayyar hai. Payment abhi confirm nahi hui.':'Checkout is prepared for this saved order. Payment is not confirmed yet.'}</p>}
   {access.status==='suspended'?<p role="status">{ur?'Account suspended hai. Payment aur access ki madad ke liye support se rabta karein.':'Your account is suspended. Contact support for payment or access help.'}</p>:<>
    {checkoutUrl&&<a className="button primary" href={checkoutUrl} target="_top" rel="noreferrer">{ur?'Safepay checkout kholein':'Open Safepay checkout'}</a>}
    {unavailable&&<p role="status">{ur?'Checkout link abhi available nahi. Naya order banane se pehle is order ka status check karein.':'The checkout link is temporarily unavailable. Check this order before starting another payment.'}</p>}
    {unfinished&&(canPrepare&&offer?<form className="checkout-recovery" action="/api/membership/checkout" method="post" data-api-form><FormFeedback/><h3>{ur?'Adhoora checkout dobara tayyar karein':'Finish preparing your checkout'}</h3><p>{ur?'Pehli koshish mein checkout tayyar nahi ho saka. Isi order aur saved price se dobara koshish karein.':'The first attempt did not finish preparing checkout. Retry this order using its saved price.'}</p><input type="hidden" name="action" value="resume"/><input type="hidden" name="order_id" value={order.id}/><input type="hidden" name="expected_plan" value={offer.token}/><label className="check-field"><input type="checkbox" name="confirm_purchase" value="yes" required/>{ur?'Mein ne upar saved plan price, duration aur manual renewal terms parh li hain.':'I reviewed the saved plan price, duration and manual renewal terms above.'}</label><button className="button primary" type="submit">{ur?'Isi checkout ko dobara tayyar karein':'Retry this checkout'}</button></form>:<p role="status">{ur?'Is order ka checkout tayyar nahi ho saka. Ab approved offer ya payment service available nahi. Is saved order ke liye support se rabta karein.':'This checkout was not prepared. Its approved offer or payment service is currently unavailable. Contact support about this saved order.'}</p>)}
    {order.provider_reference&&<form action="/api/membership/checkout" method="post" data-api-form><FormFeedback/><input type="hidden" name="action" value="check"/><input type="hidden" name="order_id" value={order.id}/><button className="button secondary" type="submit">{ur?'Payment status check karein':'Check payment status'}</button></form>}
   </>}
   {order.period_end>0&&<p>{ur?'Recorded period':'Recorded period'}: {new Date(order.period_start*1000).toLocaleDateString('en-GB',{timeZone:'UTC'})} – {new Date(order.period_end*1000).toLocaleDateString('en-GB',{timeZone:'UTC'})} (UTC).</p>}
   <div className="form-actions"><a className="button secondary" href="/membership">{ur?'Membership aur records':'Membership & records'}</a>{['paid','refunded','reversed'].includes(order.status)&&<a className="button secondary" href={'/api/membership/receipt?id='+encodeURIComponent(order.id)}>{ur?'Record download karein':'Download record'}</a>}<a className="text-button" href="/support">{ur?'Payment ki madad':'Payment help'}</a></div>
  </section>
 </AccountWorkspace></main><Footer/></>;
}
