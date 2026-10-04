import type { Query } from './browse';
import { supportReturnPath } from './support-list';
export function readReplyPage(query:Query) {
 const raw=typeof query.reply_page==='string'?Number(query.reply_page):0;
 return Number.isFinite(raw)&&raw>=1?Math.min(10000,Math.floor(raw)):0;
}
export function replyPageUrl(id:string,staff:boolean,page?:number,returnTo?:string) {
 const query=new URLSearchParams(),back=!staff&&returnTo?supportReturnPath(returnTo):undefined;
 if(page&&page>0)query.set('reply_page',String(page));
 if(back&&back!=='/support')query.set('return_to',back);
 return (staff?'/admin/support/':'/support/')+encodeURIComponent(id)+(query.size?'?'+query:'');
}
