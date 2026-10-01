import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
export const dynamic='force-dynamic';
export const metadata={title:'Account access',robots:{index:false}};
export default async function Restricted(){const prefs=await getPreferences(await getChatGPTUser()),ur=prefs.language==='ur-Latn';return <><Header active="none"/><main id="main-content" className="account-page"><section className="panel confirmation-panel"><h1>{ur?'Website access filhaal band hai':'Your website access is suspended'}</h1><p>{ur?'Is website ke owner ne is account ki viewing access band ki hai. Madad ke liye support request bhej sakte hain.':'The website owner has suspended viewing for this account. You can contact support to ask about your access.'}</p><a className="button primary" href="/support">{ur?'Support se rabta karein':'Contact support'}</a><a className="button secondary" href="/settings/manage?action=delete-data">{ur?'Apna website data manage karein':'Manage your website data'}</a></section></main><Footer/></>}
