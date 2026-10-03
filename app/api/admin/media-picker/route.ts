import { adminRequest,HttpError,responseError } from '@/lib/server/authorization';
import { mediaPickerFilters } from '@/lib/media-picker';
import { searchMedia } from '@/lib/server/media-picker';
export async function GET(request:Request) {
 try {
  await adminRequest(request);
  const params=new URL(request.url).searchParams,query=Object.fromEntries([...new Set(params.keys())].map(key=>[key,params.getAll(key).length===1?params.get(key)!:params.getAll(key)]));
  const filters=mediaPickerFilters(query);if(!filters)throw new HttpError('Choose video, poster or subtitles.');
  return Response.json(await searchMedia(filters),{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){const result=responseError(error);result.headers.set('Cache-Control','private, no-store');return result;}
}
