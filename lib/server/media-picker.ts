import type { Query } from '@/lib/browse';
import { mediaKinds,mediaPickerPageSize,type MediaKind,type MediaOption,type MediaSelection,type MediaPickerFilters,type MediaPickerResult } from '@/lib/media-picker';
import { database } from './storage';

const columns='id,name,kind,content_type,size,created_at';
// A ready record still needs the correct metadata. File presence is checked on publication.
const ready="status='ready' AND typeof(size)='integer' AND size>0 AND ((kind='video' AND content_type='video/mp4') OR (kind='poster' AND content_type IN ('image/jpeg','image/png','image/webp')) OR (kind='subtitle' AND content_type='text/vtt'))";
export type MediaChoices = {recent:Record<MediaKind,MediaOption[]>;selected:MediaOption[];totals:Record<MediaKind,number>};
type ExistingSelection = {video_asset?:string|null;poster_asset?:string|null;subtitle_asset?:string|null}|null|undefined;
const originalSelection=(value:ExistingSelection):MediaSelection=>({video:value?.video_asset||'',poster:value?.poster_asset||'',subtitle:value?.subtitle_asset||''});

export async function mediaFormChoices(query:Query,entries:{prefix:'title'|'episode';value?:ExistingSelection}[]) {
 const selections=entries.map(entry=>originalSelection(entry.value)),ids=new Set<string>();let warning=false;
 for(let index=0;index<entries.length;index++)for(const kind of mediaKinds) {
  if(entries[index].prefix==='episode'&&kind==='poster')continue;
  const raw=query[`${entries[index].prefix}_${kind}_asset`];
  if(raw!==undefined) {
   if(typeof raw==='string'&&(!raw||/^[a-zA-Z0-9_.-]{1,80}$/.test(raw)))selections[index][kind]=raw;
   else warning=true;
  }
  if(selections[index][kind])ids.add(selections[index][kind]);
  if(originalSelection(entries[index].value)[kind])ids.add(originalSelection(entries[index].value)[kind]);
 }
 const db=database(),result=await db.batch([
  db.prepare(`SELECT kind,COUNT(*) AS n FROM assets WHERE ${ready} GROUP BY kind`),
  ...mediaKinds.map(kind=>db.prepare(`SELECT ${columns} FROM assets WHERE ${ready} AND kind=? ORDER BY created_at DESC,rowid DESC LIMIT ?`).bind(kind,mediaPickerPageSize)),
  db.prepare(`SELECT ${columns} FROM assets WHERE ${ready} AND id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify([...ids]))
 ]);
 const selected=result[4].results as MediaOption[],totals:Record<MediaKind,number>={video:0,poster:0,subtitle:0};
 for(const record of result[0].results as {kind:MediaKind;n:number}[])totals[record.kind]=record.n;
 for(let index=0;index<entries.length;index++)for(const kind of mediaKinds) {
  const field=`${entries[index].prefix}_${kind}_asset`,id=selections[index][kind];
  if(query[field]!==undefined&&id&&!selected.some(file=>file.id===id&&file.kind===kind)) {
   selections[index][kind]=originalSelection(entries[index].value)[kind];warning=true;
  }
 }
 const choices:MediaChoices={recent:{video:result[1].results as MediaOption[],poster:result[2].results as MediaOption[],subtitle:result[3].results as MediaOption[]},selected,totals};
 return {choices,selections,warning};
}
export async function searchMedia(filters:MediaPickerFilters):Promise<MediaPickerResult> {
 const db=database(),where=`${ready} AND kind=? AND instr(lower(name),lower(?))>0`;
 // A single batch gives the count and bounded rows the same snapshot, including page clamping.
 const result=await db.batch([
  db.prepare(`SELECT COUNT(*) AS n FROM assets WHERE ${where}`).bind(filters.kind,filters.q),
  db.prepare(`SELECT ${columns} FROM assets WHERE ${where} ORDER BY created_at DESC,rowid DESC LIMIT ? OFFSET min(?,max(0,CAST(((SELECT COUNT(*) FROM assets WHERE ${where})-1)/? AS INTEGER)))*?`).bind(filters.kind,filters.q,mediaPickerPageSize,filters.page-1,filters.kind,filters.q,mediaPickerPageSize,mediaPickerPageSize)
 ]);
 const total=(result[0].results[0] as {n:number}).n,pages=Math.max(1,Math.ceil(total/mediaPickerPageSize));
 return {...filters,page:Math.min(filters.page,pages),pages,total,pageSize:mediaPickerPageSize,files:result[1].results as MediaOption[]};
}
