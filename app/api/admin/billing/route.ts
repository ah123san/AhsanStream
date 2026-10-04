import { adminRequest } from '@/lib/server/authorization';
import { readForm } from '@/lib/server/request-body';
import { saveAnnualPlan } from '@/lib/server/billing-plan';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{
 const owner=await adminRequest(request,'owner'),form=await readForm(request),saved=await saveAnnualPlan(owner,form);
 return formSuccess(request,'/admin/billing?notice=saved',{changed:saved.changed});
}catch(error){return formError(request,error,'/admin/billing')}}
