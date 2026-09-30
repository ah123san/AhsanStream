import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { findFilm } from '@/lib/catalog';
import Header from '@/components/stream/header';
import Player from '@/components/stream/player';
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const f=findFilm((await params).id);return {title:f?`Watch ${f.title} · Ahsan Stream`:'Title not found'}}
export default async function WatchPage({params}:{params:Promise<{id:string}>}){const film=findFilm((await params).id);if(!film)notFound();return <Suspense fallback={<main className="loading-page">Loading player…</main>}><Header/><Player film={film}/></Suspense>}
