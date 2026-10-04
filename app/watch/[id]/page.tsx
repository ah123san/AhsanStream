import { notFound,redirect } from 'next/navigation';
import { getAccess } from '@/lib/server/access';
import { siteSettings } from '@/lib/server/site-settings';
import { getTitleSummary } from '@/lib/server/catalog';
import { seriesWindow } from '@/lib/server/episode-view';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { titleProgress } from '@/lib/server/viewer';
import Header from '@/components/stream/header';
import Player from '@/components/stream/player';
import { Query } from '@/lib/browse';
import { viewingAccess } from '@/lib/server/viewing-access';
export const dynamic='force-dynamic';
async function watchContext(id:string){
 const user=await getChatGPTUser(),access=user?await getAccess(user):null;
 // Deny suspended viewing before fetching episodes, preferences or watch history.
 if(access?.status==='suspended')redirect('/account-restricted');
 return {user,access,film:await getTitleSummary(id,!!access?.catalog)};
}
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const film=await getTitleSummary((await params).id);return {title:film?`Watch ${film.title}`:'Video preview'};}
export default async function WatchPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}){
 const {film,user,access}=await watchContext((await params).id);if(!film)notFound();
 let permitted=false,paid=false;try{const entitlement=await viewingAccess(user,access,{sample:!!film.sample});permitted=entitlement.allowed;paid=entitlement.mode==='paid'&&!film.sample;}catch{redirect('/membership?notice=unavailable');}
 if(!permitted)redirect('/membership?notice=required');
 const query=await searchParams,episodeId=typeof query.episode==='string'?query.episode:undefined;if(episodeId&&film.type!=='series')notFound();
 const series=await seriesWindow(film,query,episodeId,true);if(film.type==='series'&&!series)notFound();
 const episode=series?.current,preferences=await getPreferences(user),progress=film.status!=='draft'&&user&&preferences.historyEnabled&&preferences.rememberProgress?await titleProgress(user.userId,film.id,episode?.id||''):null;
 if((await siteSettings()).playbackPaused&&!access?.staff)redirect('/playback-paused');
 return <><Header active={film.type}/><Player paid={paid} film={film} episodeId={episode?.id} signedIn={!!user} resumeAt={progress&&progress.position<progress.duration-10?progress.position:0} preferences={preferences} automaticNext={preferences.autoNext&&query.continue==='1'} query={query} series={series}/></>;
}
