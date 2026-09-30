import { HttpError,textValue,safeMediaUrl } from './authorization';
import { row } from './storage';
export function required(form:FormData,key:string,max=200){const value=textValue(form,key,max);if(!value)throw new HttpError(`${key.replaceAll('_',' ')} is required.`);return value;}
export function integerValue(form:FormData,key:string,min:number,max:number){const n=Number(form.get(key));if(!Number.isInteger(n)||n<min||n>max)throw new HttpError(`${key} must be between ${min} and ${max}.`);return n;}
export async function assetValue(form:FormData,key:string,kind:string,ownerId:string){
 const id=textValue(form,key,80);if(!id)return null;
 const file=await row<{id:string}>("SELECT id FROM assets WHERE id=? AND owner_id=? AND kind=? AND status='ready'",id,ownerId,kind);
 if(!file)throw new HttpError(`Select a completed ${kind} upload.`);return id;
}
export async function mediaValues(form:FormData,ownerId:string,poster=false){
 const videoAsset=await assetValue(form,'video_asset','video',ownerId),subtitleAsset=await assetValue(form,'subtitle_asset','subtitle',ownerId);
 const videoUrl=videoAsset?null:safeMediaUrl(textValue(form,'video_url',2000))||null;
 const subtitleLanguage=textValue(form,'subtitle_language',20)||'en';
 if(!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(subtitleLanguage))throw new HttpError('Use a language code such as en, ur or hi for subtitles.');
 const posterAsset=poster?await assetValue(form,'poster_asset','poster',ownerId):null;
 const posterUrl=poster&&!posterAsset?safeMediaUrl(textValue(form,'poster_url',2000))||null:null;
 return {videoAsset,videoUrl,subtitleAsset,subtitleLanguage,posterAsset,posterUrl};
}
