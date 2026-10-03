import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { getTitleSummary,titleEpisode } from '@/lib/server/catalog';
import { rows } from '@/lib/server/storage';
import { categories,statusLabel,type Ticket } from '@/lib/server/support';
import { Field,FormFeedback } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import type { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export const metadata={title:'Contact support',robots:{index:false}};
export default async function Support({searchParams}:{searchParams:Promise<Query>}){
 const user=await getChatGPTUser(),prefs=await getPreferences(user),ur=prefs.language==='ur-Latn';if(!user)return <><Header active="none"/><AuthCard returnTo="/support"/><Footer/></>;
 const query=await searchParams,title=typeof query.title==='string'?await getTitleSummary(query.title):null,episode=typeof query.episode==='string'?title?await titleEpisode(title,query.episode):null:null,tickets=await rows<Ticket>('SELECT * FROM support_tickets WHERE user_id=? ORDER BY updated_at DESC LIMIT 50',user.userId);
 return <><Header active="none"/><main id="main-content" className="account-page"><div className="page-heading"><span className="eyebrow">{ur?'MADAD AUR FEEDBACK':'HELP & FEEDBACK'}</span><h1>{ur?'Support se rabta karein':'Contact support'}</h1><p>{ur?'Video ka masla batayein ya apne account ke liye madad maangein. Jawab yahin milega.':'Report a video problem or ask about your account. Replies appear here.'}</p></div><div className="support-layout"><section className="panel"><h2>{ur?'Nayi request':'New request'}</h2>{title&&<p className="notice">{title.title}{episode?` · ${episode.title}`:''}</p>}<form action="/api/support" method="post" data-api-form><FormFeedback/><input type="hidden" name="request_id" value={crypto.randomUUID()}/>{title&&<input type="hidden" name="title_id" value={title.id}/>} {episode&&<input type="hidden" name="episode_id" value={episode.id}/>}<Field label={ur?'Kis cheez ki madad chahiye?':'What do you need help with?'}><NativeSelect name="category" defaultValue={title?'playback':'account'}>{categories.map(category=><option key={category} value={category}>{category==='playback'?(ur?'Video aur playback':'Video & playback'):category==='account'?(ur?'Account aur access':'Account & access'):category==='suggestion'?(ur?'Tajweez':'Suggestion'):(ur?'Doosra masla':'Other')}</option>)}</NativeSelect></Field><Field label={ur?'Mukhtasar title':'Subject'}><Input name="subject" required maxLength={120} defaultValue={title?`${title.title}: playback issue`:''}/></Field><Field label={ur?'Masla samjhayein':'Describe the problem'} hint={ur?'Device, browser aur error batayein. Password ya OTP mat likhein.':'Include your device, browser and the error you see. Keep passwords and OTPs private.'}><Textarea name="message" required minLength={5} maxLength={2000} rows={6}/></Field><button className="button primary" type="submit">{ur?'Request bhejein':'Send request'}</button></form></section><section className="panel"><h2>{ur?'Meri requests':'My requests'}</h2>{tickets.length?<div className="ticket-list">{tickets.map(ticket=><a key={ticket.id} href={`/support/${ticket.id}`}><div><strong>{ticket.subject}</strong><span>{new Date(ticket.updated_at*1000).toLocaleDateString('en-GB')}</span></div><span className={`status-badge ${ticket.status}`}>{statusLabel(ticket.status,ur)}</span></a>)}</div>:<p className="muted">{ur?'Abhi koi request nahi bheji.':'You have not sent a request yet.'}</p>}<a className="text-button" href="/help">{ur?'Help guide dekhein':'Read the help guide'}</a></section></div></main><Footer/></>;
}
