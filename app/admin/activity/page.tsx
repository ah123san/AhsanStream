import { adminPage } from '@/lib/server/authorization';
import { activityList } from '@/lib/server/staff-lists';
import { readStaffList,staffListUrl,auditDetails } from '@/lib/staff-lists';
import { Field } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import type { Query } from '@/lib/browse';
export default async function Activity({searchParams}:{searchParams:Promise<Query>}){
 await adminPage('/admin/activity','owner');const state=readStaffList(await searchParams),{items:events,total,page,pages}=await activityList(state);
 return <><div className="admin-heading"><div><span className="section-kicker">OWNER CONTROLS</span><h1>Admin activity</h1><p>Recorded content, permission, support, website and backup actions. Earlier unrecorded actions are not included.</p></div><a className="button secondary" href={staffListUrl('/admin/activity',state,page)}>Refresh</a></div>
 <form className="admin-panel admin-search" action="/admin/activity"><Field label="Search activity" hint="Action, staff email, title, filename or record ID."><Input type="search" name="q" defaultValue={state.q} maxLength={200}/></Field><button className="button secondary" type="submit">Search activity</button>{state.q&&<a className="button secondary" href="/admin/activity">Clear search</a>}</form>
 <section className="admin-panel"><div className="activity-list">{events.map(event=>{const details=auditDetails(event.details);return <article key={event.id} data-activity-id={event.id}><div><strong>{event.action.replaceAll('.',' · ')}</strong><p>{String(details.title||details.name||details.email||event.target_id||'Website')}</p>{details.from!==undefined&&details.to!==undefined&&<p>{String(details.from)} → {String(details.to)}</p>}</div><div><span>{event.actor_email}</span><time dateTime={new Date(event.created_at*1000).toISOString()}>{new Date(event.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time></div></article>})}</div>{!events.length&&<p className="muted">{state.q?'No recorded actions match this search.':'Recorded staff actions will appear here.'}</p>}</section>
 <nav className="pagination" aria-label="Activity pages">{page>1&&<a className="button secondary" href={staffListUrl('/admin/activity',state,page-1)}>Previous</a>}<span>{total} matching actions · Page {page} / {pages}</span>{page<pages&&<a className="button secondary" href={staffListUrl('/admin/activity',state,page+1)}>Next</a>}</nav></>;
}
