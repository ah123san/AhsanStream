import type { ChatGPTUser } from '@/app/chatgpt-auth';
import type { Permission } from './access';
import { HttpError } from './authorization';
import { row } from './storage';

type WritePermission=Permission|'viewer';
const writeRoles:Record<Exclude<WritePermission,'owner'>,readonly string[]>={viewer:['member','editor','support','admin'],staff:['editor','support','admin'],catalog:['editor','admin'],support:['support','admin'],analytics:['admin']};
// Values come from verified identity; permission/role literals are internal.
// Include this predicate in the same transaction as the mutation. A cached
// request-entry permission check cannot authorize a later write after revocation.
export function writePermission(user:Pick<ChatGPTUser,'userId'>,permission:WritePermission='catalog'){
 const owner="EXISTS (SELECT 1 FROM settings WHERE key='owner_user_id' AND value=?)";
 if(permission==='owner')return {clause:owner,values:[user.userId]};
 return {clause:`(${owner} OR EXISTS (SELECT 1 FROM members WHERE user_id=? AND status='active' AND role IN (${writeRoles[permission].map(role=>`'${role}'`).join(',')})))`,values:[user.userId,user.userId]};
}
// Deliberately uncached and read-only: no member/bootstrap/last-seen writes.
export async function requireWriteAccess(user:Pick<ChatGPTUser,'userId'>,permission:WritePermission='catalog'){
 const guard=writePermission(user,permission),current=await row<{allowed:number}>(`SELECT ${guard.clause} AS allowed`,...guard.values);
 if(current?.allowed!==1)throw new HttpError('Your website permissions changed. Refresh and review your current access before trying again.',403);
}
