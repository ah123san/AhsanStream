// Run every recorded local suite once against one immutable build. No live inputs.
import { createHash } from 'node:crypto';
import { spawn,execFileSync } from 'node:child_process';
import { mkdir,open,readFile,readdir,rename,rm } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
if(process.argv.length!==2)throw new Error('Full release verification accepts no target, account, secrets or existing storage.');
const configuredConcurrency=process.env.AHSAN_VERIFY_CONCURRENCY;
if(configuredConcurrency!==undefined&&!['1','2'].includes(configuredConcurrency))throw new Error('Local suite concurrency must be 1 or 2.');
const suiteConcurrency=configuredConcurrency==='1'?1:2;
const suites=[
 ['streaming','scripts/verify-streaming.py'],
 ['design-navigation','scripts/verify-design.mjs'],
 ['billing-owner','scripts/verify-billing-admin.mjs'],
 ['payment-provider','scripts/verify-payment-provider.mjs'],
 ['billing-ledger','scripts/verify-billing.mjs'],
 ['request-security','scripts/verify-request-security.mjs'],
 ['write-access','scripts/verify-write-access.mjs'],
 ['owner-access','scripts/verify-owner-access.mjs'],
 ['account-removal','scripts/verify-account-removal.mjs'],
 ['viewer-writes','scripts/verify-viewer-writes.mjs'],
 ['media-delivery','scripts/verify-media-delivery.mjs'],
 ['media-integrity','scripts/verify-media-integrity.mjs'],
 ['collections','scripts/verify-collections.mjs'],
 ['series','scripts/verify-series.mjs'],
 ['restore','scripts/verify-restore.mjs'],
 ['recovery-kit','scripts/verify-recovery-kit.mjs'],
 ['support-threads','scripts/verify-support-threads.mjs'],
 ['support-writes','scripts/verify-support-writes.mjs'],
 ['settings','scripts/verify-settings.mjs'],
 ['saved-list','scripts/verify-saved-list.mjs'],
 ['viewer-support','scripts/verify-viewer-support.mjs'],
 ['publication','scripts/verify-publication.mjs'],
 ['editors','scripts/verify-editors.mjs'],
 ['staff-lists','scripts/verify-staff-lists.mjs'],
 ['media-picker','scripts/verify-media-picker.mjs'],
 ['media-picker-client','scripts/verify-media-picker-client.mjs'],
 ['player','scripts/verify-player.mjs'],
 ['uploads','scripts/verify-uploads.mjs'],
 ['account-export','scripts/verify-account-export.mjs'],
 ['backup-export','scripts/verify-backup-export.mjs'],
 ['media-concurrency','scripts/verify-media-concurrency.mjs'],
 ['client-api','scripts/verify-client-api.mjs'],
 ['native-clients','scripts/verify-native-clients.mjs'],
 ['app-connection','scripts/verify-app-connection.mjs'],
 ['android-packaging','scripts/verify-android-packaging.mjs'],
 ['versioning','scripts/verify-versioning.mjs']
];
const iso=()=>new Date().toISOString(),active=new Set();
let interrupted=false;
function stop(child,signal='SIGTERM'){
 if(child.exitCode!==null||child.signalCode!==null)return;
 try{process.kill(-child.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}
}
function interrupt(){interrupted=true;for(const child of active)stop(child);}
process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
async function files(directory){
 const result=[];
 for(const entry of await readdir(path.join(projectRoot,directory),{withFileTypes:true})){
  const file=directory+'/'+entry.name;
  if(entry.isDirectory())result.push(...await files(file));else if(entry.isFile())result.push(file);else throw new Error('Verification does not fingerprint linked build files.');
 }
 return result;
}
async function digest(paths){
 const hash=createHash('sha256');
 for(const file of [...new Set(paths)].sort()){
  const bytes=await readFile(path.join(projectRoot,file));
  hash.update(file+'\0'+bytes.length+'\0');hash.update(bytes);
 }
 return hash.digest('hex');
}
async function buildDigest(){return digest([...(await files('dist/client')),...(await files('dist/server'))]);}
async function sourceDigest(){
 const paths=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:projectRoot,encoding:'utf8',maxBuffer:2*1024*1024}).split('\0').filter(Boolean);
 return digest(paths.filter(file=>/^(app|build|components|clients|db|lib|public|scripts|drizzle)\//.test(file)||file==='.openai/hosting.json'||!file.includes('/')&&!/^(README|PROGRESS|AGENTS)\.md$/.test(file)));
}
async function execute(command,args,{timeout=300000}={}){
 if(interrupted)return {exitCode:null,signal:'interrupted',output:'',durationMs:0};
 const started=Date.now(),chunks=[];
 let length=0,timedOut=false,truncated=false;
 const child=spawn(command,args,{cwd:projectRoot,env:{...process.env,PYTHONUNBUFFERED:'1'},stdio:['ignore','pipe','pipe'],detached:true});
 active.add(child);
 const collect=chunk=>{if(length+chunk.length>256*1024){truncated=true;return;}length+=chunk.length;chunks.push(chunk);};
 child.stdout.on('data',collect);child.stderr.on('data',collect);
 let killTimer;
 const timer=setTimeout(()=>{timedOut=true;stop(child);killTimer=setTimeout(()=>stop(child,'SIGKILL'),5000);},timeout);
 try{
  const status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(exitCode,signal)=>resolve({exitCode,signal}));});
  return {...status,output:Buffer.concat(chunks).toString('utf8'),durationMs:Date.now()-started,timedOut,truncated};
 }finally{clearTimeout(timer);clearTimeout(killTimer);active.delete(child);}
}
const lockDirectory=path.join(projectRoot,'.sites-runtime'),lockFile=path.join(lockDirectory,'release-verification.lock');
await mkdir(lockDirectory,{recursive:true});
const lock=await open(lockFile,'wx').catch(error=>{if(error.code==='EEXIST')throw new Error('Another full verification run holds the local release lock.');throw error;});
await lock.writeFile(String(process.pid));
const report={format:'ahsan-stream-local-checks',version:1,status:'running',startedAt:iso(),completedAt:null,baseCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:projectRoot,encoding:'utf8'}).trim(),buildSha256:null,sourceSha256:null,typecheck:null,suites:[],suiteCount:suites.length,totalRecordedChecks:null,
 suiteConcurrency,
 scope:'Local fixtures against the existing immutable build in dist; all suites run once. Build before running this command.',
 limitations:['No real payment-gateway acceptance or external webhook dispatch.','No hosted sign-in, real-device/browser accessibility or production capacity measurement.','Recorded checks are suite counters, not files, features or a project-completion percentage.']};
// Save completed evidence as it happens. A running report is never full success.
const reportDirectory=path.join(projectRoot,'docs/verification'),reportDestination=path.join(reportDirectory,'latest-local-checks.json');
let writes=Promise.resolve(),sequence=0;
function checkpoint(){const snapshot=JSON.stringify(report,null,2)+'\n',temporary=reportDestination+'.tmp-'+process.pid+'-'+(++sequence);
 writes=writes.then(async()=>{try{await mkdir(reportDirectory,{recursive:true});const file=await open(temporary,'wx');try{await file.writeFile(snapshot);}finally{await file.close();}await rename(temporary,reportDestination);}finally{await rm(temporary,{force:true});}});return writes;
}
try{
 report.buildSha256=await buildDigest();report.sourceSha256=await sourceDigest();
 await checkpoint();
 console.log('Checking TypeScript before all '+suites.length+' local suites.');
 const typed=await execute(process.execPath,['node_modules/typescript/bin/tsc','--noEmit','--incremental','false']);
 report.typecheck={passed:typed.exitCode===0&&!typed.timedOut&&!typed.truncated,durationMs:typed.durationMs};
 await checkpoint();
 if(!report.typecheck.passed)throw new Error('TypeScript failed: '+typed.output.slice(-1800));
 async function verify([id,file]){
  const startedAt=iso();console.log('START '+id);
  const result=await execute(file.endsWith('.py')?'python3':process.execPath,[file]);
  const lines=result.output.trim().split(/\r?\n/),passes=lines.filter(line=>/^PASS:/.test(line)),match=lines.at(-1)?.match(/^PASS:\s*(\d+)\s+/);
  const passed=!interrupted&&result.exitCode===0&&!result.timedOut&&!result.truncated&&passes.length===1&&!!match&&Number(match[1])>0;
  const item={id,script:file,passed,recordedChecks:passed?Number(match[1]):null,startedAt,completedAt:iso(),durationMs:result.durationMs,exitCode:result.exitCode};
  if(result.signal)item.signal=result.signal;if(result.timedOut)item.timedOut=true;if(result.truncated)item.outputTruncated=true;
  report.suites.push(item);
  await checkpoint();
  if(!passed)throw new Error(id+' failed; no success count was recorded.\n'+result.output.slice(-2200));
  console.log('PASS '+id+': '+item.recordedChecks);
 }
 // Streaming gets an exclusive slot. Independent fresh fixtures use at most two.
 await verify(suites[0]);
 for(let i=1;i<suites.length;i+=suiteConcurrency){
  const group=await Promise.allSettled(suites.slice(i,i+suiteConcurrency).map(verify));
  const errors=group.filter(result=>result.status==='rejected').map(result=>result.reason);
  if(errors.length)throw new AggregateError(errors,'A local verification group failed.');
 }
 if(interrupted||await buildDigest()!==report.buildSha256||await sourceDigest()!==report.sourceSha256)throw new Error('The build or source changed during verification. Run a fresh build and complete check.');
 if(report.suites.length!==suites.length||report.suites.some(item=>!item.passed))throw new Error('The full suite set did not pass.');
 report.status='passed';report.totalRecordedChecks=report.suites.reduce((sum,item)=>sum+item.recordedChecks,0);
}catch(error){
 report.status='failed';process.exitCode=1;
 if(error instanceof AggregateError)for(const failure of error.errors)console.error(String(failure));else console.error(String(error));
}finally{
 for(const child of active)stop(child);
 report.completedAt=iso();report.suites.sort((a,b)=>suites.findIndex(item=>item[0]===a.id)-suites.findIndex(item=>item[0]===b.id));
 try{await checkpoint();}finally{await lock.close();await rm(lockFile,{force:true});}
}
if(report.status==='passed')console.log('PASS: '+report.totalRecordedChecks+' recorded checks across all '+report.suiteCount+' suites on one unchanged build. This is not a completion percentage.');
