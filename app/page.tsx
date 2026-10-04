import { viewingConfigurationSummary } from '@/lib/server/billing-config';
import Header from '@/components/stream/header';
import Catalog from '@/components/stream/catalog';
import { readBrowseState,Query } from '@/lib/browse';
import { collectionPage } from '@/lib/server/catalog-collections';
import { historyTitles } from '@/lib/server/catalog-views';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { recentProgress } from '@/lib/server/viewer';
export const dynamic='force-dynamic';
export default async function Home({searchParams}:{searchParams:Promise<Query>}){
 const [query,user]=await Promise.all([searchParams,getChatGPTUser()]),state=readBrowseState(query),preferences=await getPreferences(user),browsing=!state.q&&state.type==='all'&&state.genre==='All genres';
 const [collection,progress]=await Promise.all([collectionPage(state,preferences.favoriteGenres),user&&browsing&&preferences.historyEnabled&&preferences.rememberProgress?recentProgress(user.userId):[]]),progressCatalog=await historyTitles(progress);
 return <><Header active={state.type} query={state.q}/><Catalog paid={viewingConfigurationSummary()==='paid'} state={state} collection={collection} preferences={preferences} progress={progress} progressCatalog={progressCatalog}/></>;
}
