import { getChatGPTUser } from '@/app/chatgpt-auth';
import { responseError } from '@/lib/server/authorization';
import { getAccess } from '@/lib/server/access';
import { siteSettings } from '@/lib/server/site-settings';
import { row, bucket } from '@/lib/server/storage';
import type { AssetRow } from '@/lib/server/upload';
import { deliverMedia,mediaFailure } from '@/lib/server/media-delivery';
import { mediaUse } from '@/lib/server/media-use';
import { viewingAccess } from '@/lib/server/viewing-access';
import { clientSessionUser } from '@/lib/server/client-sessions';
import { clientOrigin,clientResponse } from '@/lib/server/client-cors';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return wrap(request,(await params).id,false)}
export async function HEAD(request:Request,{params}:{params:Promise<{id:string}>}){return wrap(request,(await params).id,true)}
async function wrap(request:Request,id:string,head:boolean){if(!request.headers.has('authorization'))return serve(request,id,head);try{clientOrigin(request);return clientResponse(request,await serve(request,id,head));}catch(e){return clientResponse(request,responseError(e));}}
export async function OPTIONS(request:Request){try{clientOrigin(request);return clientResponse(request,new Response(null,{status:204}));}catch(e){return responseError(e);}}
async function serve(request:Request,id:string,head:boolean){try{
 const asset=await row<AssetRow>("SELECT * FROM assets WHERE id=? AND status='ready'",id);if(!asset)return mediaFailure('File not found',404,head,'unavailable');
 const visible=await row<{id:string}>(`SELECT id FROM assets a WHERE a.id=? AND ${mediaUse('a.id',true)} LIMIT 1`,id);
 const user=request.headers.has('authorization')?await clientSessionUser(request):await getChatGPTUser(),access=user?await getAccess(user):null;
 if(!visible&&!access?.catalog)return mediaFailure('File not found',404,head,'unavailable');
 if(asset.kind!=='poster'&&access?.status==='suspended')return mediaFailure('Account access is suspended',403,head,'restricted');
 if(asset.kind!=='poster'&&(await siteSettings()).playbackPaused&&!access?.staff)return mediaFailure('Playback is temporarily paused',503,head,'paused','300');
 let paidDelivery=false;
 if(asset.kind!=='poster'){
  const entitlement=await viewingAccess(user,access);paidDelivery=entitlement.mode==='paid';
  if(!entitlement.allowed)return mediaFailure('A current membership is required. Open Membership for details.',user?403:401,head,user?'membership':'signed-out');
 }
 const download=new URL(request.url).searchParams.get('download')==='1';
 if(download){
  if(!access?.owner)return mediaFailure('Owner access required',403,head,'restricted');
 }
 return await deliverMedia(request,asset,bucket(),{head,visible:!!visible,download,paid:paidDelivery});
}catch(e){const response=responseError(e);response.headers.set('X-Stream-Media-Error','storage-unavailable');return head?new Response(null,{status:response.status,headers:response.headers}):response}}
