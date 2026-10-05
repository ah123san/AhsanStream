import { readForm } from '@/lib/server/request-body';
import { userRequest,HttpError,textValue,responseError } from '@/lib/server/authorization';
import { getAccount } from '@/lib/server/account';
import { savePreferences } from '@/lib/server/account-writes';
import { formSuccess,formError } from '@/lib/server/forms';
import { speeds,type Preferences } from '@/lib/preferences';
export async function GET(request:Request){try{const user=await userRequest(request);return Response.json({preferences:(await getAccount(user)).preferences},{headers:{'Cache-Control':'no-store'}})}catch(e){return responseError(e)}}
export async function POST(request:Request){try{
 const user=await userRequest(request),form=await readForm(request),section=textValue(form,'section');let patch:Partial<Preferences>={};
 const choice=<const T extends readonly string[]>(key:string,options:T):T[number]=>{const v=textValue(form,key);if(!options.includes(v))throw new HttpError(`Choose a valid ${key.replaceAll('_',' ')}.`);return v;};
 const flag=(key:string)=>form.get(key)==='yes';
 if(section==='display')patch={language:choice('language',['en','ur-Latn']),theme:choice('theme',['dark','light','system']),textSize:choice('textSize',['standard','large']),contrast:choice('contrast',['standard','high']),cardSize:choice('cardSize',['comfortable','compact']),reduceMotion:flag('reduceMotion')};
 else if(section==='playback'){
  const speed=Number(form.get('playbackSpeed')),volume=Number(form.get('volume'));
  if(!speeds.includes(speed as never))throw new HttpError('Choose a supported playback speed.');
  if(!Number.isInteger(volume)||volume<0||volume>100)throw new HttpError('Default volume must be between 0 and 100.');
  patch={autoplay:flag('autoplay'),autoNext:flag('autoNext'),dataSaver:flag('dataSaver'),playbackSpeed:speed,volume,startMuted:flag('startMuted'),subtitles:flag('subtitles'),subtitleSize:choice('subtitleSize',['standard','large']),keyboardShortcuts:flag('keyboardShortcuts')};
 }else if(section==='privacy')patch={historyEnabled:flag('historyEnabled'),rememberProgress:flag('rememberProgress')};
 else if(section==='genres'){
  const genres=[...new Set(form.getAll('favoriteGenres').map(v=>String(v).trim()).filter(Boolean))];
  if(genres.length>8||genres.some(g=>g.length>40))throw new HttpError('Choose up to eight genres.');patch={favoriteGenres:genres};
 }else throw new HttpError('Unknown settings section.');
 await savePreferences(user,patch);
 return formSuccess(request,`/settings?notice=saved#${section}`,{saved:true,section,preferences:patch});
}catch(e){return formError(request,e)}}
