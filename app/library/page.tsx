import Header from '@/components/stream/header';
import { Card,Footer } from '@/components/stream/shared';
import ContinueWatching,{availableProgress} from '@/components/stream/continue';
import AccountNav from '@/components/account/nav';
import AuthCard from '@/components/account/auth';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { translator } from '@/lib/i18n';
import { recentProgress } from '@/lib/server/viewer';
import { readBrowseState, type Query } from '@/lib/browse';
import { savedCollectionPage } from '@/lib/server/catalog-collections';
import { historyTitles } from '@/lib/server/catalog-views';
export const dynamic='force-dynamic';
export const metadata={title:'My list'};
export default async function Library({searchParams}:{searchParams:Promise<Query>}){
 const user=await getChatGPTUser();if(!user)return <><Header active="library"/><AuthCard returnTo="/library"/><Footer/></>;
 const [preferences,query]=await Promise.all([getPreferences(user),searchParams]),t=translator(preferences.language),requested=readBrowseState(query).page||1,[saved,recent]=await Promise.all([savedCollectionPage(user.userId,requested),preferences.historyEnabled&&preferences.rememberProgress?recentProgress(user.userId):[]]),catalog=await historyTitles(recent),progress=availableProgress(catalog,recent),films=saved.films,returnPath=saved.page>1?`/library?page=${saved.page}`:'/library',ur=preferences.language==='ur-Latn';
 return <><Header active="library"/><main id="main-content" className="library-page"><div className="section-heading"><h1>{t('myList')}</h1><a className="button secondary" href="/">{t('browse')}</a></div><AccountNav active="library" language={preferences.language}/>{preferences.historyEnabled&&preferences.rememberProgress&&<section className="continue-section"><h2>{t('continueWatching')}</h2>{progress.length?<ContinueWatching catalog={catalog} progress={progress}/>:<p className="muted">{t('continueEmpty')}</p>}</section>}<h2>{t('savedTitles')} <span className="muted">{saved.total}</span></h2>{films.length?<div className="catalog-grid saved-grid">{films.map(f=><div key={f.id}><Card film={f} language={preferences.language}/><form action="/api/library" method="post" data-api-form><input type="hidden" name="title_id" value={f.id}/><input type="hidden" name="action" value="remove"/><input type="hidden" name="return_to" value={returnPath}/><p data-form-feedback role="status" tabIndex={-1} hidden/><button className="text-button" type="submit">{t('removeList')}</button></form></div>)}</div>:<div className="empty-state"><h2>{t('emptyList')}</h2><p>{t('saveHint')}</p><a className="button primary" href="/">{t('browseAll')}</a></div>}{saved.pages>1&&<nav className="pagination" aria-label={ur?'Meri list ke pages':'Saved list pages'}>{saved.page>1&&<a className="button secondary" href={`/library?page=${saved.page-1}`}>{ur?'Pichla page':'Previous'}</a>}<span>{ur?'Page':'Page'} {saved.page} / {saved.pages}</span>{saved.page<saved.pages&&<a className="button secondary" href={`/library?page=${saved.page+1}`}>{ur?'Agla page':'Next'}</a>}</nav>}</main><Footer/></>;
}
