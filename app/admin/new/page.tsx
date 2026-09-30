import { adminPage } from '@/lib/server/authorization';
import { rows } from '@/lib/server/storage';
import { AssetRow } from '@/lib/server/upload';
import { TitleForm } from '@/components/admin/forms';
import { Query } from '@/lib/browse';
export default async function NewTitle({searchParams}:{searchParams:Promise<Query>}){const user=await adminPage('/admin/new'),query=await searchParams,type=query.type==='series'?'series':'movie',assets=await rows<AssetRow>("SELECT * FROM assets WHERE owner_id=? AND status='ready' ORDER BY created_at DESC",user.userId);return <><div className="admin-heading"><div><a className="back-link" href="/admin">Back to catalog</a><h1>Add {type}</h1></div></div><TitleForm assets={assets} type={type}/></>}
