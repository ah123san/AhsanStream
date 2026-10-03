import type { Query } from './browse';

export const mediaKinds = ['video','poster','subtitle'] as const;
export type MediaKind = typeof mediaKinds[number];
export type MediaOption = {id:string;name:string;kind:MediaKind;content_type:string;size:number;created_at:number};
export type MediaSelection = Record<MediaKind,string>;
export const mediaPickerPageSize = 20;
export type MediaPickerFilters = {kind:MediaKind;q:string;page:number};
export type MediaPickerResult = MediaPickerFilters & {files:MediaOption[];total:number;pages:number;pageSize:number};
export const mediaPickFields = ['title_video_asset','title_poster_asset','title_subtitle_asset','episode_video_asset','episode_subtitle_asset'] as const;
export type MediaPickField = typeof mediaPickFields[number];
const safeId = /^[a-zA-Z0-9_.-]{1,80}$/;
const reserved = new Set(['new','media','dashboard','users','support','operations','handover','activity','checks']);

export function mediaPickerFilters(query:Query):MediaPickerFilters|null {
 const kind=query.kind;
 if(typeof kind!=='string'||!mediaKinds.includes(kind as MediaKind))return null;
 const q=typeof query.q==='string'?query.q.trim().slice(0,200):'';
 const raw=typeof query.page==='string'?Number(query.page):1;
 return {kind:kind as MediaKind,q,page:Number.isFinite(raw)?Math.max(1,Math.min(10000,Math.floor(raw)||1)):1};
}

// Selection links only return to catalog editors. They never save a record.
export function mediaPickerReturn(raw:unknown):string {
 const fallback='/admin/new';
 if(typeof raw!=='string'||raw.length>1400||!raw.startsWith('/')||raw.startsWith('//'))return fallback;
 try {
  const url=new URL(raw,'https://return.invalid'),id=url.pathname.match(/^\/admin\/([a-zA-Z0-9_.-]{1,80})$/)?.[1];
  if(url.origin!=='https://return.invalid'||url.hash||!id||(id!=='new'&&reserved.has(id)))return fallback;
  const allowed=id==='new'?['type',...mediaPickFields.filter(key=>key.startsWith('title_'))]:['season','ep_page','episode',...mediaPickFields];
  for(const key of url.searchParams.keys()) {
   const values=url.searchParams.getAll(key);if(!allowed.includes(key)||values.length!==1)return fallback;
   const value=values[0];
   if(key==='type'&&!['movie','series'].includes(value))return fallback;
   if(key==='episode'&&!safeId.test(value))return fallback;
   if(key==='season'&&(!/^\d+$/.test(value)||Number(value)<1||Number(value)>999))return fallback;
   if(key==='ep_page'&&(!/^\d+$/.test(value)||Number(value)<1||Number(value)>10000))return fallback;
   if(mediaPickFields.includes(key as MediaPickField)&&value&&!safeId.test(value))return fallback;
  }
  return url.pathname+(url.searchParams.size?'?'+url.searchParams:'');
 }catch{return fallback;}
}
export function mediaPickerUrl(field:MediaPickField,returnTo:string,filters?:MediaPickerFilters) {
 const kind=field.split('_')[1];
 const query=new URLSearchParams({field,kind,return_to:mediaPickerReturn(returnTo)});
 if(filters?.q)query.set('q',filters.q);
 if(filters?.page&&filters.page>1)query.set('page',String(filters.page));
 return '/admin/media/pick?'+query;
}
export function mediaSelectionUrl(field:MediaPickField,id:string,returnTo:string) {
 const url=new URL(mediaPickerReturn(returnTo),'https://return.invalid');
 if(url.pathname==='/admin/new'&&field.startsWith('episode_'))return '/admin/new';
 url.searchParams.set(field,id);
 return url.pathname+'?'+url.searchParams+(field.startsWith('episode_')?'#episode-form':'#title-form');
}
export function mediaSize(bytes:number) {
 return bytes<1048576?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1048576).toFixed(1)} MB`;
}
