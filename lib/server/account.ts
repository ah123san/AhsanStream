import { cache } from 'react';
import { ChatGPTUser } from '@/app/chatgpt-auth';
import { row } from './storage';
import { readPreferences,defaults,avatarColors,avatarStyles } from '@/lib/preferences';
import { getAccess } from './access';
export type ProfileRow={user_id:string;display_name:string;avatar_color:string;avatar_style:string;preferences:string;created_at:number;updated_at:number};
export const findProfile=cache((userId:string)=>row<ProfileRow>('SELECT * FROM profiles WHERE user_id=?',userId));
export const getAccount=cache(async(user:ChatGPTUser)=>{const [saved,access]=await Promise.all([findProfile(user.userId),getAccess(user)]);return {userId:user.userId,email:user.email,name:saved?.display_name||(user.fullName||user.email.split('@')[0]).slice(0,80),avatarColor:avatarColors.includes(saved?.avatar_color as never)?saved!.avatar_color:'emerald',avatarStyle:avatarStyles.includes(saved?.avatar_style as never)?saved!.avatar_style:'initials',preferences:readPreferences(saved?.preferences),createdAt:saved?.created_at||null,access};});
export async function getPreferences(user:ChatGPTUser|null){return user?(await getAccount(user)).preferences:{...defaults,favoriteGenres:[]};}
