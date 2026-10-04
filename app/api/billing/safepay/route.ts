import { handleSafepayEvent } from '@/lib/server/safepay';
import { responseError } from '@/lib/server/authorization';
export async function POST(request:Request){try{
 // Server-to-server authentication is the provider HMAC, not a browser session
 // or Origin header. Private hosting dispatch still applies before this route.
 return Response.json(await handleSafepayEvent(request),{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return responseError(error)}}
