import { replyPageUrl } from '@/lib/support-thread';
import type { ReplyWindow } from '@/lib/server/support-thread';
export default function ReplyPages({id,window,staff=false,ur=false,returnTo}:{id:string;window:ReplyWindow;staff?:boolean;ur?:boolean;returnTo?:string}) {
 return <nav className="pagination" aria-label={ur?'Jawabon ke pages':'Reply pages'}>
 {window.page>1&&<a className="button secondary" href={replyPageUrl(id,staff,window.page-1,returnTo)}>{ur?'Purane jawab':'Older replies'}</a>}
 <span>{window.total} {ur?'jawab':'replies'} · Page {window.page} / {window.pages}</span>
 {window.page<window.pages&&<><a className="button secondary" href={replyPageUrl(id,staff,window.page+1,returnTo)}>{ur?'Naye jawab':'Newer replies'}</a><a className="text-button" href={replyPageUrl(id,staff,undefined,returnTo)}>{ur?'Sab se naye jawab':'Latest replies'}</a></>}
 </nav>;
}
