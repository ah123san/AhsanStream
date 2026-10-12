// Behavioral compatibility and allocator fixtures; no hosted data or external service.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {adoptApiBaseline,parseVersion,compareVersions,validateRelease,validateTransition,nextRelease,validateConfiguration,readConfiguration,checkVersions,synchronizedFiles} from './versioning.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;},reject=fn=>{assert.throws(fn);checks++;};
const current=await checkVersions(),files=await readConfiguration();checks++;
const baseline={...structuredClone(current),version:'0.46.1',channel:'prelaunch'};delete baseline.compatibility;
for(const invalid of ['v0.46.1','0.01.0','1.0','1.0.0-01','1.0.0-','1.0.0+','1.0.0\n','1.0.0+a..b',null])reject(()=>parseVersion(invalid));
eq(parseVersion('1.2.3-rc.4+build.47').core,'1.2.3');
const sequence=['1.0.0-alpha','1.0.0-alpha.1','1.0.0-alpha.beta','1.0.0-beta','1.0.0-beta.2','1.0.0-beta.11','1.0.0-rc.1','1.0.0'];
for(let i=1;i<sequence.length;i++){eq(compareVersions(sequence[i-1],sequence[i]),-1);eq(compareVersions(sequence[i],sequence[i-1]),1);}
eq(compareVersions('0.46.1+build.9','0.46.1+build.10'),0);eq(compareVersions('0.10.0','0.9.99'),1);
const patch=nextRelease(baseline,'patch'),minor=nextRelease(baseline,'minor');
eq(patch.version,'0.46.2');eq(minor.version,'0.47.0');eq(nextRelease(baseline,'breaking').version,minor.version);
eq(patch.platforms.android.versionCode,baseline.platforms.android.versionCode+1);eq(Number(patch.platforms.ios.buildNumber),Number(baseline.platforms.ios.buildNumber)+1);eq(patch.platforms.windows.buildNumber,baseline.platforms.windows.buildNumber+1);
reject(()=>nextRelease(baseline,'major'));reject(()=>nextRelease(baseline,'release47'));reject(()=>validateTransition(baseline,baseline));
const production={...structuredClone(baseline),version:'1.2.3',channel:'production'};eq(nextRelease(production,'breaking').version,'2.0.0');eq(nextRelease(production,'minor').version,'1.3.0');
for(const name of ['versionCode','buildNumber']){const broken=structuredClone(patch);if(name==='versionCode')broken.platforms.android.versionCode=baseline.platforms.android.versionCode;else broken.platforms.windows.buildNumber=baseline.platforms.windows.buildNumber;reject(()=>validateTransition(baseline,broken));}
const ios=structuredClone(patch);ios.platforms.ios.buildNumber=baseline.platforms.ios.buildNumber;reject(()=>validateTransition(baseline,ios));
for(const [key,value] of [['android',2100000001],['windows',65536],['ios','1.2-beta']]){const x=structuredClone(baseline);x.platforms[key][key==='android'?'versionCode':'buildNumber']=value;reject(()=>validateRelease(x));}
const renamed=structuredClone(baseline);renamed.platforms.android.applicationId='com.example.changed';reject(()=>validateRelease(renamed));
for(const file of ['package.json','clients/mobile/package.json','clients/desktop/package.json']){const stale=structuredClone(files);stale[file].version='0.1.0';reject(()=>validateConfiguration(current,stale));}
for(const edit of [x=>x['clients/mobile/app.json'].expo.android.versionCode--,x=>x['clients/mobile/app.json'].expo.ios.buildNumber='1',x=>x['clients/desktop/package.json'].build.buildVersion='0.46.1.46',x=>x['public/version.json'].version='0.1.0',x=>x['clients/desktop/package.json'].name='new-storage-path']){const stale=structuredClone(files);edit(stale);reject(()=>validateConfiguration(current,stale));}
const future=nextRelease(current,'patch'),updated=synchronizedFiles(future,files);validateConfiguration(future,updated);checks++;
eq(updated['clients/mobile/app.json'].expo.android.package,files['clients/mobile/app.json'].expo.android.package);eq(updated['clients/mobile/app.json'].expo.scheme,files['clients/mobile/app.json'].expo.scheme);eq(updated['clients/desktop/package.json'].name,files['clients/desktop/package.json'].name);
for(const name of ['dependencies','devDependencies','overrides'])for(const file of ['package.json','clients/mobile/package.json','clients/desktop/package.json'])eq(updated[file][name],files[file][name]);
const prerelease={...structuredClone(baseline),version:'0.47.0-rc.1'};const native=synchronizedFiles(prerelease,files);validateConfiguration(prerelease,native);eq(native['clients/mobile/app.json'].expo.version,'0.47.0');eq(native['clients/desktop/package.json'].build.buildVersion,'0.47.0.'+baseline.platforms.windows.buildNumber);
const legacy=JSON.parse(await readFile('docs/releases/legacy-history.json','utf8'));
eq(legacy.releases.length,46);eq(new Set(legacy.releases.map(x=>x.commit)).size,46);eq(legacy.releases.map(x=>x.release),Array.from({length:46},(_,i)=>i+1));
const adoption=adoptApiBaseline({...structuredClone(baseline),version:'0.48.0'},'1.48.0');
eq(adoption.channel,'prelaunch');eq(adoption.compatibility.viewerApiMajor,1);eq(adoption.platforms.android.versionCode,baseline.platforms.android.versionCode+1);
for(const target of ['1.0.0','1.48.1','2.48.0','1.48.0-rc.1'])reject(()=>adoptApiBaseline({...structuredClone(baseline),version:'0.48.0'},target));
reject(()=>adoptApiBaseline(adoption,'1.48.0'));reject(()=>validateRelease({...adoption,compatibility:undefined}));
eq(nextRelease(adoption,'patch').version,'1.48.1');eq(nextRelease(adoption,'minor').version,'1.49.0');eq(nextRelease(adoption,'breaking').version,'2.0.0');
console.log('PASS: '+checks+' version precedence, metadata drift, upgrade-counter, identity and preserved-history checks.');
