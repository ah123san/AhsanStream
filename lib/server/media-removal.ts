import type { ChatGPTUser } from '@/app/chatgpt-auth';
import { HttpError } from './authorization';
import { row,database,bucket,now } from './storage';
import type { AssetRow } from './upload';
import { mediaUse } from './media-use';
import { requireWriteAccess,writePermission } from './write-access';
export async function removeUnusedMedia(user:ChatGPTUser,id:string,expectedStatus?:string,action='media.delete') {
 await requireWriteAccess(user);const access=writePermission(user);
 const asset=await row<AssetRow>('SELECT * FROM assets WHERE id=?',id);if(!asset)throw new HttpError('File not found.',404);
 if(expectedStatus&&asset.status!==expectedStatus)throw new HttpError('This upload changed. Refresh the media library before removing it.',409);
 const used=await row<{id:string}>(`SELECT id FROM assets WHERE id=? AND ${mediaUse('assets.id')}`,id);
 if(used)throw new HttpError('This file is used by a title or episode. Remove it from that title first.');
 // Reserve deletion before touching storage. Catalog/recovery/upload writers
 // cannot attach or complete an upload while its removal is pending.
 const reserved=await database().prepare(`UPDATE assets SET status='deleting' WHERE id=? AND object_key=? AND status=? AND NOT (${mediaUse('assets.id')}) AND ${access.clause}`).bind(id,asset.object_key,asset.status,...access.values).run();
 if(reserved.meta.changes!==1){await requireWriteAccess(user);throw new HttpError('This file changed or is now in use. Refresh the media library.',409);}
 try{
  if(asset.upload_id){
   try{await bucket().resumeMultipartUpload(asset.object_key,asset.upload_id).abort();}
   catch(error){if(!/\(10024\)\s*$/.test(String(error)))throw error;} // R2 NoSuchUpload; already completed/aborted.
  }
  await bucket().delete(asset.object_key);
 }catch{throw new HttpError('File removal started, but storage cleanup could not be confirmed. Open the media library and choose Finish removal to retry.',503);}
 const eventId=crypto.randomUUID(),results=await database().batch([
  database().prepare(`INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM assets WHERE id=? AND status='deleting' AND object_key=? AND NOT (${mediaUse('assets.id')}))`).bind(eventId,user.userId,user.email,action,id,JSON.stringify({name:asset.name}),now(),id,asset.object_key),
  database().prepare("DELETE FROM assets WHERE id=? AND status='deleting' AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)").bind(id,eventId)
 ]);
 if(results[1].meta.changes!==1){const remaining=await row<{id:string}>('SELECT id FROM assets WHERE id=?',id);if(remaining)throw new HttpError('File cleanup needs another check. Refresh the media library.',409);}
}
