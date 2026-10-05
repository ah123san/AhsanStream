import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { readPreferences,type Preferences } from '@/lib/preferences';
import { database,row,now } from './storage';
import { HttpError } from './authorization';
import { writePermission } from './write-access';

type Viewer=Pick<ChatGPTUser,'userId'|'email'|'fullName'>;
type Snapshot={allowed:number;present:number;preferences:string|null};
const attempts=3;
const changedAccess=()=>new HttpError('Your website permissions changed. Refresh and review your current access before trying again.',403);
function permitted(result:D1Result){
 const state=result.results[0] as {allowed:number}|undefined;
 if(!state||![0,1].includes(state.allowed))throw new Error('Viewer permission snapshot is incomplete.');
 if(state.allowed!==1)throw changedAccess();
}
function accessStatement(user:Pick<ChatGPTUser,'userId'>){
 const guard=writePermission(user,'viewer');return database().prepare('SELECT '+guard.clause+' AS allowed').bind(...guard.values);
}
async function preferencesSnapshot(user:Pick<ChatGPTUser,'userId'>){
 const guard=writePermission(user,'viewer');
 const state=await row<Snapshot>(`SELECT ${guard.clause} AS allowed,EXISTS(SELECT 1 FROM profiles WHERE user_id=?) AS present,(SELECT preferences FROM profiles WHERE user_id=?) AS preferences`,...guard.values,user.userId,user.userId);
 if(!state)throw new Error('Account settings snapshot is incomplete.');
 if(state.allowed!==1)throw changedAccess();return state;
}
function snapshotGuard(user:Pick<ChatGPTUser,'userId'>,snapshot:Snapshot){
 return snapshot.present?{clause:'EXISTS(SELECT 1 FROM profiles WHERE user_id=? AND preferences IS ?)',values:[user.userId,snapshot.preferences]}:{clause:'NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=?)',values:[user.userId]};
}
function preferenceObject(raw:string|null):Record<string,unknown>{
 try{const value=JSON.parse(raw||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))return value;}catch{}
 return {};
}
// Exact raw-value comparison preserves concurrent sections and JavaScript's
// last-key JSON semantics. No cached preference or second-resolution timestamp
// can authorize a later save. Unknown valid fields stay in the same document.
export async function savePreferences(user:Viewer,patch:Partial<Preferences>){
 for(let attempt=0;attempt<attempts;attempt++){
  const snapshot=await preferencesSnapshot(user),guard=writePermission(user,'viewer'),version=snapshotGuard(user,snapshot);
  const preferences=JSON.stringify({...preferenceObject(snapshot.preferences),...patch}),time=now();
  const saved=database().prepare(`INSERT INTO profiles (user_id,display_name,preferences,created_at,updated_at) SELECT ?,?,?,?,? WHERE ${guard.clause} AND ${version.clause} ON CONFLICT(user_id) DO UPDATE SET preferences=excluded.preferences,updated_at=excluded.updated_at`).bind(user.userId,(user.fullName||user.email.split('@')[0]).slice(0,80),preferences,time,time,...guard.values,...version.values);
  const result=await database().batch([saved,accessStatement(user)]);permitted(result[1]);
  if(result[0].meta.changes)return;
 }
 throw new HttpError('Your settings changed while saving. Your changes were not saved. Please retry this section.',409);
}
export async function saveProfile(user:Pick<ChatGPTUser,'userId'>,name:string,color:string,style:string){
 const guard=writePermission(user,'viewer'),time=now();
 const saved=database().prepare(`INSERT INTO profiles (user_id,display_name,avatar_color,avatar_style,preferences,created_at,updated_at) SELECT ?,?,?,?,'{}',?,? WHERE ${guard.clause} ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,avatar_color=excluded.avatar_color,avatar_style=excluded.avatar_style,updated_at=excluded.updated_at`).bind(user.userId,name,color,style,time,time,...guard.values);
 const result=await database().batch([saved,accessStatement(user)]);permitted(result[1]);
 if(!result[0].meta.changes)throw new Error('Profile save was incomplete.');
}
export async function saveLibraryItem(user:Pick<ChatGPTUser,'userId'>,titleId:string,action:'add'|'remove'){
 const guard=writePermission(user,'viewer');
 const saved=action==='add'?database().prepare(`INSERT INTO library_items (user_id,title_id,created_at) SELECT ?,?,? WHERE ${guard.clause} ON CONFLICT(user_id,title_id) DO NOTHING`).bind(user.userId,titleId,now(),...guard.values):database().prepare(`DELETE FROM library_items WHERE user_id=? AND title_id=? AND ${guard.clause}`).bind(user.userId,titleId,...guard.values);
 const result=await database().batch([saved,accessStatement(user)]);permitted(result[1]);
 // Already added/removed is a successful own-account retry, with current access.
}
export async function saveWatchProgress(user:Pick<ChatGPTUser,'userId'>,titleId:string,episodeId:string,position:number,duration:number){
 for(let attempt=0;attempt<attempts;attempt++){
  const snapshot=await preferencesSnapshot(user);
  if(!readPreferences(snapshot.preferences).historyEnabled)return {saved:false,disabled:true};
  const guard=writePermission(user,'viewer'),version=snapshotGuard(user,snapshot);
  const saved=database().prepare(`INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) SELECT ?,?,?,?,?,? WHERE ${guard.clause} AND ${version.clause} ON CONFLICT(user_id,title_id,episode_id) DO UPDATE SET position=excluded.position,duration=excluded.duration,updated_at=excluded.updated_at`).bind(user.userId,titleId,episodeId,Math.min(position,duration),duration,now(),...guard.values,...version.values);
  const result=await database().batch([saved,accessStatement(user)]);permitted(result[1]);
  if(result[0].meta.changes)return {saved:true};
 }
 throw new HttpError('Your privacy settings changed while saving progress. Please retry.',409);
}
