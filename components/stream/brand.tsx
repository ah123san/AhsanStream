/** Shared, dependency-free wordmark for viewer and staff surfaces. */
export default function Brand({ href = '/', className = '', compact = false }: { href?: string; className?: string; compact?: boolean }) {
 return <a className={`brand ${className}`} href={href} aria-label="Ahsan Stream home">
  <span className="brand-symbol" aria-hidden="true"><svg viewBox="0 0 32 32" fill="currentColor"><path d="M6 6h5v20H6zM15 6l13 10-13 10V6Z"/></svg></span>
  {!compact && <span className="brand-wordmark">ahsan<span>stream</span></span>}
 </a>;
}
