import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { auditStatement } from '@/lib/server/audit';
import { row,database,bucket } from '@/lib/server/storage';
import { AssetRow } from '@/lib/server/upload';
import { formSuccess,formError } from '@/lib/server/forms';
export async function POST(request:Request){try{
 const user=await adminRequest(request),form=await request.formData(),id=textValue(form,'id',80);
 if(form.get('confirm')!=='yes')throw new HttpError('Confirm that you want to remove this file.');
 const asset=await row<AssetRow>('SELECT * FROM assets WHERE id=?',id);if(!asset)throw new HttpError('File not found.',404);
 const used=await row<{id:string}>('SELECT id FROM titles WHERE poster_asset=? OR video_asset=? OR subtitle_asset=? UNION SELECT id FROM episodes WHERE video_asset=? OR subtitle_asset=? LIMIT 1',id,id,id,id,id);
 if(used)throw new HttpError('This file is used by a title or episode. Remove it from that title first.');
 if(asset.status==='uploading'&&asset.upload_id){try{await bucket().resumeMultipartUpload(asset.object_key,asset.upload_id).abort();}catch(e){console.warn('Could not abort stale multipart upload',asset.id)}}
 await bucket().delete(asset.object_key);await database().batch([database().prepare('DELETE FROM assets WHERE id=?').bind(id),auditStatement(user,'media.delete',id,{name:asset.name})]);
 return formSuccess(request,'/admin/media?notice=removed');
}catch(e){return formError(request,e)}}
