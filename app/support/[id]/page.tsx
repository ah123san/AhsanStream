import { notFound } from 'next/navigation';
import { requireChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { row } from '@/lib/server/storage';
import { supportReplies } from '@/lib/server/support-thread';
import { readReplyPage } from '@/lib/support-thread';
import type { Query } from '@/lib/browse';
import ReplyPages from '@/components/support/reply-pages';
import { statusLabel,type Ticket } from '@/lib/server/support';
import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import { Field,FormFeedback } from '@/components/admin/forms';
import { Textarea } from '@/components/ui/textarea';
export const dynamic='force-dynamic';
export const metadata={title:'Support request',robots:{index:false}};
export default async function Thread({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}){
 const id=(await params).id,user=await requireChatGPTUser(`/support/${id}`),ticket=await row<Ticket>('SELECT * FROM support_tickets WHERE id=? AND user_id=?',id,user.userId);if(!ticket)notFound();
 const [window,prefs]=await Promise.all([supportReplies(id,readReplyPage(await searchParams)),getPreferences(user)]),messages=window.messages,ur=prefs.language==='ur-Latn';
 return <><Header active="none"/><main id="main-content" className="account-page thread-page"><a className="back-link" href="/support">{ur?'Meri requests par wapas':'Back to my requests'}</a><div className="page-heading"><h1>{ticket.subject}</h1><span className={`status-badge ${ticket.status}`}>{statusLabel(ticket.status,ur)}</span></div><section className="panel conversation"><article><strong>{ur?'Aap ki request':'Your request'}</strong><time>{new Date(ticket.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time><p>{ticket.message}</p>{ticket.title_id&&<a className="text-button" href={`/title/${ticket.title_id}`}>{ur?'Title kholein':'Open title'}</a>}</article>{messages.map(message=><article className={message.staff?'staff-reply':''} key={message.id} data-reply-id={message.id}><strong>{message.staff?(ur?'Support team':'Support team'):(ur?'Aap':'You')}</strong><time>{new Date(message.created_at*1000).toLocaleString('en-GB',{timeZone:'UTC'})} UTC</time><p>{message.message}</p></article>)}</section><ReplyPages id={id} window={window} ur={ur}/><section className="panel"><form action="/api/support" method="post" data-api-form><FormFeedback/><input type="hidden" name="action" value="reply"/><input type="hidden" name="ticket_id" value={id}/><Field label={ur?'Mazeed detail ya jawab':'Add a reply'}><Textarea name="message" minLength={5} maxLength={2000} rows={4} required/></Field><button className="button primary" type="submit">{ur?'Jawab bhejein':'Send reply'}</button>{ticket.status==='resolved'&&<p className="admin-hint">{ur?'Naya jawab is request ko dobara khol dega.':'Sending a reply reopens this request.'}</p>}</form></section></main><Footer/></>;
}
