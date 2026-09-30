import { env } from 'cloudflare:workers';
export function database(): D1Database { if(!env.DB) throw new Error('Catalog storage is temporarily unavailable.'); return env.DB; }
export function bucket(): R2Bucket { if(!env.BUCKET) throw new Error('File storage is temporarily unavailable.'); return env.BUCKET; }
export async function rows<T>(sql:string,...values:(string|number|null)[]):Promise<T[]> {const r=await database().prepare(sql).bind(...values).all<T>();return r.results;}
export async function row<T>(sql:string,...values:(string|number|null)[]):Promise<T|null> {return database().prepare(sql).bind(...values).first<T>();}
export const now=()=>Math.floor(Date.now()/1000);
