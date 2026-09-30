import { Search, Play } from 'lucide-react';
import { getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath } from '@/app/chatgpt-auth';
import { OWNER_EMAIL } from '@/lib/server/authorization';
export default async function Header({ active = 'all', query = '' }: { active?: 'all' | 'movie' | 'series' | 'none'; query?: string }) {
  const user=await getChatGPTUser();
  return <header className="site-header">
    <a href="/" className="brand" aria-label="Ahsan Stream home"><span className="brand-icon"><Play size={21} fill="currentColor" /></span><span>AHSAN<span className="brand-light">STREAM</span></span></a>
    <nav aria-label="Main navigation"><a className={active === 'all' ? 'active' : ''} aria-current={active === 'all' ? 'page' : undefined} href="/">Discover</a><a className={active === 'movie' ? 'active' : ''} aria-current={active === 'movie' ? 'page' : undefined} href="/?type=movie">Movies</a><a className={active === 'series' ? 'active' : ''} aria-current={active === 'series' ? 'page' : undefined} href="/?type=series">Series</a></nav>
    <div className="header-actions"><form action="/" method="get" className="search-form" role="search"><input name="q" type="search" aria-label="Search movies and series" placeholder="Search titles, genres…" defaultValue={query} /><button className="search-submit" type="submit" aria-label="Search"><Search size={18} /></button></form><a className="account-link" href="/library">My list</a>{user?.email.toLowerCase()===OWNER_EMAIL&&<a className="account-link" href="/admin">Admin</a>}<a className="account-link" href={user?chatGPTSignOutPath():chatGPTSignInPath('/')}>{user?'Sign out':'Sign in'}</a></div>
  </header>;
}
