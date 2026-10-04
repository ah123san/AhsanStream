import { Search,ArrowRight } from 'lucide-react';
export default function StudioNotFound() {
 return <section className="state-card studio-state"><div className="state-code" aria-hidden="true"><Search size={54}/></div><span className="eyebrow">ITEM NOT FOUND</span><h1>This item isn’t available.</h1><p>It may have been removed, or your account may not have access to it.</p><a className="button primary" href="/">Back to website<ArrowRight size={17}/></a></section>;
}
