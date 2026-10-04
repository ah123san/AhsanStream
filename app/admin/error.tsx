'use client';
import { RotateCcw } from 'lucide-react';
export default function StudioError({reset}:{reset:()=>void}) {
 return <section className="state-card studio-state"><span className="eyebrow">PLEASE TRY AGAIN</span><h1>This workspace could not load.</h1><p>Please try loading this page again. If the problem continues, return to the website.</p><div className="form-actions"><button type="button" className="button primary" onClick={reset}><RotateCcw size={17}/>Try again</button><a className="button secondary" href="/">View website</a></div></section>;
}
