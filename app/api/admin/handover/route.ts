import { adminRequest,responseError } from '@/lib/server/authorization';
import { handoverReview } from '@/lib/server/handover';
export async function GET(request:Request){try{
 const owner=await adminRequest(request,'owner'),review=await handoverReview(owner.userId);
 return new Response(JSON.stringify(review,null,2),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="ahsan-stream-handover-${review.generatedAt.slice(0,10)}.json"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return responseError(error)}}
