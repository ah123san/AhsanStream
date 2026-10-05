import { adminRequest,responseError } from '@/lib/server/authorization';
import { ownerGuideMarkdown } from '@/lib/owner-guide';
export async function GET(request:Request){try{
 await adminRequest(request,'owner');
 return new Response(ownerGuideMarkdown(),{headers:{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':'attachment; filename="ahsan-stream-owner-guide.md"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, OAI-Sites-Authorization'}});
}catch(error){return responseError(error)}}
