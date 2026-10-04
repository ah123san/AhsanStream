import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,now } from '@/lib/server/storage';
import { formSuccess,formError } from '@/lib/server/forms';
import { avatarColors,avatarStyles } from '@/lib/preferences';
export async function POST(request:Request){try{
 const user=await userRequest(request),form=await readForm(request),name=textValue(form,'display_name',80),color=textValue(form,'avatar_color'),style=textValue(form,'avatar_style');
 if(!name)throw new HttpError('Enter a display name.');
 if(!avatarColors.includes(color as never)||!avatarStyles.includes(style as never))throw new HttpError('Choose an available avatar color and style.');
 await database().prepare("INSERT INTO profiles (user_id,display_name,avatar_color,avatar_style,preferences,created_at,updated_at) VALUES (?,?,?,?,'{}',?,?) ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,avatar_color=excluded.avatar_color,avatar_style=excluded.avatar_style,updated_at=excluded.updated_at").bind(user.userId,name,color,style,now(),now()).run();
 return formSuccess(request,'/profile?notice=saved');
}catch(e){return formError(request,e)}}
