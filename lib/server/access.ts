import { cache } from 'react';
import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { database, row, now } from './storage';

// This email is used only to claim the initial owner ID from verified dispatch identity.
// After the claim, permissions are bound to the stable, Site-scoped ID.
export const INITIAL_OWNER_EMAIL='ahsanhameed451@gmail.com';
export const roles=['member','editor','support','admin'] as const;
export type Role=typeof roles[number]|'owner';
export type Permission='staff'|'catalog'|'support'|'analytics'|'owner';
export type MemberRow={user_id:string;email:string;name:string;role:string;status:string;joined_at:number;last_seen_at:number};
export type Access={role:Role;status:'active'|'suspended';owner:boolean;staff:boolean;catalog:boolean;support:boolean;analytics:boolean};

export const getAccess=cache(async(user:ChatGPTUser):Promise<Access>=>{
 if(user.clientSessionId){
  const current=await row<{allowed:number}>("SELECT (EXISTS (SELECT 1 FROM settings WHERE key='owner_user_id' AND value=?) OR EXISTS (SELECT 1 FROM members WHERE user_id=? AND status='active' AND role IN ('member','editor','support','admin'))) AS allowed",user.userId,user.userId);
  return {role:'member',status:current?.allowed===1?'active':'suspended',owner:false,staff:false,catalog:false,support:false,analytics:false};
 }
 let owner=await row<{value:string}>("SELECT value FROM settings WHERE key='owner_user_id'");
 if(!owner&&user.email.toLowerCase()===INITIAL_OWNER_EMAIL){
  await database().prepare("INSERT INTO settings (key,value) VALUES ('owner_user_id',?) ON CONFLICT(key) DO NOTHING").bind(user.userId).run();
  owner=await row<{value:string}>("SELECT value FROM settings WHERE key='owner_user_id'");
 }
 const email=user.email.toLowerCase(),name=(user.fullName||user.displayName||email).slice(0,160),time=now();
 let member=await row<MemberRow>('SELECT * FROM members WHERE user_id=?',user.userId);
 if(!member){
  await database().prepare("INSERT INTO members (user_id,email,name,role,status,joined_at,last_seen_at) VALUES (?,?,?,'member','active',?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,name=excluded.name").bind(user.userId,email,name,time,time).run();
  member=await row<MemberRow>('SELECT * FROM members WHERE user_id=?',user.userId);
 }else if(member.email!==email||member.name!==name||member.last_seen_at<time-300){
  await database().prepare('UPDATE members SET email=?,name=?,last_seen_at=? WHERE user_id=?').bind(email,name,time,user.userId).run();
 }
 const isOwner=owner?.value===user.userId;
 const knownRole=roles.includes(member?.role as typeof roles[number]);
 const role:Role=isOwner?'owner':knownRole?member!.role as Role:'member';
 // Only an explicitly active, recognized account may use viewer/staff access.
 // Invalid restored/manual values must not silently become active staff.
 const status=isOwner?'active':member?.status==='active'&&knownRole?'active':'suspended';
 return {role,status,owner:isOwner,staff:status==='active'&&role!=='member',catalog:status==='active'&&['owner','admin','editor'].includes(role),support:status==='active'&&['owner','admin','support'].includes(role),analytics:status==='active'&&['owner','admin'].includes(role)};
});
export function permits(access:Access,permission:Permission){return access[permission];}
