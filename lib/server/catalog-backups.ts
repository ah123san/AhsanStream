import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { HttpError } from './authorization';
import { exportBackup } from './backup-export';
import { database,bucket,row,rows,now } from './storage';

export const SAVED_BACKUP_LIMIT=5*1024*1024;
export const SAVED_BACKUP_COUNT=10;
export type SavedBackup={id:string;owner_id:string;object_key:string;filename:string;status:string;size:number;sha256:string;title_count:number;episode_count:number;created_at:number};
export function backupId(value:string){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value))throw new HttpError('Choose a valid saved backup.');return value;}
export const savedBackups=(ownerId:string)=>rows<SavedBackup>('SELECT * FROM catalog_backups WHERE owner_id=? ORDER BY created_at DESC,rowid DESC LIMIT 10',ownerId);
export const savedBackup=(ownerId:string,id:string)=>row<SavedBackup>('SELECT * FROM catalog_backups WHERE id=? AND owner_id=?',backupId(id),ownerId);
async function hash(bytes:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.slice().buffer))).map(value=>value.toString(16).padStart(2,'0')).join('');}
function event(user:ChatGPTUser,action:string,backup:SavedBackup,readyOnly=false){
 return database().prepare("INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM catalog_backups WHERE id=? AND owner_id=? AND object_key=? AND (?=0 OR status='ready'))").bind(crypto.randomUUID(),user.userId,user.email,action,backup.id,JSON.stringify({filename:backup.filename,titles:backup.title_count,episodes:backup.episode_count,size:backup.size}),now(),backup.id,user.userId,backup.object_key,readyOnly?1:0);
}
export async function createSavedBackup(user:ChatGPTUser,id:string){
 backupId(id);const existing=await savedBackup(user.userId,id);
 if(existing){if(existing.status==='ready')return existing;throw new HttpError('This backup is incomplete. Refresh the list; remove an interrupted copy before creating another.',409);}
 const {bytes,payload}=await exportBackup();if(bytes.length>SAVED_BACKUP_LIMIT)throw new HttpError('Stored catalog copies are limited to 5 MB. Download a catalog export instead.',413);
 const backup:SavedBackup={id,owner_id:user.userId,object_key:`catalog-backups/${crypto.randomUUID()}.json`,filename:`ahsan-stream-catalog-${payload.exportedAt.replace(/[:.]/g,'-')}.json`,status:'creating',size:bytes.length,sha256:await hash(bytes),title_count:payload.tables.titles.length,episode_count:payload.tables.episodes.length,created_at:now()};
 const reservation=await database().prepare("INSERT INTO catalog_backups (id,owner_id,object_key,filename,status,size,sha256,title_count,episode_count,created_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM catalog_backups WHERE owner_id=?)<? ON CONFLICT(id) DO NOTHING").bind(backup.id,user.userId,backup.object_key,backup.filename,'creating',backup.size,backup.sha256,backup.title_count,backup.episode_count,backup.created_at,user.userId,SAVED_BACKUP_COUNT).run();
 if(!reservation.meta.changes){const duplicate=await savedBackup(user.userId,id);if(duplicate?.status==='ready')return duplicate;throw new HttpError(duplicate?'A copy is already being created. Refresh the list.':'Keep up to 10 stored copies. Download and remove an older copy first.',409);}
 try{
  await bucket().put(backup.object_key,bytes,{httpMetadata:{contentType:'application/json'}});
  const result=await database().batch([database().prepare("UPDATE catalog_backups SET status='ready' WHERE id=? AND owner_id=? AND object_key=? AND status='creating'").bind(id,user.userId,backup.object_key),event(user,'backup.save',backup,true)]);
  if(!result[0].meta.changes){await bucket().delete(backup.object_key);throw new HttpError('The incomplete backup was removed. Create a new copy.',409);}
  return {...backup,status:'ready'};
 }catch(error){
  // A lost response must not turn an already committed backup into a failed copy.
  const committed=await savedBackup(user.userId,id);if(committed?.status==='ready')return committed;
  await database().prepare("UPDATE catalog_backups SET status='failed' WHERE id=? AND owner_id=? AND object_key=? AND status='creating'").bind(id,user.userId,backup.object_key).run();throw error;
 }
}
export async function readSavedBackup(user:ChatGPTUser,id:string){
 const backup=await savedBackup(user.userId,id);if(!backup)throw new HttpError('Saved backup not found.',404);if(backup.status!=='ready')throw new HttpError('This copy is not complete. Create another backup.',409);
 const object=await bucket().get(backup.object_key);if(!object)throw new HttpError('The saved file is unavailable. Use a separate downloaded copy.',404);
 if(object.size!==backup.size||object.size>SAVED_BACKUP_LIMIT){await object.body.cancel();throw new HttpError('Backup size verification failed. Use another copy.',409);}
 const bytes=new Uint8Array(await object.arrayBuffer());if(await hash(bytes)!==backup.sha256)throw new HttpError('Backup integrity verification failed. Use another copy.',409);
 return {backup,bytes,content:new TextDecoder().decode(bytes)};
}
export async function removeSavedBackup(user:ChatGPTUser,id:string){
 const backup=await savedBackup(user.userId,id);if(!backup)return;
 if(backup.status==='creating'&&now()-backup.created_at<15*60)throw new HttpError('This copy is still being created. Refresh the list; interrupted copies can be removed after 15 minutes.',409);
 await bucket().delete(backup.object_key);
 await database().batch([event(user,'backup.remove',backup),database().prepare('DELETE FROM catalog_backups WHERE id=? AND owner_id=? AND object_key=?').bind(id,user.userId,backup.object_key)]);
}
