/** Owner-run bridge. Requires gh authentication; no token input, file or output. */
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {sourceFingerprint} from './verification-fingerprint.mjs';
import {checkVersions} from './versioning.mjs';
const [repository,...extra]=process.argv.slice(2);
if(extra.length||!/^ah123san\/[A-Za-z0-9_.-]+$/.test(repository||''))throw new Error('Use node scripts/publish-github.mjs ah123san/AhsanStream.');
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:4*1024*1024}).trim();
if(run('git',['status','--porcelain']))throw new Error('Save and commit the exact verified source first.');
const release=await checkVersions(),report=JSON.parse(await readFile('docs/verification/latest-local-checks.json','utf8'));
if(report.status!=='passed'||!report.typecheck?.passed||report.suites.length!==report.suiteCount||report.suites.some(s=>!s.passed)||report.sourceSha256!==await sourceFingerprint())throw new Error('A matching successful full verification report is required.');
run(process.execPath,['scripts/check-source-safety.mjs']);
if(run('gh',['api','user','--jq','.login'])!=='ah123san')throw new Error('Authenticate the intended Owner GitHub account first.');
let metadata;
try{metadata=JSON.parse(run('gh',['repo','view',repository,'--json','nameWithOwner,isPrivate']));}
catch(error){
 // A definite authenticated 404 is the only creation condition; auth/network errors stop.
 let missing=false;
 try{run('gh',['api','repos/'+repository]);}catch(failure){missing=/HTTP 404/.test(String(failure.stderr||''));}
 if(!missing)throw new Error('Repository availability is uncertain; no create or push was attempted.');
 run('gh',['repo','create',repository,'--private','--description','Ahsan Stream shared streaming platform']);
 metadata=JSON.parse(run('gh',['repo','view',repository,'--json','nameWithOwner,isPrivate']));
}
if(metadata.nameWithOwner!==repository||!metadata.isPrivate)throw new Error('Target must be the exact private Owner repository.');
const url='https://github.com/'+repository+'.git',remotes=run('git',['remote']).split('\n');
if(remotes.includes('github')){if(run('git',['remote','get-url','github'])!==url)throw new Error('Existing github remote points elsewhere; review before changing it.');}
else run('git',['remote','add','github',url]);
const sha=run('git',['rev-parse','HEAD']),tag='v'+release.version;
let oldTag;try{oldTag=run('git',['rev-parse','refs/tags/'+tag+'^{commit}']);}catch{}
if(oldTag&&oldTag!==sha)throw new Error('Published release tags are immutable.');
if(!oldTag)run('git',['tag','-a',tag,sha,'-m','Ahsan Stream '+tag]);
// Full original history is pushed. No force, mirror, deletion, secret or audience change.
run('git',['push','github','HEAD:refs/heads/main','refs/tags/'+tag]);
const remoteHead=run('git',['ls-remote','github','refs/heads/main']).split(/\s/)[0];
if(remoteHead!==sha)throw new Error('GitHub head does not match the verified local source.');
console.log(JSON.stringify({repository,private:true,commit:sha,tag,channel:release.channel,ci:'workflow uploaded; check actual GitHub Actions results',deployment:'existing Sites publication remains separate; no unsupported automatic deployment credential'}));
