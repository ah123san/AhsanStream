import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import { Query } from '@/lib/browse';
export const dynamic='force-dynamic';
export const metadata={title:'Create account'};
export default async function SignUp({searchParams}:{searchParams:Promise<Query>}){const query=await searchParams;return <><Header active="none"/><AuthCard mode="signup" returnTo={typeof query.return_to==='string'?query.return_to:'/profile?welcome=1'}/><Footer/></>}
