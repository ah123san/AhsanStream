import { adminPage } from '@/lib/server/authorization';
import { supportList } from '@/lib/server/staff-lists';
import { readStaffList,staffListUrl } from '@/lib/staff-lists';
import { statusLabel } from '@/lib/server/support';
import { Field } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Query } from '@/lib/browse';
export default async function SupportQueue({searchParams}:{searchParams:Promise<Query>}){
 await adminPage('/admin/support','support');const state=readStaffList(await searchParams),{items:tickets,total,page,pages}=await supportList(state);
 return <><div className="admin-heading"><div><span className="section-kicker">VIEWER REQUESTS</span><h1>Support inbox</h1><p>Replies appear in the viewer’s support conversation.</p></div></div>
 <form className="admin-panel admin-search" action="/admin/support"><Field label="Search requests" hint="Subject, message, viewer email, category or request ID."><Input type="search" name="q" defaultValue={state.q} maxLength={200}/></Field><Field label="Request status"><NativeSelect name="status" defaultValue={state.status}><option value="">All requests</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></NativeSelect></Field><button className="button secondary" type="submit">Filter requests</button>{(state.q||state.status)&&<a className="button secondary" href="/admin/support">Clear filters</a>}</form>
 <section className="admin-panel"><div className="ticket-list">{tickets.map(ticket=><a href={'/admin/support/'+ticket.id} key={ticket.id} data-ticket-id={ticket.id}><div><strong>{ticket.subject}</strong><span>{ticket.email||'Account removed'} · {ticket.category} · {new Date(ticket.updated_at*1000).toLocaleDateString('en-GB',{timeZone:'UTC'})} UTC</span></div><span className={'status-badge '+ticket.status}>{statusLabel(ticket.status)}</span></a>)}</div>{!tickets.length&&<p className="muted">No matching support requests.</p>}</section>
 <nav className="pagination" aria-label="Support pages">{page>1&&<a className="button secondary" href={staffListUrl('/admin/support',state,page-1)}>Previous</a>}<span>{total} matching requests · Page {page} / {pages}</span>{page<pages&&<a className="button secondary" href={staffListUrl('/admin/support',state,page+1)}>Next</a>}</nav></>;
}
