import type { Account,Progress } from '../../shared/contracts';
import type { WebsiteSection } from '../../shared/website';
export type DesktopAccount=Account&{deviceEpoch:number};
export type ConnectionNotice={status:'connected'}|{status:'error';message:string};
export type Bridge={account:()=>Promise<DesktopAccount|null>;begin:()=>Promise<void>;activate:(code:string)=>Promise<DesktopAccount>;disconnect:()=>Promise<void>;get:<T>(route:string)=>Promise<T>;form:<T>(route:string,values:Record<string,string|string[]>)=>Promise<T>;progress:(userId:string,epoch:number,value:Progress)=>Promise<void>;media:(url:string)=>Promise<{url:string;hls:boolean}>;captions:(url:string)=>Promise<string>;website:(section:WebsiteSection)=>Promise<void>;onConnection:(listener:(notice:ConnectionNotice)=>void)=>()=>void};
declare global {interface Window{stream:Bridge}}
