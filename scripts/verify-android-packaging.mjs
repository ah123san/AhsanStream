// Local package fixtures only. No signing keys, accounts, device or live inputs.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {apkEntries,inspectPackage} from '../clients/mobile/scripts/android-artifact.mjs';
const require=createRequire(import.meta.url),{patchWrapper,patchGradle}=require('../clients/mobile/plugins/android-packaging.cjs');
const temp=await mkdtemp(path.join(os.tmpdir(),'ahsan-apk-'));let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;},throws=fn=>{assert.throws(fn);checks++;},rejects=async fn=>{await assert.rejects(fn);checks++;};
try{
 const entries=['AndroidManifest.xml','classes.dex','assets/index.android.bundle','lib/arm64-v8a/libreactnative.so','lib/armeabi-v7a/libreactnative.so'];
 const preview="package: name='com.ahsanstream.viewer.preview' versionCode='46' versionName='0.46.0-preview'\nsdkVersion:'24'\ntargetSdkVersion:'36'";
 const previewVersion={versionCode:46,versionName:'0.46.0-preview'},releaseVersion={versionCode:46,versionName:'0.46.0'};
 const release=preview.replace('.preview\'','\'').replace('0.46.0-preview','0.46.0'),development='a'.repeat(64),owner='b'.repeat(64);
 const good=inspectPackage(entries,preview,development,development,'preview',previewVersion);eq(good.applicationId,'com.ahsanstream.viewer.preview');eq(good.architectures,['arm64-v8a','armeabi-v7a']);eq(good.embeddedJavaScript,true);eq(good.developmentSigned,true);
 eq(inspectPackage(entries,release,owner,development,'release',releaseVersion).developmentSigned,false);
 for(const missing of ['AndroidManifest.xml','classes.dex','assets/index.android.bundle','lib/arm64-v8a/libreactnative.so'])throws(()=>inspectPackage(entries.filter(x=>x!==missing),preview,development,development,'preview',previewVersion));
 for(const changed of [preview.replace('viewer.preview','other.app'),preview.replace("sdkVersion:'24'","sdkVersion:'23'"),preview.replace("targetSdkVersion:'36'","targetSdkVersion:'35'"),''])throws(()=>inspectPackage(entries,changed,development,development,'preview',previewVersion));
 throws(()=>inspectPackage(entries,preview,owner,development,'preview',previewVersion));throws(()=>inspectPackage(entries,release,development,development,'release',releaseVersion));throws(()=>inspectPackage(entries,preview,'',development,'preview',previewVersion));throws(()=>inspectPackage(entries,preview,development,development,'unknown'));
 eq(inspectPackage(entries,preview.replace('sdkVersion:', 'minSdkVersion:'),development,development,'preview',previewVersion).minimumAndroidApi,24);
 for(const changed of [preview.replace("versionCode='46'","versionCode='45'"),preview.replace('0.46.0-preview','0.45.0-preview'),preview.replace("sdkVersion:'24'","sdkVersion:'25'"),preview.replace("targetSdkVersion:'36'","targetSdkVersion:'37'")])throws(()=>inspectPackage(entries,changed,development,development,'preview',previewVersion));
 for(const permission of ['READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE','SYSTEM_ALERT_WINDOW','RECORD_AUDIO','CAMERA','READ_MEDIA_VIDEO','READ_MEDIA_IMAGES','READ_MEDIA_AUDIO'])throws(()=>inspectPackage(entries,preview+"\nuses-permission: name='android.permission."+permission+"'",development,development,'preview',previewVersion));
 eq(inspectPackage(entries,preview+"\nuses-permission: name='android.permission.INTERNET'\nuses-permission: name='android.permission.WAKE_LOCK'",development,development,'preview',previewVersion).permissions,['android.permission.INTERNET','android.permission.WAKE_LOCK']);
 const zip=path.join(temp,'fixture.apk');
 execFileSync('python3',['-c','import zipfile,sys,json\nwith zipfile.ZipFile(sys.argv[1],"w") as z:\n for n in json.loads(sys.argv[2]): z.writestr(n,b"fixture")',zip,JSON.stringify(entries)]);
 eq(await apkEntries(zip),entries);
 const ordinary=await readFile(zip);
 for(const bytes of [Buffer.alloc(1),ordinary.subarray(0,-1),Buffer.alloc(60),(()=>{const b=Buffer.from(ordinary);b.writeUInt32LE(0,0);const end=b.length-22;b.writeUInt32LE(0xffffffff,end+16);return b;})()]){await writeFile(zip,bytes);await rejects(()=>apkEntries(zip));}
 for(const name of ['../private','/private','folder\\private']){execFileSync('python3',['-c','import zipfile,sys\nwith zipfile.ZipFile(sys.argv[1],"w") as z: z.writestr(sys.argv[2],b"x")',zip,name]);await rejects(()=>apkEntries(zip));}
 execFileSync('python3',['-W','ignore','-c','import zipfile,sys\nwith zipfile.ZipFile(sys.argv[1],"w") as z:\n z.writestr("same",b"a")\n z.writestr("same",b"b")',zip]);await rejects(()=>apkEntries(zip));
 const wrapper='distributionUrl=https\\://services.gradle.org/distributions/gradle-9.3.1-bin.zip\n';eq(patchWrapper(patchWrapper(wrapper)),patchWrapper(wrapper));throws(()=>patchWrapper(wrapper.replace('9.3.1','other')));throws(()=>patchWrapper(wrapper+'distributionSha256Sum='+'0'.repeat(64)));
 throws(()=>patchGradle('unsupported template'));throws(()=>patchGradle('// AHSAN_ANDROID_PACKAGING_V1\npartial block'));
 console.log('PASS: '+checks+' Android package identity, version, permissions, signing-purpose, embedded-bundle and malformed-archive checks.');
}finally{await rm(temp,{recursive:true,force:true});}
