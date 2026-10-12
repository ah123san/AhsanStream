import { isViewerApiPath } from '@/clients/shared/protocol';
import { getChatGPTUser, requireChatGPTUser } from '@/app/chatgpt-auth';
import { notFound } from 'next/navigation';
import { getAccess,permits,type Permission } from './access';
import { clientSessionUser } from './client-sessions';
export { INITIAL_OWNER_EMAIL as OWNER_EMAIL } from './access';
export class HttpError extends Error { constructor(message:string,public status=400){super(message);} }
export async function adminPage(path:string,permission:Permission='catalog'){const user=await requireChatGPTUser(path);if(!permits(await getAccess(user),permission))notFound();return user;}
export async function adminRequest(request:Request,permission:Permission='catalog'){sameOrigin(request);const user=await getChatGPTUser();if(!user)throw new HttpError('Sign in to your account.',401);if(!permits(await getAccess(user),permission))throw new HttpError(permission==='owner'?'Owner access required.':'You do not have permission for this action.',403);return user;}
export async function userRequest(request:Request,allowSuspended=false){if(isViewerApiPath(new URL(request.url).pathname)&&request.headers.has('authorization'))return clientSessionUser(request);sameOrigin(request);const user=await getChatGPTUser();if(!user)throw new HttpError('Sign in to save your list and progress.',401);const access=await getAccess(user);if(!allowSuspended&&access.status==='suspended')throw new HttpError('Your website access is suspended. Contact support.',403);return user;}
export function sameOrigin(request:Request){if(request.method==='GET'||request.method==='HEAD')return;const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)throw new HttpError('Please submit this action from the website.',403);}
export function responseError(error:unknown){if(error instanceof HttpError)return Response.json({error:error.message},{status:error.status,headers:{'Cache-Control':'private, no-store'}});console.error('Streaming request failed',error);return Response.json({error:'Storage is temporarily unavailable. Please retry.'},{status:503,headers:{'Cache-Control':'private, no-store'}});}
export const textValue=(form:FormData,key:string,max=200)=>String(form.get(key)||'').trim().slice(0,max);
export function safeMediaUrl(value:string){if(!value)return '';if(/^\/(media|assets)\/[a-zA-Z0-9_.-]+$/.test(value))return value;let url:URL;try{url=new URL(value)}catch{throw new HttpError('Use a valid HTTPS media URL.')}if(url.protocol!=='https:'||url.username||url.password)throw new HttpError('Use a public HTTPS media URL.');return url.href;}
