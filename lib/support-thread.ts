import type { Query } from './browse';
export function readReplyPage(query:Query) {
 const raw=typeof query.reply_page==='string'?Number(query.reply_page):0;
 return Number.isFinite(raw)&&raw>=1?Math.min(10000,Math.floor(raw)):0;
}
export function replyPageUrl(id:string,staff:boolean,page?:number) {
 return (staff?'/admin/support/':'/support/')+encodeURIComponent(id)+(page&&page>0?'?reply_page='+page:'');
}
