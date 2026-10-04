import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import AccountWorkspace from '@/components/account/workspace';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { getTitleSummary, titleEpisode } from '@/lib/server/catalog';
import { categories, statusLabel } from '@/lib/server/support';
import { viewerSupportList } from '@/lib/server/support-list';
import { readSupportList, supportListUrl } from '@/lib/support-list';
import { replyPageUrl } from '@/lib/support-thread';
import { Field, FormFeedback } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import type { Query } from '@/lib/browse';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Contact support', robots: { index: false } };

export default async function Support({ searchParams }: { searchParams: Promise<Query> }) {
 const [user, query] = await Promise.all([getChatGPTUser(), searchParams]);
 if (!user) return <><Header active="none"/><AuthCard returnTo="/support"/><Footer/></>;
 const state = readSupportList(query);
 const reportContext = async () => {
  const title = typeof query.title === 'string' && query.title.length <= 80 ? await getTitleSummary(query.title) : undefined;
  const episode = title && typeof query.episode === 'string' && query.episode.length <= 80 ? await titleEpisode(title, query.episode) : undefined;
  return { title, episode };
 };
 const [prefs, { title, episode }, window] = await Promise.all([getPreferences(user), reportContext(), viewerSupportList(user.userId, state)]);
 const ur = prefs.language === 'ur-Latn', context = { title: title?.id, episode: episode?.id }, returnTo = supportListUrl(state, window.page, context);
 const clearUrl = supportListUrl({ q: '', status: '', page: 1 }, 1, context);
 const categoryLabel = (category: string) => category === 'playback' ? (ur ? 'Video aur playback' : 'Video & playback') : category === 'account' ? (ur ? 'Account aur access' : 'Account & access') : category === 'suggestion' ? (ur ? 'Tajweez' : 'Suggestion') : (ur ? 'Doosra masla' : 'Other');

 return <><Header active="none"/><main id="main-content" className="account-page support-page">
  <div className="page-heading"><span className="eyebrow">{ur ? 'MADAD AUR FEEDBACK' : 'HELP & FEEDBACK'}</span><h1>{ur ? 'Support se rabta karein' : 'Contact support'}</h1><p>{ur ? 'Video ka masla batayein ya apne account ke liye madad maangein. Jawab yahin milega.' : 'Report a video problem or ask about your account. Replies appear here.'}</p></div>
  <AccountWorkspace active="support" language={prefs.language}><div className="support-layout">
   <section className="panel" aria-labelledby="new-request-heading">
    <h2 id="new-request-heading">{ur ? 'Nayi request' : 'New request'}</h2>
    {title && <p className="notice">{title.title}{episode ? ' · ' + episode.title : ''}</p>}
    <form action="/api/support" method="post" data-api-form data-form-operation="send-support">
     <FormFeedback/><input type="hidden" name="request_id" value={crypto.randomUUID()}/><input type="hidden" name="return_to" value={returnTo}/>
     {title && <input type="hidden" name="title_id" value={title.id}/>} {episode && <input type="hidden" name="episode_id" value={episode.id}/>}
     <Field label={ur ? 'Kis cheez ki madad chahiye?' : 'What do you need help with?'}><NativeSelect name="category" defaultValue={title ? 'playback' : 'account'}>{categories.map(category => <option key={category} value={category}>{categoryLabel(category)}</option>)}</NativeSelect></Field>
     <Field label={ur ? 'Mukhtasar title' : 'Subject'}><Input name="subject" required maxLength={120} defaultValue={title ? title.title + ': playback issue' : ''}/></Field>
     <Field label={ur ? 'Masla samjhayein' : 'Describe the problem'} hint={ur ? 'Device, browser aur error batayein. Password ya OTP mat likhein.' : 'Include your device, browser and the error you see. Keep passwords and OTPs private.'}><Textarea name="message" required minLength={5} maxLength={2000} rows={6}/></Field>
     <button className="button primary" type="submit">{ur ? 'Request bhejein' : 'Send request'}</button>
    </form>
   </section>
   <section className="panel" aria-labelledby="own-requests-heading">
    <h2 id="own-requests-heading">{ur ? 'Meri requests' : 'My requests'} <span className="muted">{window.ownTotal}</span></h2>
    <form className="support-toolbar" action="/support" method="get" role="search" aria-label={ur ? 'Apni requests mein dhoondein' : 'Search your requests'}>
     <label htmlFor="own-request-search"><span>{ur ? 'Request dhoondein' : 'Search requests'}</span><Input id="own-request-search" type="search" name="q" defaultValue={state.q} maxLength={200} placeholder={ur ? 'Subject ya aap ka paigham' : 'Subject or your message'}/></label>
     <label htmlFor="own-request-status"><span>{ur ? 'Request ka status' : 'Request status'}</span><NativeSelect id="own-request-status" name="status" defaultValue={state.status}><option value="">{ur ? 'Sab requests' : 'All requests'}</option>{['open','in_progress','resolved'].map(status => <option key={status} value={status}>{statusLabel(status, ur)}</option>)}</NativeSelect></label>
     {title && <input type="hidden" name="title" value={title.id}/>} {episode && <input type="hidden" name="episode" value={episode.id}/>}
     <button className="button secondary" type="submit">{ur ? 'Dhoondein' : 'Find requests'}</button>
     {(state.q || state.status) && <a className="text-button" href={clearUrl}>{ur ? 'Filters saaf karein' : 'Clear filters'}</a>}
    </form>
    <p className="support-list-summary" role="status">{window.total} {ur ? 'requests milein' : 'matching requests'} · Page {window.page} / {window.pages}</p>
    {window.items.length ? <div className="ticket-list">{window.items.map(ticket => <a key={ticket.id} data-ticket-id={ticket.id} href={replyPageUrl(ticket.id, false, undefined, returnTo)}>
     <div><strong>{ticket.subject}</strong><span>{categoryLabel(ticket.category)} · <time dateTime={new Date(ticket.updated_at * 1000).toISOString()}>{new Date(ticket.updated_at * 1000).toLocaleDateString('en-GB', { timeZone: 'UTC' })} UTC</time></span></div>
     <span className={'status-badge ' + ticket.status}>{statusLabel(ticket.status, ur)}</span>
    </a>)}</div> : <p className="muted">{window.ownTotal ? (ur ? 'Is filter mein koi request nahi. Filters saaf karke dobara dekhein.' : 'No requests match these filters. Clear them to view your requests.') : (ur ? 'Abhi koi request nahi bheji.' : 'You have not sent a request yet.')}</p>}
    {window.pages > 1 && <nav className="pagination" aria-label={ur ? 'Meri requests ke pages' : 'My request pages'}>
     {window.page > 1 && <a className="button secondary" href={supportListUrl(state, window.page - 1, context)}>{ur ? 'Pichla page' : 'Previous'}</a>}
     <span>Page {window.page} / {window.pages}</span>
     {window.page < window.pages && <a className="button secondary" href={supportListUrl(state, window.page + 1, context)}>{ur ? 'Agla page' : 'Next'}</a>}
    </nav>}
    <a className="text-button" href="/help">{ur ? 'Help guide dekhein' : 'Read the help guide'}</a>
   </section>
  </div>
 </AccountWorkspace></main><Footer/></>;
}
