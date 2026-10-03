import { database } from './storage';
import { HttpError } from './authorization';

export async function exportBackup(full=false){
 const tables=['titles','episodes','assets','settings',...(full?['members','profiles','library_items','watch_progress','support_tickets','support_messages','audit_events','catalog_backups']:[])];
 const db=database(),results=await db.batch(tables.map(table=>{
  if(table==='assets')return db.prepare("SELECT id,owner_id,object_key,name,kind,content_type,size,status,created_at FROM assets WHERE status='ready' LIMIT 10001");
  if(table==='catalog_backups')return db.prepare("SELECT * FROM catalog_backups WHERE status='ready' LIMIT 10001");
  if(table==='settings'&&!full)return db.prepare("SELECT key,value FROM settings WHERE key IN ('show_samples','site_notice','playback_paused')");
  return db.prepare('SELECT * FROM '+table+' LIMIT 10001');
 }));
 const data:Record<string,unknown[]>={};results.forEach((result,index)=>{if(result.results.length>10000)throw new HttpError('This database is too large for the browser export. Use a provider-level database backup.',413);data[tables[index]]=result.results;});
 const notes=['This JSON includes database records and a media manifest, not video or image bytes.','Download each ready media file separately. A copy on different hosting needs new storage bindings and authentication mapping.'];
 if(full)notes.push('Ready saved catalog-copy records are included. Download their JSON files separately from Saved backups. Interrupted copies and temporary recovery previews are excluded.');
 const exportedAt=new Date().toISOString(),payload={format:'ahsan-stream-backup',version:1,exportedAt,scope:full?'full':'catalog',mediaIncluded:false,incompleteUploadsIncluded:false,savedCatalogCopiesIncluded:full,incompleteCatalogCopiesIncluded:false,temporaryRecoveryPreviewsIncluded:false,notes,tables:data};
 const content=JSON.stringify(payload,null,2),bytes=new TextEncoder().encode(content);if(bytes.length>25*1024*1024)throw new HttpError('This export is too large. Use a provider-level database backup.',413);
 return {content,bytes,payload};
}
