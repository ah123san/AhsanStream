import { notFound } from 'next/navigation';
import { getTitle } from '@/lib/server/catalog';
import { titleRecommendations } from '@/lib/server/catalog-views';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import type { Query } from '@/lib/browse';
import { isSaved } from '@/lib/server/viewer';
import Header from '@/components/stream/header';
import Details from '@/components/stream/details';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const f=await getTitle((await params).id);return {title:f?.title||'Title not found',description:f?.description};}
export default async function TitlePage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Query>}){const film=await getTitle((await params).id);if(!film)notFound();const user=await getChatGPTUser(),[saved,recommendations,preferences]=await Promise.all([user?isSaved(user.userId,film.id):false,titleRecommendations(film.id),getPreferences(user)]);return <><Header active={film.type}/><Details film={film} catalog={recommendations} signedIn={!!user} saved={saved} preferences={preferences} query={await searchParams}/></>;}
