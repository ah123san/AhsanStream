import { Suspense } from 'react';
import Header from '@/components/stream/header';
import Catalog from '@/components/stream/catalog';
export default function Home(){return <Suspense fallback={<main className="loading-page">Loading your collection…</main>}><Header/><Catalog/></Suspense>}
