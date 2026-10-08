import { env } from 'cloudflare:workers';
import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { HttpError } from './authorization';
import { database, now, row, rows } from './storage';
import { writePermission, requireWriteAccess } from './write-access';
export function nativeClientsEnabled() { return (env as unknown as Record<string, unknown>).STREAM_NATIVE_CLIENTS_ENABLED === '1'; }
export function requireNativeClients() { if (!nativeClientsEnabled())
    throw new HttpError('App connection is not available yet. Use the website.', 503); }
export async function sha256(value: string) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(n => n.toString(16).padStart(2, '0')).join(''); }
const randomSecret = () => [...crypto.getRandomValues(new Uint8Array(32))].map(n => n.toString(16).padStart(2, '0')).join('');
export type ClientSession = {
    id: string;
    user_id: string;
    email: string;
    name: string;
    label: string;
    challenge: string;
    code_hash: string;
    token_hash: string;
    created_at: number;
    activated_at: number;
    expires_at: number;
    revoked_at: number;
    last_seen_at: number;
};
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
function credentialId(value: unknown, prefix: 'ac1' | 'as1') {
    if (typeof value !== 'string')
        throw new HttpError('Invalid app connection credential.', 401);
    const match = value.match(new RegExp(String.raw `^${prefix}\.(${UUID})\.[0-9a-f]{64}$`));
    if (!match)
        throw new HttpError('Invalid app connection credential.', 401);
    return match[1];
}
export async function createClientConnection(user: ChatGPTUser, challenge: string, label: string) {
    requireNativeClients();
    if (user.clientSessionId)
        throw new HttpError('Confirm this connection on the website.', 403);
    if (!/^[0-9a-f]{64}$/.test(challenge) || !label.trim() || label.length > 80 || /[\u0000-\u001f\u007f]/.test(label))
        throw new HttpError('Open the connection link supplied by your app.');
    const id = crypto.randomUUID(), code = `ac1.${id}.${randomSecret()}`, time = now(), guard = writePermission(user, 'viewer');
    const result = await database().prepare(`INSERT INTO client_sessions (id,user_id,email,name,label,challenge,code_hash,token_hash,created_at,activated_at,expires_at,revoked_at,last_seen_at)
 SELECT ?,?,?,?,?,?,?,'',?,0,?,0,0 WHERE ${guard.clause} AND (SELECT COUNT(*) FROM client_sessions WHERE user_id=? AND revoked_at=0 AND expires_at>?)<12`).bind(id, user.userId, user.email, user.displayName.slice(0, 160), label.trim(), challenge, await sha256(code), time, time + 600, ...guard.values, user.userId, time).run();
    if (result.meta.changes !== 1) {
        await requireWriteAccess(user, 'viewer');
        throw new HttpError('Disconnect an old app before connecting another device.', 409);
    }
    return { code, expiresAt: time + 600 };
}
export async function redeemClientConnection(code: unknown, verifier: unknown) {
    requireNativeClients();
    const id = credentialId(code, 'ac1');
    if (typeof verifier !== 'string' || !/^[0-9a-f]{64}$/.test(verifier))
        throw new HttpError('Return to the same app to connect.', 401);
    const record = await row<ClientSession>('SELECT * FROM client_sessions WHERE id=?', id), time = now();
    if (!record || record.activated_at || record.revoked_at || record.expires_at <= time || record.challenge !== await sha256(verifier) || record.code_hash !== await sha256(code as string))
        throw new HttpError('Connection code expired or is unavailable. Start again in your app.', 401);
    const token = `as1.${id}.${randomSecret()}`, expiresAt = time + 30 * 86400, guard = writePermission({ userId: record.user_id }, 'viewer');
    const result = await database().prepare(`UPDATE client_sessions SET token_hash=?,code_hash='',activated_at=?,expires_at=?,last_seen_at=? WHERE id=? AND code_hash=? AND challenge=? AND activated_at=0 AND revoked_at=0 AND expires_at>? AND ${guard.clause}`).bind(await sha256(token), time, expiresAt, time, id, record.code_hash, record.challenge, time, ...guard.values).run();
    if (result.meta.changes !== 1)
        throw new HttpError('Connection code expired or is unavailable. Start again in your app.', 401);
    return { token, expiresAt, scope: 'viewer' as const };
}
export async function clientSessionUser(request: Request): Promise<ChatGPTUser> {
    requireNativeClients();
    const authorization = request.headers.get('authorization');
    if (!authorization?.startsWith('Bearer '))
        throw new HttpError('Connect your app to the website.', 401);
    const token = authorization.slice(7), id = credentialId(token, 'as1'), record = await row<ClientSession>('SELECT * FROM client_sessions WHERE id=?', id), time = now();
    if (!record || !record.activated_at || record.revoked_at || record.expires_at <= time || record.token_hash !== await sha256(token))
        throw new HttpError('App access expired or was disconnected. Connect again.', 401);
    const user = { userId: record.user_id, email: record.email, displayName: record.name, fullName: null, clientSessionId: id };
    await requireWriteAccess(user, 'viewer');
    if (record.last_seen_at < time - 300) {
        const guard = writePermission(user, 'viewer');
        await database().prepare(`UPDATE client_sessions SET last_seen_at=? WHERE id=? AND ${guard.clause}`).bind(time, id, ...guard.values).run();
        await requireWriteAccess(user, 'viewer');
    }
    return user;
}
export async function ownClientConnections(userId: string) {
    return rows<Pick<ClientSession, 'id' | 'label' | 'created_at' | 'activated_at' | 'expires_at' | 'revoked_at' | 'last_seen_at'>>('SELECT id,label,created_at,activated_at,expires_at,revoked_at,last_seen_at FROM client_sessions WHERE user_id=? ORDER BY (revoked_at=0 AND expires_at>?) DESC,created_at DESC LIMIT 100', userId, now());
}
export async function revokeClientConnection(userId: string, id: string) {
    if (!new RegExp(`^${UUID}$`).test(id))
        throw new HttpError('Connected app not found.', 404);
    if (!await row<{
        id: string;
    }>('SELECT id FROM client_sessions WHERE id=? AND user_id=?', id, userId))
        throw new HttpError('Connected app not found.', 404);
    await database().prepare("UPDATE client_sessions SET revoked_at=?,token_hash='',code_hash='' WHERE id=? AND user_id=? AND revoked_at=0").bind(now(), id, userId).run();
}
