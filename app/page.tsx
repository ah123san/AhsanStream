import Header from '@/components/stream/header';
import Catalog from '@/components/stream/catalog';
import { readBrowseState,Query } from '@/lib/browse';
import { loadCatalog } from '@/lib/server/catalog';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { recentProgress } from '@/lib/server/viewer';
export const dynamic='force-dynamic';
export default async function Home({searchParams}:{searchParams:Promise<Query>}){
 const state=readBrowseState(await searchParams),user=await getChatGPTUser(),preferences=await getPreferences(user),films=await loadCatalog(),progress=user&&preferences.historyEnabled&&preferences.rememberProgress?await recentProgress(user.userId):[];
 return <><Header active={state.type} query={state.q}/><Catalog state={state} films={films} preferences={preferences} progress={progress}/></>;
}
