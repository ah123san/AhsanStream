import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { findFilm } from '@/lib/catalog';
import Header from '@/components/stream/header';
import Details from '@/components/stream/details';
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const f=findFilm((await params).id);return {title:f?`${f.title} · Ahsan Stream`:'Title not found',description:f?.description}}
export default async function TitlePage({params}:{params:Promise<{id:string}>}){const film=findFilm((await params).id);if(!film)notFound();return <Suspense fallback={<main className="loading-page">Loading film…</main>}><Header/><Details film={film}/></Suspense>}
