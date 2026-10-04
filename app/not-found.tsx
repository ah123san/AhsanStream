import Brand from '@/components/stream/brand';
import { ArrowRight } from 'lucide-react';
export default function NotFound() {
 return <main id="main-content" className="state-page"><section className="state-card"><Brand/><div className="state-code" aria-hidden="true">404</div><span className="eyebrow">STORY NOT FOUND</span><h1>That story isn’t here.</h1><p>The title may have moved, or this link is incorrect. There are more stories to discover in the collection.</p><div className="form-actions"><a className="button primary" href="/">Back to discover<ArrowRight size={17}/></a><a className="button secondary" href="/help">Get help</a></div></section></main>;
}
