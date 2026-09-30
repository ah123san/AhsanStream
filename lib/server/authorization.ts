import { getChatGPTUser, requireChatGPTUser } from '@/app/chatgpt-auth';
import { notFound } from 'next/navigation';
// Owner email is verified from this Site's access metadata. User records use the stable platform userId.
export const OWNER_EMAIL='ahsanhameed451@gmail.com';
export class HttpError extends Error { constructor(message:string,public status=400){super(message);} }
export async function adminPage(path:string){const user=await requireChatGPTUser(path);if(user.email.toLowerCase()!==OWNER_EMAIL)notFound();return user;}
export async function adminRequest(request:Request){sameOrigin(request);const user=await getChatGPTUser();if(!user)throw new HttpError('Sign in to your owner account.',401);if(user.email.toLowerCase()!==OWNER_EMAIL)throw new HttpError('Owner access required.',403);return user;}
export async function userRequest(request:Request){sameOrigin(request);const user=await getChatGPTUser();if(!user)throw new HttpError('Sign in to save your list and progress.',401);return user;}
export function sameOrigin(request:Request){if(request.method==='GET'||request.method==='HEAD')return;const origin=request.headers.get('origin');if(!origin||origin!==new URL(request.url).origin)throw new HttpError('Please submit this action from the website.',403);}
export function responseError(error:unknown){if(error instanceof HttpError)return Response.json({error:error.message},{status:error.status});console.error('Streaming request failed',error);return Response.json({error:'Storage is temporarily unavailable. Please retry.'},{status:503});}
export const textValue=(form:FormData,key:string,max=200)=>String(form.get(key)||'').trim().slice(0,max);
export function safeMediaUrl(value:string){if(!value)return '';if(/^\/(media|assets)\/[a-zA-Z0-9_.-]+$/.test(value))return value;let url:URL;try{url=new URL(value)}catch{throw new HttpError('Use a valid HTTPS media URL.')}if(url.protocol!=='https:'||url.username||url.password)throw new HttpError('Use a public HTTPS media URL.');return url.href;}
