import { cache } from 'react';
import { rows } from './storage';
export const siteSettings=cache(async()=>{
 const values=await rows<{key:string;value:string}>("SELECT key,value FROM settings WHERE key IN ('site_notice','playback_paused')");
 const map=Object.fromEntries(values.map(value=>[value.key,value.value]));
 return {notice:map.site_notice||'',playbackPaused:map.playback_paused==='1'};
});
