import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import AccountWorkspace from '@/components/account/workspace';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { historyTitles } from '@/lib/server/catalog-views';
import { historyPage,timeLabel } from '@/lib/server/viewer';
import { translator } from '@/lib/i18n';
import { historyPageSize,historyUrl,readHistoryState,type HistoryFilter } from '@/lib/history';
import type { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export const metadata={title:'Watch history'};
export default async function History({searchParams}:{searchParams:Promise<Query>}){
 const user=await getChatGPTUser();
 if(!user)return <><Header active="none"/><AuthCard returnTo="/profile/history"/><Footer/></>;
 const [p,q]=await Promise.all([getPreferences(user),searchParams]),state=readHistoryState(q),saved=await historyPage(user.userId,state),catalog=await historyTitles(saved.progress),t=translator(p.language),ur=p.language==='ur-Latn',current={...state,page:saved.page},returnPath=historyUrl(current);
 const filters:{value:HistoryFilter;label:string;count:number}[]=[{value:'all',label:ur?'Sab':'All',count:saved.counts.total},{value:'ongoing',label:ur?'Jaari hai':'In progress',count:saved.counts.ongoing},{value:'finished',label:ur?'Mukammal':'Finished',count:saved.counts.finished}];
 return <><Header active="none"/><main id="main-content" className="account-page history-page">
  <div className="page-heading"><span className="eyebrow">{t('accountTitle')}</span><h1>{t('watchHistory')}</h1><p>{ur?'Aap ki saved movie aur episode positions, sab se recent pehle.':'Your saved movie and episode positions, most recent first.'}</p></div>
  <AccountWorkspace active="history" language={p.language}>
  {q.notice==='removed'&&<p className="notice" role="status">{ur?'History item hata diya gaya.':'History item removed.'}</p>}
  {!p.historyEnabled&&<p className="info-notice">{t('progressOff')}</p>}
  <div className="history-toolbar"><nav className="history-filters" aria-label={ur?'Watch history filters':'Filter watch history'}>{filters.map(filter=><a key={filter.value} className={`button ${state.filter===filter.value?'primary':'secondary'}`} href={historyUrl(current,{filter:filter.value,page:1})} aria-current={state.filter===filter.value?'page':undefined}>{filter.label} <span className="history-count">{filter.count}</span></a>)}</nav><a className="text-button" href="/settings/manage?action=clear-history">{t('clearHistory')}</a></div>
  {saved.total>0&&<p className="history-summary" role="status">Entries {(saved.page-1)*historyPageSize+1}–{Math.min(saved.page*historyPageSize,saved.total)} / {saved.total}</p>}
  {saved.progress.length?<div className="history-list">{saved.progress.map(item=>{
   const f=catalog.get(item.title_id),ep=f?.episodes?.find(e=>e.id===item.episode_id),available=!!f&&(!item.episode_id||!!ep),finished=item.position>=item.duration-10;
   return <article className="history-row panel" key={`${item.title_id}-${item.episode_id}`}>
    <img src={f?.image||'/images/empty-poster.svg'} alt="" loading="lazy" width={160} height={90}/>
    <div className="history-info"><h2>{f?.title||(ur?'Ab available nahi':'No longer available')}</h2>{ep&&<p>S{ep.season||1} · E{ep.number}: {ep.title}</p>}<progress max={Math.max(1,item.duration)} value={Math.min(item.position,item.duration)} aria-label={ur?'Dekhi gayi video ki progress':'Watched video progress'}/><p>{timeLabel(item.position)} / {timeLabel(item.duration)} · {t(finished?'finished':'resumeAvailable')}</p><time dateTime={new Date(item.updated_at*1000).toISOString()}>{new Date(item.updated_at*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time></div>
    <div className="history-actions">{available&&<a className="button secondary" href={`/watch/${f!.id}${ep?`?episode=${ep.id}`:''}`}>{t('watchNow')}</a>}<form action="/api/account/manage" method="post" data-api-form data-form-operation="remove-history"><input type="hidden" name="action" value="remove-progress"/><input type="hidden" name="confirm" value="yes"/><input type="hidden" name="title_id" value={item.title_id}/><input type="hidden" name="episode_id" value={item.episode_id}/><input type="hidden" name="return_to" value={returnPath}/><p data-form-feedback role="status" tabIndex={-1} hidden/><button type="submit" className="text-button">{t('remove')}</button></form></div>
   </article>;
  })}</div>:<div className="empty-state"><h2>{saved.counts.total?(ur?'Is filter mein koi entry nahi':'No entries in this filter'):t('historyEmpty')}</h2><p>{saved.counts.total?(ur?'Doosra filter chunein ya nayi movie dekhein.':'Choose another filter or watch a new title.'):t('continueEmpty')}</p><a className="button primary" href={saved.counts.total?'/profile/history':'/'}>{saved.counts.total?(ur?'Poori history':'View all history'):t('browse')}</a></div>}
  {saved.pages>1&&<nav className="pagination" aria-label={ur?'Watch history ke pages':'Watch history pages'}>{saved.page>1&&<a className="button secondary" href={historyUrl(current,{page:saved.page-1})}>{ur?'Pichla page':'Previous'}</a>}<span>Page {saved.page} / {saved.pages}</span>{saved.page<saved.pages&&<a className="button secondary" href={historyUrl(current,{page:saved.page+1})}>{ur?'Agla page':'Next'}</a>}</nav>}
 </AccountWorkspace></main><Footer/></>;
}
