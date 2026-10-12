import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AuthCard from '@/components/account/auth';
import { getChatGPTUser, chatGPTSignOutPath } from '@/app/chatgpt-auth';
import { getAccess } from '@/lib/server/access';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account access' };
export default async function ClosedAccount() {
  const user = await getChatGPTUser();
  if (!user) return <><Header active="none" /><AuthCard returnTo="/settings/closed" /><Footer /></>;
  const access = await getAccess(user);
  return <><Header active="none" /><main id="main-content" className="account-page"><section className="panel confirmation-panel">
    <h1>{access.status === 'suspended' ? 'Your website access is disabled' : 'Your website access is active'}</h1>
    <p>{user.email}</p>
    <p>If you closed your account, its viewing data was deleted and connected apps were revoked. Signing in again does not restore viewing access or deleted data.</p>
    <p>Your ChatGPT account and any billing or security records remain. Contact support if you need help with account access.</p>
    <div className="form-actions"><a className="button secondary" href="/support">Contact support</a><a className="button secondary" href={chatGPTSignOutPath('/signin')} target="_top">Sign out</a></div>
  </section></main><Footer /></>;
}
