import { userRequest,HttpError,responseError } from '@/lib/server/authorization';
import { ownMembership } from '@/lib/server/membership';
import { billingPage } from '@/lib/billing';
export async function GET(request:Request){try{
 const user=await userRequest(request,true),params=new URL(request.url).searchParams;
 if(params.getAll('page').length>1)throw new HttpError('Choose one payment-history page.');
 let page:number;try{page=billingPage(params.get('page')??undefined);}catch(error){throw new HttpError((error as Error).message);}
 return Response.json(await ownMembership(user.userId,page),{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return responseError(error)}}
