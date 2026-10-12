import version from '@/public/version.json';
import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import AccountWorkspace from '@/components/account/workspace';
import AuthCard from '@/components/account/auth';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getAccount } from '@/lib/server/account';
import { nativeClientsEnabled, ownClientConnections } from '@/lib/server/client-sessions';
import { now } from '@/lib/server/storage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormFeedback } from '@/components/admin/forms';
import type { Query } from '@/lib/browse';
import { appReturn, connectionPagePath } from '@/clients/shared/connect';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Connected apps' };
export default async function Devices({ searchParams }: {
    searchParams: Promise<Query>;
}) {
    const [user, query] = await Promise.all([getChatGPTUser(), searchParams]);
    const challenge = typeof query.challenge === 'string' ? query.challenge : '';
    let destination = null, validChallenge = /^[0-9a-f]{64}$/.test(challenge);
    try { destination = appReturn(query.platform, query.state); } catch { validChallenge = false; }
    const returnTo = validChallenge ? connectionPagePath(challenge, destination) : '/profile/devices';
    if (!user)
        return <><Header active="none"/><AuthCard returnTo={returnTo}/><Footer /></>;
    const [account, connections] = await Promise.all([getAccount(user), ownClientConnections(user.userId)]);
    const ur = account.preferences.language === 'ur-Latn', enabled = nativeClientsEnabled();
    return <><Header active="none"/><main id="main-content" className="account-page"><div className="page-heading"><span className="eyebrow">{ur ? 'Aap ka account' : 'Your account'}</span><h1>{ur ? 'Connected apps' : 'Connected apps'}</h1><p>{ur ? 'Apni apps ka access dekhein aur zaroorat par disconnect karein.' : 'Review your app connections and disconnect devices you no longer use.'}</p></div><AccountWorkspace active="devices" language={account.preferences.language}>
 <section className="panel"><h2>{ur ? 'Apps ki compatibility' : 'App compatibility'}</h2><p>{ur ? `Website v${version.version}. Nayi apps connection se pehle compatibility check karti hain. Purani connections bhi supported hain.` : `Website v${version.version}. New apps check compatibility before connecting. Existing connections remain supported.`}</p><p>{enabled ? ur ? 'Device testing ke liye app connection enabled hai.' : 'App connections are enabled for device testing.' : ur ? 'Live app connection ka setup abhi baaqi hai.' : 'Live app connection setup is still pending.'}</p><a href="/support">{ur ? 'Madad lein' : 'Get help'}</a></section>
 {query.notice === 'disconnected' && <p className="notice" role="status">{ur ? 'App disconnect ho gayi hai.' : 'App disconnected.'}</p>}
 {!enabled && <section className="panel"><h2>{ur ? 'Apps ka connection abhi available nahi' : 'App connection is not available yet'}</h2><p>{ur ? 'Filhaal website par profile, list aur video player istemaal karein.' : 'For now, use your profile, list and video player on the website.'}</p><a className="button secondary" href="/">{ur ? 'Website kholein' : 'Browse the website'}</a></section>}
 {enabled && validChallenge && <section className="panel"><h2>{ur ? 'Is app ko connect karein' : 'Connect this app'}</h2><p>{ur ? 'App ko aap ki profile, list aur watching progress ka access milega. Staff permissions nahi milengi.' : 'The app can use your viewing profile, list and watch progress. Staff permissions are excluded.'}</p><form action="/api/client/devices" method="post"><input type="hidden" name="action" value="connect"/><input type="hidden" name="challenge" value={challenge}/>{destination && <><input type="hidden" name="platform" value={destination.platform}/><input type="hidden" name="state" value={destination.state}/></>}<FormFeedback /><label htmlFor="app-label">{ur ? 'Device ka naam' : 'Device name'}</label><Input id="app-label" name="label" defaultValue={destination?.platform === 'desktop' ? 'My Windows app' : 'My Ahsan Stream app'} required maxLength={80}/><label className="confirm-row"><input type="checkbox" name="confirm" value="yes" required/>{ur ? 'Main ne ye connection apni app se shuru kiya hai.' : 'I started this connection from my app.'}</label><Button type="submit">{destination ? ur ? 'App connection approve karein' : 'Approve app connection' : ur ? 'Connection code banayein' : 'Create connection code'}</Button></form></section>}
 {enabled && !validChallenge && <p>{ur ? 'Nayi app mein Connect account kholein. Phir us ka website link kholein.' : 'To connect a new device, open Connect account in your app and follow its website link.'}</p>}
 <section className="panel"><h2>{ur ? 'Aap ke devices' : 'Your devices'}</h2>{connections.length === 0 ? <p>{ur ? 'Koi app connected nahi hai.' : 'No apps are connected.'}</p> : <ul className="connected-device-list">{connections.map(item => { const active = !item.revoked_at && item.expires_at > now(); return <li key={item.id}><div><h3>{item.label}</h3><p>{item.revoked_at ? 'Disconnected' : item.expires_at <= now() ? 'Expired' : item.activated_at ? 'Connected' : 'Awaiting connection'} · {new Date(item.created_at * 1000).toLocaleDateString('en-GB', { timeZone: 'UTC' })}</p><p>Viewer access · {item.activated_at ? '30-day connection' : '10-minute connection code'}</p></div>{active && <form action="/api/client/devices" method="post" data-api-form><input type="hidden" name="action" value="revoke"/><input type="hidden" name="id" value={item.id}/><input type="hidden" name="confirm" value="yes"/><FormFeedback /><Button type="submit" variant="outline">{ur ? 'Disconnect karein' : 'Disconnect'}</Button></form>}</li>; })}</ul>}</section>
 </AccountWorkspace></main><Footer /></>;
}
