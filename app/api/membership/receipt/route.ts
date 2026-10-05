import { userRequest,HttpError } from '@/lib/server/authorization';
import { ownPaymentRecord } from '@/lib/server/membership';
import { formError } from '@/lib/server/forms';
export async function GET(request:Request){try{
 const user=await userRequest(request,true),query=new URL(request.url).searchParams;
 if(query.getAll('id').length!==1)throw new HttpError('Choose one payment record.');
 const payment=await ownPaymentRecord(user.userId,query.get('id')!);
 return new Response(JSON.stringify({format:'ahsan-stream-payment-record',version:2,exportedAt:new Date().toISOString(),payment},null,2),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="ahsan-stream-payment-record.json"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return formError(request,error,'/membership',{heading:'Could not download this payment record',guidance:'Return to Membership or contact support if your payment needs a review.'})}}
