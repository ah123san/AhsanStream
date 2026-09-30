import Header from '@/components/stream/header';
import Catalog from '@/components/stream/catalog';
import { readBrowseState, Query } from '@/lib/browse';
export const dynamic = 'force-dynamic';
export default async function Home({searchParams}: {searchParams: Promise<Query>}) {
  const state = readBrowseState(await searchParams);
  return <><Header active={state.type} query={state.q} /><Catalog state={state} /></>;
}
