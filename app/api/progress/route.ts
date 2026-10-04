import { readJson } from '@/lib/server/request-body';
import { userRequest,HttpError,responseError } from '@/lib/server/authorization';
import { database,now } from '@/lib/server/storage';
import { getPreferences } from '@/lib/server/account';
import { getTitleSummary,titleEpisode } from '@/lib/server/catalog';
export async function POST(request:Request){try{
 const user=await userRequest(request),data=await readJson(request) as {titleId?:string;episodeId?:string;position?:number;duration?:number};
 const titleId=String(data.titleId||''),episodeId=String(data.episodeId||''),film=await getTitleSummary(titleId);
 if(!film)throw new HttpError('Title not available.',404);
 if(film.type==='series'&&!await titleEpisode(film,episodeId)||film.type==='movie'&&episodeId)throw new HttpError('Episode not available.',404);
 const duration=Math.round(Number(data.duration)),position=Math.round(Number(data.position));
 if(!Number.isFinite(duration)||duration<1||duration>86400||!Number.isFinite(position)||position<0||position>duration+2)throw new HttpError('Invalid watch progress.');
 if(!(await getPreferences(user)).historyEnabled)return Response.json({saved:false,disabled:true},{headers:{'Cache-Control':'no-store'}});
 await database().prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id,title_id,episode_id) DO UPDATE SET position=excluded.position,duration=excluded.duration,updated_at=excluded.updated_at').bind(user.userId,titleId,episodeId,Math.min(position,duration),duration,now()).run();
 return Response.json({saved:true},{headers:{'Cache-Control':'no-store'}});
}catch(e){return responseError(e)}}
