import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/server/authorization';
import { row } from '@/lib/server/storage';
import { AssetRow } from '@/lib/server/upload';
import { FormFeedback } from '@/components/admin/forms';
export default async function DeleteFile({params}:{params:Promise<{id:string}>}){const id=(await params).id,user=await adminPage(`/admin/media/${id}`),file=await row<AssetRow>('SELECT * FROM assets WHERE id=? AND owner_id=?',id,user.userId);if(!file)notFound();return <section className="admin-panel confirmation-panel"><h1>Remove {file.name}?</h1><p>The uploaded file will be permanently removed. Files used by a title or episode must be disconnected from that title first.</p><form action="/api/admin/assets" method="post" data-api-form><FormFeedback/><input type="hidden" name="id" value={id}/><label className="check-field"><input type="checkbox" name="confirm" value="yes" required/>I want to permanently remove this file.</label><div className="form-actions"><button className="button danger-button" type="submit">Remove file</button><a className="button secondary" href="/admin/media">Keep file</a></div></form></section>}
