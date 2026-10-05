import { readJson } from '@/lib/server/request-body';
import { userRequest,HttpError,responseError } from '@/lib/server/authorization';
import { saveWatchProgress } from '@/lib/server/account-writes';
import { getTitleSummary,titleEpisode } from '@/lib/server/catalog';
export async function POST(request:Request){try{
 const user=await userRequest(request),data=await readJson(request) as {titleId?:string;episodeId?:string;position?:number;duration?:number};
 const titleId=String(data.titleId||''),episodeId=String(data.episodeId||''),film=await getTitleSummary(titleId);
 if(!film)throw new HttpError('Title not available.',404);
 if(film.type==='series'&&!await titleEpisode(film,episodeId)||film.type==='movie'&&episodeId)throw new HttpError('Episode not available.',404);
 const duration=Math.round(Number(data.duration)),position=Math.round(Number(data.position));
 if(!Number.isFinite(duration)||duration<1||duration>86400||!Number.isFinite(position)||position<0||position>duration+2)throw new HttpError('Invalid watch progress.');
 return Response.json(await saveWatchProgress(user,titleId,episodeId,position,duration),{headers:{'Cache-Control':'no-store'}});
}catch(e){return responseError(e)}}
