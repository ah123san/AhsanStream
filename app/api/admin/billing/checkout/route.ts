import { adminRequest,HttpError } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { formSuccess,formError } from '@/lib/server/forms';
import { safepayConfig } from '@/lib/server/billing-config';
import { createBillingOrder,type BillingOrder } from '@/lib/server/billing-ledger';
import { prepareSafepayOrder,reconcileSafepayOrder } from '@/lib/server/safepay';
import { row } from '@/lib/server/storage';
export async function POST(request:Request){try{
 const owner=await adminRequest(request,'owner'),form=await readForm(request),config=safepayConfig();
 if(config.environment!=='sandbox')throw new HttpError('This control is only for sandbox tests.',409);
 const action=form.get('action'),allowed=action==='start'?['action','request_id','expected_plan','confirm_sandbox']:['action','order_id'];
 for(const key of form.keys())if(!allowed.includes(key)||form.getAll(key).length!==1)throw new HttpError('Reload the sandbox form before continuing.');
 if(action==='start'){
  if(form.get('confirm_sandbox')!=='yes')throw new HttpError('Confirm that this is a sandbox test with no real payment.');
  const requestId=form.get('request_id'),token=form.get('expected_plan');
  if(typeof requestId!=='string'||!/^[0-9a-f-]{36}$/.test(requestId)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw new HttpError('Reload the sandbox form before continuing.');
  const order=await prepareSafepayOrder(await createBillingOrder(owner.userId,requestId,'safepay','sandbox',token),config);
  return formSuccess(request,'/admin/billing/checkout?id='+encodeURIComponent(order.id));
 }
 if(action==='check'){
  const id=form.get('order_id');if(typeof id!=='string'||id.length>180)throw new HttpError('Choose your saved sandbox order.');
  const order=await row<BillingOrder>("SELECT * FROM billing_orders WHERE id=? AND user_id=? AND provider='safepay' AND environment='sandbox'",id,owner.userId);
  if(!order)throw new HttpError('Sandbox order not found.',404);
  const result=await reconcileSafepayOrder(order,config);
  return formSuccess(request,'/admin/billing/checkout?id='+encodeURIComponent(order.id)+'&notice=checked',{confirmed:result.confirmed});
 }
 throw new HttpError('Choose a sandbox action.');
}catch(error){return formError(request,error,'/admin/billing')}}
