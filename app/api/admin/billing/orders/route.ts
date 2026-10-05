import { adminRequest,HttpError } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { formSuccess,formError } from '@/lib/server/forms';
import { ownerBillingOrder,recordBillingReview } from '@/lib/server/billing-orders';
import { reconcileSafepayOrder } from '@/lib/server/safepay';
import { billingOrderReturn } from '@/lib/billing-admin';
import { requireWriteAccess } from '@/lib/server/write-access';
export async function POST(request:Request){try{
 const owner=await adminRequest(request,'owner'),form=await readForm(request),action=form.get('action');
 await requireWriteAccess(owner,'owner');
 const allowed=action==='check'?['action','order_id','return_to']:action==='review'?['action','order_id','event_id','expected_event','note','confirm_review','return_to']:[];
 for(const key of form.keys())if(!allowed.includes(key)||form.getAll(key).length!==1)throw new HttpError('Reload the payment review before continuing.');
 const id=form.get('order_id');if(typeof id!=='string'||!id||id.length>180)throw new HttpError('Choose a saved payment order.');
 const order=await ownerBillingOrder(id);if(!order)throw new HttpError('Payment order not found.',404);
 const path=billingOrderReturn(form.get('return_to'),id),notice=(value:string)=>path+(path.includes('?')?'&':'?')+'notice='+value;
 if(action==='check'){await requireWriteAccess(owner,'owner');const result=await reconcileSafepayOrder(order);return formSuccess(request,notice('checked'),{confirmed:result.confirmed});}
 if(action==='review'){
  if(form.get('confirm_review')!=='yes')throw new HttpError('Confirm that you reviewed this event without changing payment or access.');
  const eventId=form.get('event_id'),expected=form.get('expected_event'),note=form.get('note');
  if(typeof eventId!=='string'||typeof expected!=='string'||typeof note!=='string')throw new HttpError('Review the event and enter a note.');
  const saved=await recordBillingReview(owner,id,eventId,expected,note);
  return formSuccess(request,notice('reviewed'),saved);
 }
 throw new HttpError('Choose a payment review action.');
}catch(error){return formError(request,error,'/admin/billing/orders')}}
