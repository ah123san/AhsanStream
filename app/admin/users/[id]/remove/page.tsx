import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import type { MemberRow } from '@/lib/server/access';
import { row } from '@/lib/server/storage';
import { Field, FormFeedback } from '@/components/admin/forms';
import { Input } from '@/components/ui/input';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Remove account data' };

export default async function RemoveAccount({ params }: { params: Promise<{ id: string }> }) {
  const actor = await adminPage('/admin/users', 'owner');
  const { id } = await params;
  const [member, owner] = await Promise.all([
    row<MemberRow>('SELECT * FROM members WHERE user_id=?', id),
    row<{ value: string }>("SELECT value FROM settings WHERE key='owner_user_id'"),
  ]);
  if (!member || member.user_id === owner?.value || member.user_id === actor.userId) notFound();
  return <section className="admin-panel confirmation-panel">
    <span className="section-kicker">ACCOUNT REMOVAL</span>
    <h1>Delete viewing data &amp; disable access</h1>
    <p><strong>{member.name}</strong><br />{member.email}</p>
    <p className="account-id">Account ID: {member.user_id}</p>
    <ul className="guide-steps">
      <li>The profile, preferences, saved list, watch history and this account’s support conversations will be deleted.</li>
      <li>Staff permissions will be removed, website viewing suspended and every pending or connected app revoked.</li>
      <li>The account ID, verified email and access record remain to prevent automatic reactivation. Billing and admin activity records remain.</li>
      <li>Restoring Active access creates a fresh viewing profile; it does not recover deleted data or old app keys.</li>
    </ul>
    <p className="notice">For access removal alone, cancel and choose Suspended in Users &amp; permissions. Hosting invitations, ChatGPT accounts and uploaded catalog files are managed separately.</p>
    <form action="/api/admin/members/remove" method="post" data-api-form>
      <FormFeedback />
      <input type="hidden" name="user_id" value={member.user_id} />
      <input type="hidden" name="email" value={member.email} />
      <input type="hidden" name="expected_role" value={member.role} />
      <input type="hidden" name="expected_status" value={member.status} />
      <Field label={`Type ${member.email} to confirm`}><Input name="confirm_email" type="email" autoComplete="off" maxLength={320} required /></Field>
      <label className="check-field"><input type="checkbox" name="confirm" value="yes" required />I understand that the viewing data will be deleted.</label>
      <div className="form-actions">
        <button className="button danger-button" type="submit">Delete viewing data &amp; disable access</button>
        <a className="button secondary" href={`/admin/users?q=${encodeURIComponent(member.email)}`}>Cancel</a>
      </div>
    </form>
  </section>;
}
