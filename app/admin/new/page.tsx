import { adminPage } from '@/lib/server/authorization';
import { mediaFormChoices } from '@/lib/server/media-picker';
import { mediaPickerReturn,mediaPickFields } from '@/lib/media-picker';
import { TitleForm } from '@/components/admin/forms';
import type { Query } from '@/lib/browse';
export default async function NewTitle({searchParams}:{searchParams:Promise<Query>}) {
 await adminPage('/admin/new');
 const query=await searchParams,type=query.type==='series'?'series':'movie';
 const {choices,selections,warning}=await mediaFormChoices(query,[{prefix:'title'}]);
 const params=new URLSearchParams({type});
 for(const field of mediaPickFields)if(field.startsWith('title_')&&typeof query[field]==='string')params.set(field,query[field] as string);
 const returnTo=mediaPickerReturn('/admin/new?'+params);
 return <><div className="admin-heading"><div><a className="back-link" href="/admin">Back to catalog</a><h1>Add {type}</h1></div></div>
 {warning&&<p className="notice" role="status">The requested upload is unavailable or has the wrong type. Choose a completed file before saving.</p>}
 <TitleForm choices={choices} selection={selections[0]} returnTo={returnTo} type={type}/></>;
}
