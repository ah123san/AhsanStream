import type { TitleRow,EpisodeRow } from './catalog';
import { HttpError } from './authorization';
type RecordTable='titles'|'episodes';
type RecordValue=TitleRow|EpisodeRow;
const columns={
 titles:['id','title','type','year','duration','description','genres','language','status','poster_asset','poster_url','video_asset','video_url','subtitle_asset','subtitle_language','creator','age_rating','rights_notes','created_at','updated_at'],
 episodes:['id','title_id','season','number','title','duration','description','video_asset','video_url','subtitle_asset','subtitle_language']
} as const;
function values(record:RecordValue,table:RecordTable):(string|number|null)[] {
 const source=record as unknown as Record<string,unknown>;
 return columns[table].map(column=>{
  const value=source[column];
  if(value===null||typeof value==='string'||typeof value==='number')return value;
  throw new Error('The saved editor record could not be compared.');
 });
}
// A comparison token, not authentication. Catalog authorization stays server-side.
export async function editorVersion(record:RecordValue,table:RecordTable) {
 const bytes=new TextEncoder().encode(JSON.stringify(values(record,table))),digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function requireEditorVersion(form:FormData,record:RecordValue,table:RecordTable) {
 const version=form.get('editor_version');
 // Retain older API clients; all mutations also compare the just-read record atomically.
 if(version===null)return;
 if(typeof version!=='string'||!/^[a-f0-9]{64}$/.test(version))throw new HttpError('Reload this editor before saving.');
 if(version!==await editorVersion(record,table))throw new HttpError('This record changed since you opened it. Your changes were not saved. Keep a copy of your edits, then refresh and review the latest version.',409);
}
export function editorSnapshot(record:RecordValue,table:RecordTable) {
 return {clause:`EXISTS (SELECT 1 FROM ${table} WHERE ${columns[table].map(column=>`${column} IS ?`).join(' AND ')})`,values:values(record,table)};
}
