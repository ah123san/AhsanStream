import { notFound,redirect } from 'next/navigation';
import { getAccess } from '@/lib/server/access';
import { siteSettings } from '@/lib/server/site-settings';
import { getTitle } from '@/lib/server/catalog';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { titleProgress } from '@/lib/server/viewer';
import Header from '@/components/stream/header';
import Player from '@/components/stream/player';
import { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const f=await getTitle((await params).id);return {title:f?`Watch ${f.title}`:'Title not found'};}
export default async function WatchPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}){
 const film=await getTitle((await params).id);if(!film)notFound();const query=await searchParams,episodeId=typeof query.episode==='string'?query.episode:undefined;if(episodeId&&!film.episodes?.some(e=>e.id===episodeId))notFound();
 const episode=film.episodes?.find(e=>e.id===episodeId)||film.episodes?.[0],user=await getChatGPTUser(),preferences=await getPreferences(user),progress=user&&preferences.historyEnabled&&preferences.rememberProgress?await titleProgress(user.userId,film.id,episode?.id||''):null;
 const access=user?await getAccess(user):null;if(access?.status==='suspended')redirect('/account-restricted');if((await siteSettings()).playbackPaused&&!access?.staff)redirect('/playback-paused');
 return <><Header active={film.type}/><Player film={film} episodeId={episode?.id} signedIn={!!user} resumeAt={progress&&progress.position<progress.duration-10?progress.position:0} preferences={preferences} automaticNext={preferences.autoNext&&query.continue==='1'}/></>;
}
