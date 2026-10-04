import { userRequest,HttpError } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { formSuccess,formError } from '@/lib/server/forms';
import { activeAnnualOffer } from '@/lib/server/billing-offer';
import { createBillingOrder,type BillingOrder } from '@/lib/server/billing-ledger';
import { prepareSafepayOrder,reconcileSafepayOrder } from '@/lib/server/safepay';
import { row } from '@/lib/server/storage';
export async function POST(request:Request){try{
 const user=await userRequest(request),form=await readForm(request),action=form.get('action');
 const allowed=action==='start'?['action','request_id','expected_plan','confirm_purchase']:action==='resume'?['action','order_id','expected_plan','confirm_purchase']:action==='check'?['action','order_id']:[];
 for(const key of form.keys())if(!allowed.includes(key)||form.getAll(key).length!==1)throw new HttpError('Reload the membership form before continuing.');
 if(action==='start'){
  const offer=await activeAnnualOffer();
  if(form.get('confirm_purchase')!=='yes')throw new HttpError('Review the annual price and manual renewal terms before continuing.');
  const requestId=form.get('request_id'),token=form.get('expected_plan');
  if(typeof requestId!=='string'||!/^[0-9a-f-]{36}$/.test(requestId)||typeof token!=='string'||token!==offer.token)throw new HttpError('The annual price changed. Review the membership offer.',409);
  const order=await prepareSafepayOrder(await createBillingOrder(user.userId,requestId,'safepay','live',token),offer.config);
  return formSuccess(request,'/membership/checkout?id='+encodeURIComponent(order.id));
 }
 if(action==='check'||action==='resume'){
  const id=form.get('order_id');if(typeof id!=='string'||!id||id.length>180)throw new HttpError('Choose your saved payment order.');
  const order=await row<BillingOrder>("SELECT * FROM billing_orders WHERE id=? AND user_id=? AND provider='safepay' AND environment='live'",id,user.userId);
  if(!order)throw new HttpError('Payment order not found.',404);
  if(action==='resume'){
   if(form.get('confirm_purchase')!=='yes')throw new HttpError('Review the saved annual price and manual renewal terms before retrying.');
   if(order.status!=='pending')throw new HttpError('This order cannot be prepared again. Review its saved status.',409);
   const offer=await activeAnnualOffer();
   if(form.get('expected_plan')!==offer.token||offer.plan.amountMinor!==order.amount_minor||offer.plan.currency!==order.currency)throw new HttpError('The approved annual offer changed. Contact support about this saved order.',409);
   await prepareSafepayOrder(order,offer.config);
   return formSuccess(request,'/membership/checkout?id='+encodeURIComponent(order.id)+'&notice=prepared');
  }
  const result=await reconcileSafepayOrder(order);
  return formSuccess(request,'/membership/checkout?id='+encodeURIComponent(order.id)+'&notice=checked',{confirmed:result.confirmed});
 }
 throw new HttpError('Choose a membership action.');
}catch(error){return formError(request,error,'/membership')}}
