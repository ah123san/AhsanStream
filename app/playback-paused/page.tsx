import { PauseCircle } from 'lucide-react';
import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { siteSettings } from '@/lib/server/site-settings';
export const dynamic='force-dynamic';
export const metadata={title:'Playback temporarily paused'};
export default async function Paused(){const [prefs,settings]=await Promise.all([getPreferences(await getChatGPTUser()),siteSettings()]),ur=prefs.language==='ur-Latn';return <><Header active="none"/><main id="main-content" className="state-page"><section className="state-card"><div className="state-code" aria-hidden="true"><PauseCircle size={64}/></div><span className="eyebrow">AHSAN STREAM</span><h1>{ur?'Playback filhaal roki gayi hai':'Playback is temporarily paused'}</h1><p>{settings.notice||(ur?'Website ki maintenance ho rahi hai. Thori dair baad dobara try karein.':'The website is undergoing maintenance. Please try again later.')}</p><div className="form-actions"><a className="button primary" href="/">{ur?'Collection dekhein':'Browse the collection'}</a><a className="button secondary" href="/support">{ur?'Support se rabta karein':'Contact support'}</a></div></section></main><Footer/></>}
