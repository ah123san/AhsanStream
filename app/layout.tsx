import type { Metadata } from 'next';
import { getChatGPTUser } from './chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import { siteSettings } from '@/lib/server/site-settings';
import './globals.css';
import './cinema.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:{default:'Ahsan Stream · Movies & series',template:'%s · Ahsan Stream'},description:'Discover free movies and series, save your favorites and continue where you left off on Ahsan Stream.',icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'}};
export default async function RootLayout({children}:{children:React.ReactNode}){
 const [preferences,site]=await Promise.all([getPreferences(await getChatGPTUser()),siteSettings()]);
 return <html lang={preferences.language} data-theme={preferences.theme} data-text-size={preferences.textSize} data-contrast={preferences.contrast} data-reduce-motion={preferences.reduceMotion?'yes':'no'} data-card-size={preferences.cardSize} data-subtitle-size={preferences.subtitleSize}><body><a className="skip-link" href="#main-content">{preferences.language==='ur-Latn'?'Seedha content par jaayein':'Skip to content'}</a>{site.notice&&<div className="site-announcement" role="status">{site.notice}</div>}{children}<script src="/site.js?v=support-forms-3" defer/></body></html>;
}
