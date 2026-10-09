import { backend,type Progress } from '../../shared/contracts';
export const appOrigin='ahsan://app';
export function allowedGet(route:unknown):route is string {
    if(typeof route!=='string'||route.length>500||route.includes('..')||route.includes('//')||route.includes('#'))return false;
    return /^(account|catalog|library|history)(?:\?[^#]*)?$/.test(route)||/^(title|playback)\/[A-Za-z0-9_.-]{1,80}(?:\?[^#]*)?$/.test(route);
}
export function allowedForm(route:unknown,value:unknown):value is Record<string,string|string[]> {
    if(!['profile','preferences','library'].includes(String(route))||!value||typeof value!=='object'||Array.isArray(value))return false;
    const entries=Object.entries(value);return entries.length<=30&&entries.every(([key,item])=>key.length<=40&&(typeof item==='string'?item.length<=500:Array.isArray(item)&&item.length<=8&&item.every(v=>typeof v==='string'&&v.length<=40)));
}
export function validProgress(value:unknown):value is Progress {
    if(!value||typeof value!=='object')return false;const v=value as Progress;
    return typeof v.titleId==='string'&&/^[A-Za-z0-9_.-]{1,80}$/.test(v.titleId)&&typeof v.episodeId==='string'&&v.episodeId.length<=80&&Number.isFinite(v.position)&&Number.isFinite(v.duration)&&v.duration>0&&v.duration<=86400&&v.position>=0&&v.position<=v.duration;
}
export function mediaTarget(value:unknown):{url:string;asset:string|null} {
    if(typeof value!=='string'||value.length>2000)throw new Error('Invalid media URL.');
    const url=new URL(value,backend);if(url.protocol!=='https:'||url.username||url.password)throw new Error('Invalid media URL.');
    const own=url.origin===backend;
    const asset=own&&/^\/assets\/[A-Za-z0-9_.-]+$/.test(url.pathname)?url.pathname.slice(8):null;
    if(own&&!asset&&url.pathname!=='/media/sintel-trailer.mp4')throw new Error('Unsupported private media.');
    return {url:url.href,asset};
}
export function localPath(url:string):string {
    const value=new URL(url);if(value.protocol!=='ahsan:'||value.host!=='app'||value.username||value.password||value.search||value.hash)throw new Error('Invalid app origin.');
    const pathname=decodeURIComponent(value.pathname);if(pathname.includes('..')||pathname.includes('\\')||pathname.includes('\0'))throw new Error('Invalid app path.');
    return pathname==='/'?'index.html':pathname.slice(1);
}
export function rewritePlaylist(raw:string,base:string):string {
    if(raw.length>1024*1024)throw new Error('Playlist is too large.');
    const map=(value:string)=>{const target=mediaTarget(new URL(value,base).href);return target.asset?'ahsan://app/media/'+target.asset:target.url;};
    return raw.split(/\r?\n/).map(line=>line.startsWith('#')?line.replace(/URI="([^"]+)"/g,(_match,value)=>'URI="'+map(value)+'"'):line.trim()?map(line.trim()):line).join('\n');
}
