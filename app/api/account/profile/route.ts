import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue } from '@/lib/server/authorization';
import { saveProfile } from '@/lib/server/account-writes';
import { formSuccess,formError } from '@/lib/server/forms';
import { avatarColors,avatarStyles } from '@/lib/preferences';
export async function POST(request:Request){try{
 const user=await userRequest(request),form=await readForm(request),name=textValue(form,'display_name',80),color=textValue(form,'avatar_color'),style=textValue(form,'avatar_style');
 if(!name)throw new HttpError('Enter a display name.');
 if(!avatarColors.includes(color as never)||!avatarStyles.includes(style as never))throw new HttpError('Choose an available avatar color and style.');
 await saveProfile(user,name,color,style);
 return formSuccess(request,'/profile?notice=saved');
}catch(e){return formError(request,e)}}
