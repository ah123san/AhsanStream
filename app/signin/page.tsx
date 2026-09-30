import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export const metadata={title:'Sign in'};
export default async function SignIn({searchParams}:{searchParams:Promise<Query>}){const query=await searchParams;return <><Header active="none"/><AuthCard returnTo={typeof query.return_to==='string'?query.return_to:undefined}/><Footer/></>}
