import Header from '@/components/stream/header';
import { Card,Footer } from '@/components/stream/shared';
import ContinueWatching,{availableProgress} from '@/components/stream/continue';
import AccountNav from '@/components/account/nav';
import AuthCard from '@/components/account/auth';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { translator } from '@/lib/i18n';
import { loadCatalog } from '@/lib/server/catalog';
import { rows } from '@/lib/server/storage';
import { recentProgress } from '@/lib/server/viewer';
export const dynamic='force-dynamic';
export const metadata={title:'My list'};
export default async function Library(){
 const user=await getChatGPTUser();if(!user)return <><Header active="library"/><AuthCard returnTo="/library"/><Footer/></>;
 const preferences=await getPreferences(user),t=translator(preferences.language),catalog=await loadCatalog(),saved=await rows<{title_id:string}>('SELECT title_id FROM library_items WHERE user_id=? ORDER BY created_at DESC',user.userId),films=saved.map(s=>catalog.find(f=>f.id===s.title_id)).filter(f=>!!f),progress=preferences.historyEnabled&&preferences.rememberProgress?availableProgress(catalog,await recentProgress(user.userId)):[];
 return <><Header active="library"/><main id="main-content" className="library-page"><div className="section-heading"><h1>{t('myList')}</h1><a className="button secondary" href="/">{t('browse')}</a></div><AccountNav active="library" language={preferences.language}/>{preferences.historyEnabled&&preferences.rememberProgress&&<section className="continue-section"><h2>{t('continueWatching')}</h2>{progress.length?<ContinueWatching catalog={catalog} progress={progress}/>:<p className="muted">{t('continueEmpty')}</p>}</section>}<h2>{t('savedTitles')} <span className="muted">{films.length}</span></h2>{films.length?<div className="catalog-grid saved-grid">{films.map(f=><div key={f.id}><Card film={f} language={preferences.language}/><form action="/api/library" method="post" data-api-form><input type="hidden" name="title_id" value={f.id}/><input type="hidden" name="action" value="remove"/><input type="hidden" name="return_to" value="/library"/><p data-form-feedback role="status" tabIndex={-1} hidden/><button className="text-button" type="submit">{t('removeList')}</button></form></div>)}</div>:<div className="empty-state"><h2>{t('emptyList')}</h2><p>{t('saveHint')}</p><a className="button primary" href="/">{t('browseAll')}</a></div>}</main><Footer/></>;
}
