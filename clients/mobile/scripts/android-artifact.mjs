import {open} from 'node:fs/promises';
export async function apkEntries(file){
 const handle=await open(file,'r');
 try{
  const {size}=await handle.stat();if(size<22||size>2**32-1)throw new Error('Unsupported APK size.');
  const tail=Buffer.alloc(Math.min(size,65557));await handle.read(tail,0,tail.length,size-tail.length);
  let end=-1;for(let i=tail.length-22;i>=0;i--)if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tail.length){end=i;break;}
  if(end<0)throw new Error('APK central directory unavailable.');
  const count=tail.readUInt16LE(end+10),length=tail.readUInt32LE(end+12),offset=tail.readUInt32LE(end+16);
  if(tail.readUInt16LE(end+4)!==0||tail.readUInt16LE(end+6)!==0||count!==tail.readUInt16LE(end+8)||count===65535||length>16*1024*1024||offset+length>size-tail.length+end)throw new Error('Unsupported APK directory.');
  const directory=Buffer.alloc(length);if((await handle.read(directory,0,length,offset)).bytesRead!==length)throw new Error('Truncated APK directory.');
  const entries=[],seen=new Set();let cursor=0;
  for(let i=0;i<count;i++){
   if(cursor+46>length||directory.readUInt32LE(cursor)!==0x02014b50)throw new Error('Invalid APK directory entry.');
   const n=directory.readUInt16LE(cursor+28),next=cursor+46+n+directory.readUInt16LE(cursor+30)+directory.readUInt16LE(cursor+32);
   if(next>length)throw new Error('Truncated APK entry.');
   const name=directory.subarray(cursor+46,cursor+46+n).toString('utf8');
   if(name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||seen.has(name))throw new Error('Unsafe or duplicate APK entry.');
   entries.push(name);seen.add(name);cursor=next;
  }
  if(cursor!==length)throw new Error('APK directory length mismatch.');return entries;
 }finally{await handle.close();}
}
export function inspectPackage(entries,badging,certificate,previewCertificate,variant,expectedVersion){
 if(!['preview','release'].includes(variant))throw new Error('Unknown APK variant.');
 const expected='com.ahsanstream.viewer'+(variant==='preview'?'.preview':'');
 const pkg=badging.match(/^package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'/m),min=badging.match(/^(?:minSdkVersion|sdkVersion):'(\d+)'/m),target=badging.match(/^targetSdkVersion:'(\d+)'/m);
 if(!pkg||pkg[1]!==expected||!min||Number(min[1])!==24||!target||Number(target[1])!==36||!expectedVersion||Number(pkg[2])!==expectedVersion.versionCode||pkg[3]!==expectedVersion.versionName)throw new Error('Unexpected APK identity, version or SDK settings.');
 const permissions=[...new Set([...badging.matchAll(/^uses-permission(?:-sdk-\d+)?: name='([^']+)'/gm)].map(x=>x[1]))].sort();
 if(permissions.some(x=>/^android\.permission\.(READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|SYSTEM_ALERT_WINDOW|RECORD_AUDIO|CAMERA|READ_MEDIA_VIDEO|READ_MEDIA_IMAGES|READ_MEDIA_AUDIO)$/.test(x)))throw new Error('APK contains an unnecessary phone permission.');
 for(const file of ['AndroidManifest.xml','classes.dex','assets/index.android.bundle'])if(!entries.includes(file))throw new Error('APK missing '+file+'.');
 const architectures=[...new Set(entries.filter(x=>/^lib\/[^/]+\/libreactnative\.so$/.test(x)).map(x=>x.split('/')[1]))].sort();
 if(!architectures.includes('arm64-v8a'))throw new Error('APK lacks the required phone architecture.');
 if(!/^[a-f0-9]{64}$/i.test(certificate)||!/^[a-f0-9]{64}$/i.test(previewCertificate))throw new Error('APK signing evidence unavailable.');
 const developmentSigned=certificate.toLowerCase()===previewCertificate.toLowerCase();
 if(variant==='preview'&&!developmentSigned||variant==='release'&&developmentSigned)throw new Error('APK signer does not match its distribution purpose.');
 return {applicationId:pkg[1],versionCode:Number(pkg[2]),versionName:pkg[3],minimumAndroidApi:Number(min[1]),targetAndroidApi:Number(target[1]),architectures,permissions,embeddedJavaScript:true,signerSha256:certificate.toLowerCase(),developmentSigned,distribution:variant==='preview'?'internal testing only':'Owner-signed release; device acceptance pending'};
}
