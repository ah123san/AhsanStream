import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { row } from '@/lib/server/storage';
import { supportReplies } from '@/lib/server/support-thread';
import { readReplyPage } from '@/lib/support-thread';
import type { Query } from '@/lib/browse';
import ReplyPages from '@/components/support/reply-pages';
import { statusLabel,type Ticket } from '@/lib/server/support';
import { FormFeedback,Field } from '@/components/admin/forms';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
export default async function AdminThread({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}){
 const id=(await params).id;await adminPage(`/admin/support/${id}`,'support');const ticket=await row<Ticket&{email:string|null}>('SELECT t.*,m.email FROM support_tickets t LEFT JOIN members m ON m.user_id=t.user_id WHERE t.id=?',id);if(!ticket)notFound();const window=await supportReplies(id,readReplyPage(await searchParams)),messages=window.messages;
 return <div className="thread-page"><a className="back-link" href="/admin/support">Back to support inbox</a><div className="admin-heading"><div><h1>{ticket.subject}</h1><p>{ticket.email||ticket.user_id} · {ticket.category}</p></div><span className={`status-badge ${ticket.status}`}>{statusLabel(ticket.status)}</span></div><section className="admin-panel conversation"><article><strong>Viewer request</strong><time>{new Date(ticket.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time><p>{ticket.message}</p>{ticket.title_id&&<a className="text-button" href={`/watch/${ticket.title_id}${ticket.episode_id?`?episode=${ticket.episode_id}`:''}`}>Open reported video</a>}</article>{messages.map(message=><article className={message.staff?'staff-reply':''} key={message.id} data-reply-id={message.id}><strong>{message.staff?'Support team':'Viewer'}</strong><time>{new Date(message.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time><p>{message.message}</p></article>)}</section><ReplyPages id={id} window={window} staff/><section className="admin-panel"><form action="/api/admin/support" method="post" data-api-form><FormFeedback/><input type="hidden" name="ticket_id" value={id}/><Field label="Reply to viewer" hint="Leave empty to change only the status."><Textarea name="message" maxLength={2000} rows={5}/></Field><Field label="Status"><NativeSelect name="status" defaultValue={ticket.status}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></NativeSelect></Field><button type="submit" className="button primary">Save reply & status</button></form></section></div>;
}
