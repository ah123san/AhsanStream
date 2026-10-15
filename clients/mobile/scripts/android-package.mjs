import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createHash,X509Certificate} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {access,readFile,writeFile,mkdir,copyFile,stat,rename,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {apkEntries,inspectPackage} from './android-artifact.mjs';
import {checkVersions} from '../../../scripts/versioning.mjs';
import {packageSource,unchangedPackageSource,packageRun} from '../../../scripts/package-provenance.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),repository=path.resolve(root,'../..'),require=createRequire(path.join(root,'package.json'));
const mode=process.argv[2];if(process.argv.length!==3||!['check','preview','release'].includes(mode))throw new Error('Use android-package.mjs check, preview or release.');
const output=path.join(root,'dist/packages'),reportPath=path.join(output,'android-'+mode+'-report.json');
const report={format:'ahsan-stream-android-package',mode,status:'running',startedAt:new Date().toISOString(),steps:[],artifact:null,deviceTests:'not performed',nativeIngress:'closed on current restricted Site; live app acceptance pending',workflow:packageRun()};
await mkdir(output,{recursive:true});
async function save(){await writeFile(reportPath+'.tmp',JSON.stringify(report,null,2)+'\n');await rename(reportPath+'.tmp',reportPath);}
await save();
const env={...process.env,CI:'1',NODE_ENV:'production',GRADLE_USER_HOME:process.env.GRADLE_USER_HOME||path.join(root,'.gradle-cache')};
function run(command,args,{capture=false,cwd=root}={}){return new Promise((resolve,reject)=>{
 const child=spawn(command,args,{cwd,env,windowsVerbatimArguments:process.platform==='win32'&&command==='cmd.exe',stdio:capture?['ignore','pipe','pipe']:['ignore','inherit','inherit']});let stdout='',stderr='';
 if(capture){child.stdout.on('data',part=>{stdout+=part;if(stdout.length>4*1024*1024)child.kill();});child.stderr.on('data',part=>{stderr+=part;if(stderr.length>4*1024*1024)child.kill();});}
 child.on('error',()=>reject(new Error('Required build tool unavailable.')));child.on('exit',code=>code===0?resolve({stdout,stderr}):reject(new Error('Build step failed with exit '+code+'.')));
 });}
async function step(name,fn){const start=Date.now();try{const result=await fn();report.steps.push({name,status:'passed',durationMs:Date.now()-start});await save();return result;}catch(error){report.steps.push({name,status:'failed',durationMs:Date.now()-start});await save();throw error;}}
async function exists(file){try{await access(file);return true;}catch{return false;}}
async function digest(file){const h=createHash('sha256');for await(const part of createReadStream(file))h.update(part);return h.digest('hex');}
async function sourceDigest(){
 const list=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard','clients/mobile','clients/shared','lib/preferences.ts','public/images','release.json','public/version.json','scripts/versioning.mjs','docs/releases/version-history.json','docs/releases/legacy-release46.json'],{cwd:repository,encoding:'utf8'}).split('\0').filter(Boolean).sort();
 const h=createHash('sha256');for(const file of list){h.update(file+'\0');h.update(await readFile(path.join(repository,file)));}return h.digest('hex');
}
try{
 const release=await step('Source and platform version metadata',()=>checkVersions(repository));report.semanticVersion=release.version;
 if(Number(process.versions.node.split('.')[0])<22)throw new Error('Install the project-supported Node version first.');
 const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT;if(!sdk||!path.isAbsolute(sdk))throw new Error('Set ANDROID_HOME to an absolute SDK directory.');env.ANDROID_HOME=sdk;env.ANDROID_SDK_ROOT=sdk;
 const tool=name=>process.env.JAVA_HOME?path.join(process.env.JAVA_HOME,'bin/'+name+(process.platform==='win32'?'.exe':'')):name;
 const jdk=await step('JDK',async()=>{const result=await run(tool('java'),['-version'],{capture:true});await run(tool('javac'),['-version'],{capture:true});const value=(result.stdout+result.stderr).match(/version "(\d+)/);if(!value||![17,21].includes(Number(value[1])))throw new Error('Use JDK 17 or 21.');return Number(value[1]);});
 const tools=path.join(sdk,'build-tools/36.0.0'),aapt2=path.join(tools,'aapt2'+(process.platform==='win32'?'.exe':'')),signer=path.join(tools,'lib/apksigner.jar');
 await step('Android SDK',async()=>{for(const file of [aapt2,signer,path.join(sdk,'platforms/android-36/android.jar'),path.join(sdk,'ndk/27.1.12297006/source.properties'),path.join(sdk,'cmake/3.22.1/source.properties')])if(!await exists(file))throw new Error('Install android-36, build-tools 36.0.0, NDK 27.1.12297006 and CMake 3.22.1.');});
 if(mode==='release')await step('Owner signing inputs',async()=>{
  if(['AHSAN_ANDROID_KEYSTORE_PATH','AHSAN_ANDROID_STORE_PASSWORD','AHSAN_ANDROID_KEY_ALIAS','AHSAN_ANDROID_KEY_PASSWORD'].some(name=>!process.env[name]?.trim()))throw new Error('Provide all four Owner signing variables; preview needs no Owner key.');
  const given=process.env.AHSAN_ANDROID_KEYSTORE_PATH;if(!path.isAbsolute(given)||!await exists(given))throw new Error('Owner signing file must exist outside the repository.');
  const key=await realpath(given),relative=path.relative(await realpath(repository),key);if(!(await stat(key)).isFile()||!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw new Error('Keep Owner signing files outside source and project backups.');
 });
 report.requirements={jdk,compileSdk:36,buildTools:'36.0.0',ndk:'27.1.12297006',cmake:'3.22.1',minimumAndroidApi:24};
 if(mode==='check'){report.status='passed';report.completedAt=new Date().toISOString();await save();console.log('Prerequisites passed. No APK built.');process.exit(0);}
 const provenance=await step('Clean source provenance',()=>packageSource(repository));report.source=provenance;
 const before=await sourceDigest();report.sourceSha256=before;
 await step('TypeScript',()=>run(process.execPath,[require.resolve('typescript/bin/tsc'),'--noEmit']));
 await step('Native Android generation',()=>run(process.execPath,[require.resolve('expo/bin/cli'),'prebuild','--platform','android','--no-install']));
 const android=path.join(root,'android'),task=mode==='preview'?'assemblePreview':'assembleRelease',args=[task,'--no-daemon','--console=plain','--max-workers=2'];
 await step('Gradle '+task,()=>process.platform==='win32'?run('cmd.exe',['/d','/s','/c','""'+path.join(android,'gradlew.bat')+'" '+args.join(' ')+'"'],{cwd:android}):run('sh',[path.join(android,'gradlew'),...args],{cwd:android}));
 if(await sourceDigest()!==before)throw new Error('Source changed during packaging. Rebuild unchanged source.');
 await step('Unchanged source after packaging',()=>unchangedPackageSource(repository,provenance));
 const source=path.join(android,'app/build/outputs/apk/'+mode+'/app-'+mode+'.apk');if(!await exists(source))throw new Error('Gradle did not produce the expected APK.');
 const inspection=await step('APK identity, embedded bundle and signature',async()=>{
  const verified=await run(tool('java'),['-jar',signer,'verify','--verbose','--print-certs',source],{capture:true});const certs=[...verified.stdout.matchAll(/Signer #\d+ certificate SHA-256 digest: ([a-f\d]+)/gi)].map(x=>x[1]);if(certs.length!==1)throw new Error('Expected one verified APK signer.');
  const debug=await run(tool('keytool'),['-exportcert','-rfc','-keystore',path.join(android,'app/debug.keystore'),'-storepass','android','-alias','androiddebugkey'],{capture:true});const previewCertificate=new X509Certificate(debug.stdout).fingerprint256.replaceAll(':','').toLowerCase();
  if(mode==='release'){const owner=await run(tool('keytool'),['-exportcert','-rfc','-keystore',process.env.AHSAN_ANDROID_KEYSTORE_PATH,'-storepass:env','AHSAN_ANDROID_STORE_PASSWORD','-alias',process.env.AHSAN_ANDROID_KEY_ALIAS],{capture:true});if(certs[0].toLowerCase()!==new X509Certificate(owner.stdout).fingerprint256.replaceAll(':','').toLowerCase())throw new Error('Release signer does not match the Owner key.');}
  const configuration=JSON.parse(await readFile(path.join(root,'app.json'),'utf8')).expo;
  return inspectPackage(await apkEntries(source),(await run(aapt2,['dump','badging',source],{capture:true})).stdout,certs[0],previewCertificate,mode,{versionCode:configuration.android.versionCode,versionName:configuration.version+(mode==='preview'?'-preview':'')});
 });
 const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8')),file='Ahsan-Stream-'+pkg.version+'-'+mode+'.apk',destination=path.join(output,file);await copyFile(source,destination);
 report.artifact={file,bytes:(await stat(destination)).size,sha256:await digest(destination),...inspection};report.status='passed';report.completedAt=new Date().toISOString();await save();
 await writeFile(path.join(output,'SHA256SUMS.txt'),report.artifact.sha256+'  '+file+'\n'+await digest(reportPath)+'  '+path.basename(reportPath)+'\n');
 console.log('Packaged '+file+'. Real device and live account acceptance remain pending.');
}catch(error){report.status='failed';report.completedAt=new Date().toISOString();report.error=error.message;await save();console.error(error.message);process.exitCode=1;}
