import { Check,CalendarDays,ShieldCheck } from 'lucide-react';
import { annualSaving,money,periodLabel,type MembershipPlan } from '@/lib/billing';
import { FormFeedback } from '@/components/admin/forms';

type Props={plans:MembershipPlan[];token:string;language?:string;intent:'preview'|'purchase'|'sandbox';renewal?:boolean};
export default function PlanCards({plans,token,language='en',intent,renewal=false}:Props){
 const ur=language==='ur-Latn',saving=annualSaving(plans);
 return <div className="membership-plan-grid" lang={language}>{plans.map(plan=>{
  const yearly=plan.id==='yearly',title=ur?(yearly?'Saalana':'Mahana'):(yearly?'Yearly':'Monthly');
  const terms=ur?`Mein ${money(plan.amountMinor,plan.currency)}, ${periodLabel(plan.periodMonths,language)} aur manual renewal ki terms samajhta hoon.`:`I understand the ${money(plan.amountMinor,plan.currency)} price for ${periodLabel(plan.periodMonths)} and manual renewal terms.`;
  return <article className={'membership-plan'+(yearly&&saving>0?' membership-plan-value':'')} key={plan.id} data-membership-plan={plan.id}>
   <div className="membership-plan-heading"><span className="membership-plan-icon"><CalendarDays size={20} aria-hidden="true"/></span><h3>{title}</h3>{yearly&&saving>0&&<span className="membership-plan-badge">{ur?'Behtar qeemat':'Better value'}</span>}</div>
   <p className="membership-plan-price"><strong>{money(plan.amountMinor,plan.currency)}</strong><span>{ur?'Poori payment · ':'One payment · '}{periodLabel(plan.periodMonths,language)}</span></p>
   <p className="membership-plan-description">{yearly?(ur?'Aik poora calendar saal.':'A full calendar year.'):(ur?'Aik calendar mahina.':'One calendar month.')} {ur?'Dobara payment aap khud karein ge.':'You choose when to pay again.'}</p>
   {yearly&&saving>0&&<p className="membership-plan-saving">{ur?`${money(saving,plan.currency)} ki bachat, 12 monthly payments ke muqablay mein.`:`Save ${money(saving,plan.currency)} compared with 12 monthly purchases.`}</p>}
   <ul className="membership-plan-features"><li><Check size={17} aria-hidden="true"/>{ur?'Movies aur series ka ek hi catalog':'The same movies & series catalog'}</li><li><Check size={17} aria-hidden="true"/>{ur?'Apni saved list aur watch history':'Your saved list & watch history'}</li><li><ShieldCheck size={17} aria-hidden="true"/>{ur?'Koi automatic future charge nahi':'No automatic future charges'}</li></ul>
   {intent==='preview'?<p className="membership-plan-state">{ur?'Draft price · checkout abhi band hai':'Draft price · checkout is closed'}</p>:<form action={intent==='sandbox'?'/api/admin/billing/checkout':'/api/membership/checkout'} method="post" data-api-form>
    <FormFeedback/><input type="hidden" name="action" value="start"/><input type="hidden" name="plan_id" value={plan.id}/><input type="hidden" name="request_id" value={crypto.randomUUID()}/><input type="hidden" name="expected_plan" value={token}/>
    <label className="check-field"><input name={intent==='sandbox'?'confirm_sandbox':'confirm_purchase'} value="yes" type="checkbox" required/>{intent==='sandbox'?`I reviewed this ${title.toLowerCase()} price. This is a sandbox test with no real charge.`:terms}</label>
    <button type="submit" className={'button '+(yearly&&saving>0?'primary':'secondary')}>{intent==='sandbox'?`Test ${title.toLowerCase()} checkout`:ur?`${title} ${renewal?'renew karein':'choose karein'}`:`${renewal?'Renew':'Choose'} ${title.toLowerCase()}`}</button>
   </form>}
  </article>;
 })}</div>;
}
