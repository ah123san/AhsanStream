import { notFound } from 'next/navigation';
import { findFilm } from '@/lib/catalog';
import Header from '@/components/stream/header';
import Player from '@/components/stream/player';
import { Query } from '@/lib/browse';
export const dynamic = 'force-dynamic';
export async function generateMetadata({params}:{params:Promise<{id:string}>}) { const f=findFilm((await params).id); return {title:f?`Watch ${f.title} · Ahsan Stream`:'Title not found'}; }
export default async function WatchPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}) { const film=findFilm((await params).id); if(!film) notFound(); const query=await searchParams; return <><Header active={film.type}/><Player film={film} episodeId={typeof query.episode==='string'?query.episode:undefined}/></>; }
