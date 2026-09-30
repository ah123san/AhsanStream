import { Search, Play } from 'lucide-react';
export default function Header({ active = 'all', query = '' }: { active?: 'all' | 'movie' | 'series' | 'none'; query?: string }) {
  return <header className="site-header">
    <a href="/" className="brand" aria-label="Ahsan Stream home"><span className="brand-icon"><Play size={21} fill="currentColor" /></span><span>AHSAN<span className="brand-light">STREAM</span></span></a>
    <nav aria-label="Main navigation"><a className={active === 'all' ? 'active' : ''} aria-current={active === 'all' ? 'page' : undefined} href="/">Discover</a><a className={active === 'movie' ? 'active' : ''} aria-current={active === 'movie' ? 'page' : undefined} href="/?type=movie">Movies</a><a className={active === 'series' ? 'active' : ''} aria-current={active === 'series' ? 'page' : undefined} href="/?type=series">Series</a></nav>
    <div className="header-actions"><form action="/" method="get" className="search-form" role="search"><input name="q" type="search" aria-label="Search movies and series" placeholder="Search titles, genres…" defaultValue={query} /><button className="search-submit" type="submit" aria-label="Search"><Search size={18} /></button></form><span className="free-pill">Free to watch</span></div>
  </header>;
}
