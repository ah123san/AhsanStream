import { Shield } from 'lucide-react';
import { redirect } from 'next/navigation';
import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import { chatGPTSignInPath,getChatGPTUser } from '@/app/chatgpt-auth';
import { getAccount } from '@/lib/server/account';
export const dynamic='force-dynamic';
export const metadata={title:'Account access',robots:{index:false}};
export default async function Restricted(){
 const user=await getChatGPTUser();
 if(!user)redirect(chatGPTSignInPath('/profile'));
 const account=await getAccount(user);
 // A bookmark or an old redirect must not label an active account suspended.
 if(account.access.status!=='suspended')redirect('/profile');
 const ur=account.preferences.language==='ur-Latn';
 return <><Header active="none"/><main id="main-content" className="state-page"><section className="state-card"><div className="state-code" aria-hidden="true"><Shield size={64}/></div><span className="eyebrow">AHSAN STREAM</span><h1>{ur?'Website access filhaal band hai':'Your website access is suspended'}</h1><p>{ur?'Is website ke owner ne is account ki viewing access band ki hai. Madad ke liye support request bhej sakte hain.':'The website owner has suspended viewing for this account. You can contact support to ask about your access.'}</p><div className="form-actions"><a className="button primary" href="/support">{ur?'Support se rabta karein':'Contact support'}</a><a className="button secondary" href="/settings/manage?action=delete-data">{ur?'Apna website data manage karein':'Manage your website data'}</a></div></section></main><Footer/></>;
}
