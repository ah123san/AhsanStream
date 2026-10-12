// Actual built-Worker journeys and atomic race checks in disposable stores only.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { webcrypto, randomBytes, createHash } from 'node:crypto';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';

if (process.argv.length !== 2) throw new Error('Account-removal verification accepts no live target, credentials or existing storage.');
for (const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy']) delete process.env[key];
const temporary = await mkdtemp(path.join(tmpdir(), 'ahsan-account-removal-'));
const identities = Object.fromEntries(['owner','viewer','other'].map(name => [name, {
  'oai-authenticated-user-id': 'removal-fixture-' + name,
  'oai-authenticated-user-email': name === 'owner' ? 'ahsanhameed451@gmail.com' : name + '@example.test',
}]));
const uid = name => identities[name]['oai-authenticated-user-id'];
const actor = name => ({ userId: uid(name), email: identities[name]['oai-authenticated-user-email'], displayName: name, fullName: null });
let runtime, db, origin, checks = 0, external = 0;
const same = (value, expected, label) => { assert.deepEqual(value, expected, label); checks++; };
const check = (value, label) => { assert.ok(value, label); checks++; };
const first = (sql, ...values) => db.prepare(sql).bind(...values).first();
const rows = (sql, ...values) => db.prepare(sql).bind(...values).all().then(result => result.results);
async function request(route, { user = 'owner', method = 'GET', form, json, headers = {}, body } = {}) {
  assert.equal(origin.hostname, '127.0.0.1'); assert.ok(route.startsWith('/') && !route.startsWith('//'));
  const h = { Accept: 'application/json', Connection: 'close', ...(user ? identities[user] : {}), ...headers };
  if (method !== 'GET' && !h.Origin) h.Origin = origin.origin;
  if (form) { body = new URLSearchParams(form); h['Content-Type'] = 'application/x-www-form-urlencoded'; }
  if (json) { body = JSON.stringify(json); h['Content-Type'] = 'application/json'; }
  const response = await fetch(new URL(route, origin), { method, headers: h, body, redirect: 'manual', signal: AbortSignal.timeout(15000), ...(body instanceof ReadableStream ? { duplex: 'half' } : {}) });
  const text = await response.text();
  return { status: response.status, text, headers: response.headers, json: () => JSON.parse(text) };
}
async function removalForm(name = 'viewer') {
  const member = await first('SELECT * FROM members WHERE user_id=?', uid(name));
  return { user_id: member.user_id, email: member.email, expected_role: member.role, expected_status: member.status, confirm_email: member.email, confirm: 'yes' };
}
async function data(name) {
  const result = {};
  for (const table of ['profiles','watch_progress','library_items','support_tickets','client_sessions'])
    result[table] = await rows('SELECT * FROM ' + table + ' WHERE user_id=? ORDER BY rowid', uid(name));
  return result;
}
async function seed(name = 'viewer') {
  await db.prepare("UPDATE members SET role='member',status='active' WHERE user_id=?").bind(uid(name)).run();
  await db.batch([
    db.prepare("INSERT OR REPLACE INTO profiles (user_id,display_name,preferences,created_at,updated_at) VALUES (?,?,'{\"theme\":\"light\"}',1,1)").bind(uid(name), name),
    db.prepare("INSERT OR REPLACE INTO watch_progress (user_id,title_id,position,duration,updated_at) VALUES (?,'sintel',20,52,1)").bind(uid(name)),
    db.prepare("INSERT OR REPLACE INTO library_items (user_id,title_id,created_at) VALUES (?,'sintel',1)").bind(uid(name)),
    db.prepare("INSERT OR REPLACE INTO support_tickets (id,user_id,category,subject,message,created_at,updated_at) VALUES (?,?,'account','Fixture','Own private message',1,1)").bind(name + '-ticket', uid(name)),
    db.prepare("INSERT OR REPLACE INTO support_messages (id,ticket_id,user_id,message,created_at) VALUES (?,?,?,'Own private reply',1)").bind(name + '-reply', name + '-ticket', uid(name)),
  ]);
}
async function connect({ pending = false } = {}) {
  const verifier = randomBytes(32).toString('hex');
  const challenge = createHash('sha256').update(verifier).digest('hex');
  const created = await request('/api/client/devices', { user: 'viewer', method: 'POST', form: { action: 'connect', confirm: 'yes', label: 'Removal test app', challenge } });
  same(created.status, 200, 'Verified viewer creates its own fixture connection.');
  const code = created.json().code;
  if (pending) return { code, verifier };
  const activated = await request('/api/client/activate', { user: null, method: 'POST', json: { code, verifier } });
  same(activated.status, 200, 'An actual fixture app connects before account removal.');
  return { ...activated.json(), code, verifier };
}
async function helpers(beforeBatch) {
  const context = vm.createContext({ crypto: webcrypto, FormData, Date, JSON, Response, Request, URL, cache: fn => fn,
    now: () => Math.floor(Date.now() / 1000), row: first,
    database: () => ({ prepare: sql => db.prepare(sql), batch: async statements => { await beforeBatch?.(); return db.batch(statements); } }) });
  for (const file of ['lib/server/authorization.ts','lib/server/write-access.ts','lib/server/account-removal.ts']) {
    const source = await readFile(path.join(projectRoot, file), 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
      .replace(/^import[\s\S]*?;\n/gm, '').replace(/^export \{[^\n]*\}[^\n]*\n/gm, '').replace(/^export\s+/gm, '');
    vm.runInContext(code, context, { filename: file });
  }
  return vm.runInContext('({removeAccountData})', context);
}
try {
  runtime = await createVerificationRuntime({ persistRoot: path.join(temporary, 'fresh'), name: 'ahsan-account-removal', runtimeBindings: { STREAM_NATIVE_CLIENTS_ENABLED: '1' }, outboundService: () => { external++; throw new Error('External access is blocked in removal fixtures.'); } });
  origin = new URL(await runtime.ready); db = await runtime.getD1Database('DB');
  check(!(await rows("SELECT name FROM sqlite_master WHERE name='members'")).length, 'Only empty disposable storage is initialized.');
  const journal = JSON.parse(await readFile(path.join(projectRoot, 'drizzle/meta/_journal.json'), 'utf8'));
  for (const entry of journal.entries) await db.batch((await readFile(path.join(projectRoot, 'drizzle', entry.tag + '.sql'), 'utf8')).split('--> statement-breakpoint').map(sql => sql.trim()).filter(Boolean).map(sql => db.prepare(sql)));
  for (const user of ['owner','viewer','other']) same((await request('/profile', { user })).status, 200, 'Independent verified fixture identity initializes: ' + user);
  await seed(); await seed('other');
  await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,amount_minor,currency,created_at,updated_at) VALUES ('retained-invoice',?,'retained-request','safepay','sandbox',100,'USD',1,1)").bind(uid('viewer')).run();
  const billing = await rows('SELECT * FROM billing_orders');
  const other = await data('other');
  const form = await removalForm();
  const endpoint = '/api/admin/members/remove';
  for (const user of [null,'viewer','other']) same((await request(endpoint, { user, method: 'POST', form })).status, user ? 403 : 401, 'Only Owner may remove another account.');
  same((await request(endpoint, { method: 'POST', form, headers: { Origin: 'https://attacker.invalid' } })).status, 403, 'Cross-origin account removal is denied.');
  for (const patch of [{ confirm: 'no' }, { confirm_email: 'wrong@example.test' }, { expected_status: 'stale' }, { user_id: uid('owner') }])
    same((await request(endpoint, { method: 'POST', form: { ...form, ...patch } })).status, patch.expected_status ? 409 : patch.user_id ? 403 : 400, 'Wrong confirmation, stale target and Owner removal are refused.');
  const repeated = new URLSearchParams(form); repeated.append('user_id', uid('other'));
  same((await request(endpoint, { method: 'POST', body: repeated, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status, 400, 'A repeated target field cannot select another account.');
  const ownForm = { ...form, action: 'close-account' };
  same((await request('/api/account/manage', { user: 'other', method: 'POST', form: ownForm })).status, 403, 'Self-service removal cannot target another account.');
  same((await request('/api/account/manage', { method: 'POST', form: { ...await removalForm('owner'), action: 'close-account' } })).status, 403, 'Owner cannot close itself.');
  same(await data('other'), other, 'Refused requests preserve the other account.');
  const page = await request('/admin/users/' + uid('viewer') + '/remove', { headers: { Accept: 'text/html' } });
  same(page.status, 200, 'Owner opens the removal review without a mutation.');
  check(page.text.includes('name="confirm_email"') && page.text.includes('Billing and admin activity records remain'), 'The native form explains deletion and retained records.');
  same((await request('/admin/users/' + uid('viewer') + '/remove', { user: 'viewer' })).status, 404, 'Member cannot open Owner removal review.');

  const before = await data('viewer'), audits = (await first('SELECT COUNT(*) AS n FROM audit_events')).n;
  const snapshot = { user_id: form.user_id, email: form.email, role: form.expected_role, status: form.expected_status };
  const revoked = await helpers(async () => { await db.prepare("UPDATE settings SET value='new-owner-fixture' WHERE key='owner_user_id'").run(); });
  same(await revoked.removeAccountData(actor('owner'), snapshot, 'owner').then(() => 200, error => error.status), 403, 'Ownership lost immediately before commit cannot delete data.');
  same(await data('viewer'), before, 'The refused atomic removal preserves every viewer record.');
  same((await first('SELECT COUNT(*) AS n FROM audit_events')).n, audits, 'Refused atomic removal creates no success audit.');
  await db.prepare("UPDATE settings SET value=? WHERE key='owner_user_id'").bind(uid('owner')).run();
  const changed = await helpers(async () => { await db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(uid('viewer')).run(); });
  same(await changed.removeAccountData(actor('owner'), snapshot, 'owner').then(() => 200, error => error.status), 409, 'A target appointment before commit invalidates the old review.');
  same(await data('viewer'), before, 'A stale review cannot partly erase the account.');
  await db.prepare("UPDATE members SET role='member' WHERE user_id=?").bind(uid('viewer')).run();
  const promoted = await helpers(async () => { await db.prepare("UPDATE settings SET value=? WHERE key='owner_user_id'").bind(uid('viewer')).run(); });
  same(await promoted.removeAccountData(actor('viewer'), snapshot, 'self').then(() => 200, error => error.status), 403, 'Ownership transferred during self closure remains protected.');
  same(await data('viewer'), before, 'Pending self closure cannot erase the new Owner.');
  await db.prepare("UPDATE settings SET value=? WHERE key='owner_user_id'").bind(uid('owner')).run();

  const active = await connect(), pending = await connect({ pending: true });
  same((await request(endpoint,{user:null,method:'POST',form:await removalForm(),headers:{Authorization:'Bearer '+active.token}})).status,401,'Native viewer keys cannot invoke Owner account removal.');
  same((await request(endpoint, { method: 'POST', form: await removalForm() })).status, 200, 'Owner removes confirmed viewing data and disables access.');
  for (const table of ['profiles','watch_progress','library_items','support_tickets']) same((await rows('SELECT * FROM ' + table + ' WHERE user_id=?', uid('viewer'))).length, 0, 'Removal deletes only selected own data: ' + table);
  same((await rows("SELECT * FROM support_messages WHERE ticket_id='viewer-ticket'")).length, 0, 'Own support replies are deleted with their ticket.');
  const sessions = await rows('SELECT * FROM client_sessions WHERE user_id=?', uid('viewer'));
  check(sessions.length === 2 && sessions.every(item => item.revoked_at > 0 && !item.code_hash && !item.token_hash), 'Both pending and connected app secrets are permanently revoked.');
  same(await data('other'), other, 'Successful removal preserves the other account’s exact private records.');
  same(await rows('SELECT * FROM billing_orders'), billing, 'The exact pre-existing billing record remains.');
  same((await request('/profile', { user: 'viewer' })).status, 200, 'Restricted member can still reach account/support controls.');
  same((await first('SELECT status FROM members WHERE user_id=?', uid('viewer'))).status, 'suspended', 'Repeated verified login never reactivates a removed account.');
  same((await rows('SELECT * FROM profiles WHERE user_id=?', uid('viewer'))).length, 0, 'Read-only profile visit does not silently recreate deleted saved data.');
  const completedAudits = (await first('SELECT COUNT(*) AS n FROM audit_events')).n;
  same((await request(endpoint, { method: 'POST', form: await removalForm() })).status, 200, 'A reviewed already-removed account has an idempotent success result.');
  same((await first('SELECT COUNT(*) AS n FROM audit_events')).n, completedAudits, 'A completed removal retry does not create another success audit.');
  same((await request('/api/account/profile', { user: 'viewer', method: 'POST', form: { display_name: 'Revive myself' } })).status, 403, 'Removed member cannot recreate its profile through an ordinary write.');
  const statusForm = { ...await removalForm(), action: 'status', status: 'active' }; delete statusForm.confirm_email;
  same((await request('/api/admin/members', { method: 'POST', form: statusForm })).status, 200, 'Owner explicitly restores Active access.');
  same((await request('/api/client/account', { user: null, headers: { Authorization: 'Bearer ' + active.token } })).status, 401, 'Restoring access does not revive the old native bearer.');
  same((await request('/api/client/activate', { user: null, method: 'POST', json: pending })).status, 401, 'Restoring access does not revive an old pending approval.');

  await seed(); const self = await removalForm();
  same((await request('/settings/manage?action=close-account', { user: 'viewer', headers: { Accept: 'text/html' } })).status, 200, 'Member receives an accessible own-account confirmation screen.');
  same((await request('/api/account/manage', { user: 'viewer', method: 'POST', form: { ...self, action: 'close-account' } })).status, 200, 'Verified member closes its own website access.');
  same((await request('/settings/closed', { user: 'viewer' })).status, 200, 'Completion returns a real server-rendered account-access page.');
  same((await first('SELECT status FROM members WHERE user_id=?', uid('viewer'))).status, 'suspended', 'Self closure also retains a suspended stable account.');
  same((await rows('SELECT * FROM profiles WHERE user_id=?', uid('viewer'))).length, 0, 'Self closure deletes the saved profile.');
  same(await data('other'), other, 'Self-service closure preserves the second account.');
  await seed(); const suspensionApp = await connect();
  const suspend = { ...await removalForm(), action: 'status', status: 'suspended' }; delete suspend.confirm_email;
  same((await request('/api/admin/members', { method: 'POST', form: suspend })).status, 200, 'Access-only suspension remains available.');
  same((await rows('SELECT * FROM profiles WHERE user_id=?', uid('viewer'))).length, 1, 'Access-only suspension keeps viewing data.');
  check((await first('SELECT * FROM client_sessions WHERE id=?', suspensionApp.token.split('.')[1])).revoked_at > 0, 'Access-only suspension also revokes the old app.');
  await db.prepare('UPDATE client_sessions SET revoked_at=0,token_hash=? WHERE id=?').bind(createHash('sha256').update(suspensionApp.token).digest('hex'),suspensionApp.token.split('.')[1]).run();
  same((await request('/api/admin/members',{method:'POST',form:{...suspend,expected_status:'suspended'}})).status,200,'Re-confirming an already suspended legacy account still revokes its old app keys.');
  same((await first('SELECT token_hash FROM client_sessions WHERE id=?',suspensionApp.token.split('.')[1])).token_hash,'','Repeated suspension clears a preserved legacy bearer hash.');
  check(!(await rows('PRAGMA foreign_key_check')).length, 'All preserved fixture relationships remain valid.');
  same(external, 0, 'No production, provider or media network calls are made.');
} finally { try { if (runtime) await runtime.dispose(); } finally { await rm(temporary, { recursive: true, force: true }); } }
console.log('PASS: ' + checks + ' isolated account-removal, self-closure, stale-review, Owner-race, native-revocation and data-preservation checks.');
