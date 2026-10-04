import { cache } from 'react';
import type { ChatGPTUser } from '@/app/chatgpt-auth';
import type { Access } from './access';
import { configuredViewingMode } from './billing-config';
import { row,now } from './storage';
import { HttpError } from './authorization';
const hasCurrentMembership=cache(async(userId:string)=>!!await row<{id:string}>("SELECT id FROM billing_orders WHERE user_id=? AND environment='live' AND status='paid' AND period_start<=? AND period_end>? LIMIT 1",userId,now(),now()));
// Public external URLs and sample files cannot become protected by a Play button.
// Paid delivery supports the existing private uploaded media route.
export const protectedCatalogReady=cache(async()=>!await row<{id:string}>("SELECT id FROM titles WHERE status='published' AND type='movie' AND trim(COALESCE(video_url,''))<>'' AND video_url NOT LIKE '/assets/%' UNION ALL SELECT e.id FROM episodes e JOIN titles t ON t.id=e.title_id WHERE t.status='published' AND trim(COALESCE(e.video_url,''))<>'' AND e.video_url NOT LIKE '/assets/%' LIMIT 1"));
export async function viewingAccess(user:ChatGPTUser|null,access:Access|null,{sample=false}:{sample?:boolean}={}){
 if(access?.status==='suspended')throw new HttpError('Your website access is suspended. Contact support.',403);
 const mode=configuredViewingMode();
 if(mode==='free'||sample||access?.catalog)return {allowed:true,mode};
 if(!await protectedCatalogReady())throw new HttpError('Paid delivery needs an owner review. Contact support.',503);
 if(!user)return {allowed:false,mode};
 return {allowed:await hasCurrentMembership(user.userId),mode};
}
