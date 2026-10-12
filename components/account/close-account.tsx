import type { ChatGPTUser } from '@/app/chatgpt-auth';
import Header from '@/components/stream/header';
import { Footer } from '@/components/stream/shared';
import { Field, FormFeedback } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';
import { getAccount } from '@/lib/server/account';
import type { MemberRow } from '@/lib/server/access';
import { row } from '@/lib/server/storage';

export default async function CloseAccount({ user }: { user: ChatGPTUser }) {
  const account = await getAccount(user);
  const member = await row<MemberRow>('SELECT * FROM members WHERE user_id=?', user.userId);
  const ur = account.preferences.language === 'ur-Latn';
  if (account.access.owner || !member) return <><Header active="none" /><main id="main-content" className="account-page"><section className="panel confirmation-panel">
    <h1>{ur ? 'Owner account yahan band nahi ho sakta' : 'The owner account cannot be closed here'}</h1>
    <p>{ur ? 'Website ki ownership aur hosting pehle alag manage karni hoti hai.' : 'Website ownership and hosting must be managed separately first.'}</p>
    <a className="button secondary" href="/settings#account">{ur ? 'Settings par wapas' : 'Return to settings'}</a>
  </section></main><Footer /></>;
  return <><Header active="none" /><main id="main-content" className="account-page"><section className="panel confirmation-panel">
    <span className="eyebrow">{ur ? 'Account band karein' : 'Close account'}</span>
    <h1>{ur ? 'Mera website account band karein?' : 'Close my website account?'}</h1>
    <p>{ur ? 'Aap ka profile, preferences, saved list, watch history aur apni support conversations delete ho jayengi. Website viewing aur staff access band hoga aur har connected app revoke ho gi.' : 'Your profile, preferences, saved list, watch history and support conversations will be deleted. Website viewing and staff access will be disabled and all app connections revoked.'}</p>
    <p>{ur ? 'Account ID, verified email aur access record, security activity aur billing records rehte hain. Dobara sign in karne se viewing access ya delete kiya hua data wapas nahi aata. ChatGPT account aur catalog files alag hain.' : 'Your account ID, verified email and access record, security activity and billing records remain. Signing in again does not restore viewing access or deleted data. Your ChatGPT account and catalog files are separate.'}</p>
    <a className="button secondary" href="/api/account/export">{ur ? 'Pehle apna data download karein' : 'Download my data first'}</a>
    <form action="/api/account/manage" method="post" data-api-form>
      <FormFeedback />
      <input type="hidden" name="action" value="close-account" />
      <input type="hidden" name="user_id" value={member.user_id} />
      <input type="hidden" name="email" value={member.email} />
      <input type="hidden" name="expected_role" value={member.role} />
      <input type="hidden" name="expected_status" value={member.status} />
      <Field label={ur ? `Tasdeeq ke liye ${member.email} likhein` : `Type ${member.email} to confirm`}><Input name="confirm_email" type="email" autoComplete="off" maxLength={320} required /></Field>
      <label className="check-field"><input type="checkbox" name="confirm" value="yes" required />{ur ? 'Main data delete aur access band karna chahta hoon.' : 'I understand the data deletion and access removal.'}</label>
      <div className="form-actions"><button className="button danger-button" type="submit">{ur ? 'Mera website account band karein' : 'Close my website account'}</button><a className="button secondary" href="/settings#account">{ur ? 'Cancel karein' : 'Cancel'}</a></div>
    </form>
  </section></main><Footer /></>;
}
