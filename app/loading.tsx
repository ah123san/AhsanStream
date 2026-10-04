import { Skeleton } from '@/components/ui/skeleton';
export default function Loading() {
 return <main id="main-content" className="loading-content" aria-busy="true" aria-label="Loading page"><div aria-hidden="true"><Skeleton className="loading-hero"/><Skeleton className="loading-heading"/><Skeleton className="loading-line"/><div className="loading-cards">{[1,2,3,4].map(n=><div key={n}><Skeleton className="loading-poster"/><Skeleton className="loading-line"/></div>)}</div></div><span className="sr-only" role="status">Loading…</span></main>;
}
