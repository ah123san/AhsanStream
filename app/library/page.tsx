import Header from '@/components/stream/header';
import { Card, Footer } from '@/components/stream/shared';
import ContinueWatching, { availableProgress } from '@/components/stream/continue';
import AccountWorkspace from '@/components/account/workspace';
import AuthCard from '@/components/account/auth';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { translator } from '@/lib/i18n';
import { recentProgress } from '@/lib/server/viewer';
import type { Query } from '@/lib/browse';
import { libraryPageSize, libraryUrl, readLibraryState } from '@/lib/library';
import { savedCollectionPage } from '@/lib/server/catalog-collections';
import { historyTitles } from '@/lib/server/catalog-views';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My list' };

export default async function Library({ searchParams }: { searchParams: Promise<Query> }) {
 const user = await getChatGPTUser();
 if (!user) return <><Header active="library"/><AuthCard returnTo="/library"/><Footer/></>;
 const [preferences, query] = await Promise.all([getPreferences(user), searchParams]);
 const state = readLibraryState(query), t = translator(preferences.language), ur = preferences.language === 'ur-Latn';
 const [saved, recent] = await Promise.all([
  savedCollectionPage(user.userId, state),
  preferences.historyEnabled && preferences.rememberProgress ? recentProgress(user.userId) : []
 ]);
 const catalog = await historyTitles(recent), progress = availableProgress(catalog, recent), current = { ...state, page: saved.page }, returnPath = libraryUrl(current), filtered = !!state.q || state.type !== 'all';
 const summary = saved.total
  ? (ur ? 'Titles ' : 'Showing ') + ((saved.page - 1) * libraryPageSize + 1) + '–' + Math.min(saved.page * libraryPageSize, saved.total) + ' / ' + saved.total + (filtered ? (ur ? ' miley hain' : ' matching titles') : '')
  : ur ? 'Koi matching title nahi' : 'No matching titles';

 return <><Header active="library"/><main id="main-content" className="account-page library-page">
  <div className="page-heading library-heading"><div><span className="eyebrow">{t('accountTitle')}</span><h1>{t('myList')}</h1></div><a className="button secondary" href="/">{t('browse')}</a></div>
  <p className="library-intro muted">{ur ? 'Aap ki saved movies aur series, ek jagah.' : 'Your saved movies and series, all in one place.'}</p>
  <AccountWorkspace active="library" language={preferences.language}>
  {preferences.historyEnabled && preferences.rememberProgress && <section className="continue-section">
   <div className="section-heading"><h2>{t('continueWatching')}</h2><a href="/profile/history">{t('viewAll')}</a></div>
   {progress.length ? <ContinueWatching catalog={catalog} progress={progress}/> : <p className="muted">{t('continueEmpty')}</p>}
  </section>}
  <section aria-labelledby="saved-titles-heading">
   <h2 id="saved-titles-heading">{t('savedTitles')} <span className="muted">{saved.savedTotal}</span></h2>
   <form className="library-toolbar" action="/library" method="get" role="search" aria-label={ur ? 'Meri list mein dhoondein' : 'Search your saved list'}>
    <label htmlFor="library-search"><span>{ur ? 'Title dhoondein' : 'Search by title'}</span><input id="library-search" type="search" name="q" defaultValue={state.q} maxLength={200} placeholder={ur ? 'Movie ya series ka naam' : 'Movie or series name'}/></label>
    <label htmlFor="library-type"><span>{ur ? 'Kya dekhna hai' : 'Title type'}</span><select id="library-type" name="type" defaultValue={state.type}><option value="all">{ur ? 'Movies aur series' : 'Movies & series'}</option><option value="movie">{t('movies')}</option><option value="series">{t('series')}</option></select></label>
    <label htmlFor="library-sort"><span>{t('sort')}</span><select id="library-sort" name="sort" defaultValue={state.sort}><option value="saved">{ur ? 'Naye saved titles pehle' : 'Recently saved'}</option><option value="az">{t('az')}</option><option value="year">{ur ? 'Naye saal pehle' : 'Newest release year'}</option></select></label>
    <button className="button primary" type="submit">{t('apply')}</button>
   </form>
   <div className="library-results-summary">
    <p role="status">{summary}{state.q && <> · “{state.q}”</>}</p>
    {(filtered || state.sort !== 'saved') && <a className="text-button" href="/library">{ur ? 'Filters saaf karein' : 'Clear filters'}</a>}
   </div>
   {saved.films.length ? <div className="catalog-grid saved-grid">{saved.films.map(film => <div key={film.id}>
    <Card film={film} language={preferences.language}/>
    <form action="/api/library" method="post" data-api-form data-form-operation="remove-list">
     <input type="hidden" name="title_id" value={film.id}/><input type="hidden" name="action" value="remove"/><input type="hidden" name="return_to" value={returnPath}/>
     <p data-form-feedback role="status" tabIndex={-1} hidden/><button className="text-button" type="submit" aria-label={t('removeList') + ': ' + film.title}>{t('removeList')}</button>
    </form>
   </div>)}</div> : <div className="empty-state">
    <h2>{saved.savedTotal ? (ur ? 'Is filter mein koi title nahi' : 'No titles match these filters') : t('emptyList')}</h2>
    <p>{saved.savedTotal ? (ur ? 'Doosra naam ya type chunein, ya filters saaf karein.' : 'Try another title name or type, or clear the filters.') : t('saveHint')}</p>
    <a className="button primary" href={saved.savedTotal ? '/library' : '/'}>{saved.savedTotal ? (ur ? 'Poori list dekhein' : 'View all saved titles') : t('browseAll')}</a>
   </div>}
   {saved.pages > 1 && <nav className="pagination" aria-label={ur ? 'Meri list ke pages' : 'Saved list pages'}>
    {saved.page > 1 && <a className="button secondary" href={libraryUrl(current, { page: saved.page - 1 })}>{ur ? 'Pichla page' : 'Previous'}</a>}
    <span>Page {saved.page} / {saved.pages}</span>
    {saved.page < saved.pages && <a className="button secondary" href={libraryUrl(current, { page: saved.page + 1 })}>{ur ? 'Agla page' : 'Next'}</a>}
   </nav>}
  </section>
 </AccountWorkspace></main><Footer/></>;
}
