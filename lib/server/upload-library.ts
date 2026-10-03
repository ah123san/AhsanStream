import { database } from './storage';
import type { MediaKind } from '@/lib/media-picker';
export type UploadChoice={id:string;name:string;kind:MediaKind;size:number};
export type UploadChoices={recent:UploadChoice[];selected:UploadChoice|null;warning:boolean};
export async function ownUploadChoices(userId:string,raw:unknown):Promise<UploadChoices> {
 const requested=typeof raw==='string'?raw.trim():'',valid=/^[a-zA-Z0-9_.-]{1,80}$/.test(requested),db=database();
 const where="owner_id=? AND status='uploading' AND kind IN ('video','poster','subtitle') AND size>0",columns='id,name,kind,size';
 const statements=[db.prepare(`SELECT ${columns} FROM assets WHERE ${where} ORDER BY created_at DESC,rowid DESC LIMIT 50`).bind(userId)];
 if(valid)statements.push(db.prepare(`SELECT ${columns} FROM assets WHERE ${where} AND id=?`).bind(userId,requested));
 const results=await db.batch(statements),selected=(results[1]?.results as UploadChoice[]|undefined)?.[0]||null;
 return {recent:results[0].results as UploadChoice[],selected,warning:raw!==undefined&&raw!==''&&(!valid||!selected)};
}
