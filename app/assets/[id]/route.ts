import { getChatGPTUser } from '@/app/chatgpt-auth';
import { responseError } from '@/lib/server/authorization';
import { getAccess } from '@/lib/server/access';
import { siteSettings } from '@/lib/server/site-settings';
import { row, bucket } from '@/lib/server/storage';
import { AssetRow } from '@/lib/server/upload';
import { byteRange } from '@/lib/server/ranges';
import { mediaUse } from '@/lib/server/media-use';
import { viewingAccess } from '@/lib/server/viewing-access';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return serve(request,(await params).id,false)}
export async function HEAD(request:Request,{params}:{params:Promise<{id:string}>}){return serve(request,(await params).id,true)}
async function serve(request:Request,id:string,head:boolean){try{
 const asset=await row<AssetRow>("SELECT * FROM assets WHERE id=? AND status='ready'",id);if(!asset)return new Response('File not found',{status:404,headers:{'Cache-Control':'private, no-store'}});
 const visible=await row<{id:string}>(`SELECT id FROM assets a WHERE a.id=? AND ${mediaUse('a.id',true)} LIMIT 1`,id);
 const user=await getChatGPTUser(),access=user?await getAccess(user):null;
 if(!visible&&!access?.catalog)return new Response('File not found',{status:404,headers:{'Cache-Control':'private, no-store'}});
 if(asset.kind!=='poster'&&access?.status==='suspended')return new Response('Account access is suspended',{status:403,headers:{'Cache-Control':'no-store'}});
 if(asset.kind!=='poster'&&(await siteSettings()).playbackPaused&&!access?.staff)return new Response('Playback is temporarily paused',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'300'}});
 let paidDelivery=false;
 if(asset.kind!=='poster'){
  const entitlement=await viewingAccess(user,access);paidDelivery=entitlement.mode==='paid';
  if(!entitlement.allowed)return new Response('A current membership is required. Open Membership for details.',{status:user?403:401,headers:{'Cache-Control':'private, no-store'}});
 }
 const meta=await bucket().head(asset.object_key);if(!meta)return new Response('File not found',{status:404,headers:{'Cache-Control':'private, no-store'}});
 const headers=new Headers({'Content-Type':asset.content_type,'Accept-Ranges':'bytes','ETag':meta.httpEtag,'Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'});
 if(!visible||paidDelivery)headers.set('Cache-Control','private, no-store');
 if(new URL(request.url).searchParams.get('download')==='1'){
  headers.set('Cache-Control','private, no-store');
  if(!access?.owner)return new Response('Owner access required',{status:403,headers:{'Cache-Control':'no-store'}});
  const extensions:Record<string,string>={'video/mp4':'.mp4','image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','text/vtt':'.vtt'};
  const name=asset.name.replace(/[^a-zA-Z0-9_. -]/g,'_'),dot=name.lastIndexOf('.'),extension=dot>=0?name.slice(dot).slice(0,12):extensions[asset.content_type]||'',stem=dot>=0?name.slice(0,dot):name,fileId=asset.id.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,80);
  // Keep duplicate original names distinct and preserve the file extension.
  const filename=`${fileId}-${stem.slice(0,180-fileId.length-1-extension.length)}${extension}`;
  headers.set('Content-Disposition',`attachment; filename="${filename}"`);
 }
 const ifRange=request.headers.get('if-range');const range=byteRange(ifRange&&ifRange!==meta.httpEtag?null:request.headers.get('range'),meta.size);if(range==='invalid'){headers.set('Content-Range',`bytes */${meta.size}`);return new Response(null,{status:416,headers});}
 if(!range&&request.headers.get('if-none-match')===meta.httpEtag)return new Response(null,{status:304,headers});
 headers.set('Content-Length',String(range?range.length:meta.size));if(range)headers.set('Content-Range',`bytes ${range.offset}-${range.offset+range.length-1}/${meta.size}`);
 if(head)return new Response(null,{status:range?206:200,headers});
 const object=await bucket().get(asset.object_key,range?{range}:undefined);if(!object||!('body' in object))return new Response('File not found',{status:404,headers:{'Cache-Control':'private, no-store'}});return new Response(object.body,{status:range?206:200,headers});
}catch(e){return responseError(e)}}
