import type { ChatGPTUser } from '@/app/chatgpt-auth';
import type { MemberRow } from './access';
import { HttpError } from './authorization';
import { database, now, row } from './storage';
import { requireWriteAccess, writePermission } from './write-access';

export type AccountRemovalSnapshot = Pick<MemberRow, 'user_id' | 'email' | 'role' | 'status'>;

export function accountRemovalForm(form: FormData): AccountRemovalSnapshot {
  const fields = ['action', 'user_id', 'email', 'expected_role', 'expected_status', 'confirm_email', 'confirm'];
  for (const key of form.keys()) {
    if (!fields.includes(key) || form.getAll(key).length !== 1)
      throw new HttpError('Reload the account-removal page and review one account.');
  }
  const field = (key: string, max: number) => {
    const value = form.get(key);
    if (typeof value !== 'string' || !value || value.length > max)
      throw new HttpError('Reload the account-removal page and review the account.');
    return value;
  };
  const email = field('email', 320);
  if (form.get('confirm') !== 'yes' || field('confirm_email', 320).trim().toLowerCase() !== email.toLowerCase())
    throw new HttpError('Type the displayed account email and confirm the removal.');
  return { user_id: field('user_id', 200), email, role: field('expected_role', 200), status: field('expected_status', 200) };
}

// Retain the original member ID in a suspended state so signing in again cannot
// silently recreate active access. No schema, backup-format or identity changes.
export async function removeAccountData(actor: ChatGPTUser, target: AccountRemovalSnapshot, mode: 'owner' | 'self') {
  if (actor.clientSessionId) throw new HttpError('Use verified website sign-in for account removal.', 403);
  if (mode === 'self' && actor.userId !== target.user_id) throw new HttpError('Choose your own account.', 403);
  if (mode === 'owner') await requireWriteAccess(actor, 'owner');
  const member = await row<MemberRow>('SELECT * FROM members WHERE user_id=?', target.user_id);
  const owner = await row<{ value: string }>("SELECT value FROM settings WHERE key='owner_user_id'");
  if (owner?.value === target.user_id || mode === 'owner' && actor.userId === target.user_id)
    throw new HttpError('The website owner cannot be removed here.', 403);
  if (!member || member.email !== target.email || member.role !== target.role || member.status !== target.status)
    throw new HttpError('This account changed. Refresh and review it before removing data.', 409);

  const db = database(), event = crypto.randomUUID(), time = now();
  const access = mode === 'owner' ? writePermission(actor, 'owner') : { clause: '1', values: [] };
  const approved = 'EXISTS (SELECT 1 FROM audit_events WHERE id=?)';
  const dataTables = ['watch_progress', 'library_items', 'support_tickets', 'profiles'];
  const pendingChanges = [
    "EXISTS (SELECT 1 FROM members WHERE user_id=? AND (role<>'member' OR status<>'suspended'))",
    ...dataTables.map(table => `EXISTS (SELECT 1 FROM ${table} WHERE user_id=?)`),
    'EXISTS (SELECT 1 FROM client_sessions WHERE user_id=? AND revoked_at=0)',
  ].join(' OR ');
  const pendingValues = Array(6).fill(target.user_id) as string[];
  const statements = [
    db.prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM members WHERE user_id=? AND email=? AND role=? AND status=?)
      AND NOT EXISTS (SELECT 1 FROM settings WHERE key='owner_user_id' AND value=?) AND ${access.clause} AND (${pendingChanges})`)
      .bind(event, actor.userId, actor.email, mode === 'owner' ? 'member.remove-data' : 'account.close', target.user_id,
        JSON.stringify({ previousRole: member.role, previousStatus: member.status, access: 'suspended', retained: ['access', 'audit', 'billing'] }),
        time, target.user_id, target.email, target.role, target.status, target.user_id, ...access.values, ...pendingValues),
    ...dataTables.map(table =>
      db.prepare(`DELETE FROM ${table} WHERE user_id=? AND ${approved}`).bind(target.user_id, event)),
    db.prepare(`UPDATE client_sessions SET revoked_at=?,code_hash='',token_hash='' WHERE user_id=? AND revoked_at=0 AND ${approved}`)
      .bind(time, target.user_id, event),
    db.prepare(`UPDATE members SET role='member',status='suspended' WHERE user_id=? AND ${approved}`).bind(target.user_id, event),
  ];
  const results = await db.batch(statements);
  if (results[0].meta.changes !== 1) {
    if (mode === 'owner') await requireWriteAccess(actor, 'owner');
    const currentOwner = await row<{ value: string }>("SELECT value FROM settings WHERE key='owner_user_id'");
    if (currentOwner?.value === target.user_id) throw new HttpError('The website owner cannot be removed here.', 403);
    const current = await row<MemberRow>('SELECT * FROM members WHERE user_id=?', target.user_id);
    if (current?.email === target.email && current.role === target.role && current.status === target.status) {
      const remaining = await row<{ pending: number }>(`SELECT (${pendingChanges}) AS pending`, ...pendingValues);
      if (remaining?.pending === 0) return;
    }
    throw new HttpError('This account changed. Refresh and review it before removing data.', 409);
  }
}
