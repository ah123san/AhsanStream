import { userRequest } from '@/lib/server/authorization';
import { getAccount } from '@/lib/server/account';
import { accountExportRecords,accountExportContent } from '@/lib/server/account-export';
import { formError } from '@/lib/server/forms';
export async function GET(request:Request){try{
 const user=await userRequest(request,true),[profile,records]=await Promise.all([getAccount(user),accountExportRecords(user.userId)]);
 return new Response(accountExportContent(profile,records),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="ahsan-stream-account.json"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}catch(error){return formError(request,error,'/settings#privacy',{heading:'Could not download your data',guidance:'Return to Settings or contact support for help downloading your account data.'})}}
