// One source of truth; no dependency resolution, network, database or runtime secrets.
import {readFile,writeFile,rename,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {repository,checkVersions,nextRelease,adoptApiBaseline,readConfiguration,synchronizedFiles,validateRelease,validateTransition} from './versioning.mjs';
const [command,kind,...extra]=process.argv.slice(2);
if(extra.length||!['check','sync','bump','adopt-api-baseline'].includes(command)||!['bump','adopt-api-baseline'].includes(command)&&kind)throw new Error('Use release-version.mjs check, sync, bump patch|minor|breaking|major or adopt-api-baseline 1.x.0.');
if(command==='check'){
 const current=await checkVersions();let previous;
 try{previous=JSON.parse(execFileSync('git',['show','HEAD:release.json'],{cwd:repository,encoding:'utf8',stdio:['ignore','pipe','ignore']}));}catch{/* Legacy source has no central release metadata. */}
 if(previous&&JSON.stringify(previous)!==JSON.stringify(current))validateTransition(previous,current);
 console.log('PASS: source '+current.version+' and all platform versions/build counters agree.');
}else{
 let release=JSON.parse(await readFile(path.join(repository,'release.json'),'utf8'));validateRelease(release);
 const history=JSON.parse(await readFile(path.join(repository,'docs/releases/version-history.json'),'utf8'));
 if(command==='adopt-api-baseline'){await checkVersions();release=adoptApiBaseline(release,kind);history.releases.push(release);}
 else if(command==='bump'){await checkVersions();release=nextRelease(release,kind);history.releases.push(release);}
 else if(JSON.stringify(history.releases.at(-1))!==JSON.stringify(release))throw new Error('Sync refuses unrecorded metadata; use version:bump or record and review an intentional version transition.');
 const files=await readConfiguration(),updates={...synchronizedFiles(release,files),'release.json':release,'docs/releases/version-history.json':history},temporary=[];
 // Stage all bytes first. Interrupted configuration writes fail the build guard.
 try{
  for(const [name,value] of Object.entries(updates)){const target=path.join(repository,name),staged=target+'.version-tmp';await writeFile(staged,JSON.stringify(value,null,2)+'\n',{flag:'wx'});temporary.push([staged,target]);}
  for(const [staged,target] of temporary)await rename(staged,target);
 }finally{for(const [staged] of temporary)await rm(staged,{force:true});}
 await checkVersions();console.log('Synchronized source '+release.version+' and platform counters. Rebuild artifacts; published files stay immutable.');
}
