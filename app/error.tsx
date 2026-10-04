'use client';
import Brand from '@/components/stream/brand';
import { RotateCcw,Clapperboard } from 'lucide-react';
export default function ErrorPage({reset}:{reset:()=>void}) {
 return <main id="main-content" className="state-page"><section className="state-card"><Brand/><div className="state-code" aria-hidden="true"><Clapperboard size={64}/></div><span className="eyebrow">LET’S TRY THAT AGAIN</span><h1>Temporarily unavailable</h1><p>The catalog could not load. Please try again in a moment.</p><div className="form-actions"><button className="button primary" type="button" onClick={reset}><RotateCcw size={17}/>Try again</button><a className="button secondary" href="/">Reload catalog</a></div></section></main>;
}
