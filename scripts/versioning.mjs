// Source release identity is separate from provider save IDs, API and backup formats.
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const repository=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const identifiers='(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)';
const expression=new RegExp('^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-('+identifiers+'(?:\\.'+identifiers+')*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$');
function fail(message){throw new Error('Release version: '+message);}
export function parseVersion(value){
 const match=typeof value==='string'&&value.match(expression);
 if(!match||match[0]!==value)fail('expected SemVer without a v prefix.');
 const numbers=match.slice(1,4).map(Number);
 if(numbers.some(n=>!Number.isSafeInteger(n)))fail('version integer is too large.');
 return {major:numbers[0],minor:numbers[1],patch:numbers[2],core:numbers.join('.'),prerelease:match[4]?.split('.')||[],metadata:match[5]||''};
}
export function compareVersions(left,right){
 const a=parseVersion(left),b=parseVersion(right);
 for(const key of ['major','minor','patch'])if(a[key]!==b[key])return a[key]>b[key]?1:-1;
 if(!a.prerelease.length&&!b.prerelease.length)return 0;
 if(!a.prerelease.length)return 1;if(!b.prerelease.length)return -1;
 for(let i=0;i<Math.max(a.prerelease.length,b.prerelease.length);i++){
  const x=a.prerelease[i],y=b.prerelease[i];if(x===y)continue;if(x===undefined)return -1;if(y===undefined)return 1;
  const xn=/^\d+$/.test(x),yn=/^\d+$/.test(y);
  if(xn&&yn)return BigInt(x)>BigInt(y)?1:-1;
  if(xn!==yn)return xn?-1:1;return x>y?1:-1;
 }
 return 0; // Build metadata never changes SemVer precedence.
}
function positive(value,max,label){if(!Number.isSafeInteger(value)||value<1||value>max)fail(label+' is outside the supported numeric range.');}
export function validateRelease(value){
 if(!value||value.schemaVersion!==1)fail('unsupported release metadata schema.');
 const parsed=parseVersion(value.version),p=value.platforms;
 if(!['prelaunch','production'].includes(value.channel))fail('unknown release channel.');
 if(parsed.major>=1&&value.channel!=='production'&&(value.compatibility?.viewerApiMajor!==1||value.compatibility?.status!=='stable'||value.compatibility?.publicContract!=='docs/api/viewer-v1.openapi.json'))fail('major 1+ prelaunch needs the declared stable viewer API contract.');
 if(parsed.prerelease.length&&value.channel==='production')fail('a prerelease cannot be the production channel.');
 if([parsed.major,parsed.minor,parsed.patch].some(n=>n>65535))fail('Windows numeric version components must fit 16 bits.');
 if(p?.android?.applicationId!=='com.ahsanstream.viewer'||p.android.previewApplicationId!=='com.ahsanstream.viewer.preview'||p?.ios?.bundleIdentifier!=='com.ahsanstream.viewer'||p?.windows?.appId!=='com.ahsanstream.desktop')fail('existing installed application identities must be preserved.');
 positive(p.android.versionCode,2100000000,'Android versionCode');
 if(typeof p.ios.buildNumber!=='string'||!/^[1-9]\d{0,3}$/.test(p.ios.buildNumber))fail('iOS buildNumber must be a positive numeric string of up to four digits.');
 positive(p.windows.buildNumber,65535,'Windows build number');
 return parsed;
}
export function validateTransition(before,after){
 validateRelease(before);validateRelease(after);
 if(compareVersions(after.version,before.version)<=0)fail('a changed published source release must increase SemVer precedence.');
 if(after.platforms.android.versionCode<=before.platforms.android.versionCode||Number(after.platforms.ios.buildNumber)<=Number(before.platforms.ios.buildNumber)||after.platforms.windows.buildNumber<=before.platforms.windows.buildNumber)fail('platform build counters must increase independently of semantic numbers.');
}
export function nextRelease(current,kind){
 const parsed=validateRelease(current),next=structuredClone(current);
 if(!['patch','minor','breaking','major'].includes(kind))fail('use patch, minor, breaking or major.');
 if(kind==='major'&&parsed.major===0)fail('Review the public API before one-time baseline adoption.');
 const level=kind==='breaking'?(parsed.major===0?'minor':'major'):kind;
 if(level==='major')next.version=(parsed.major+1)+'.0.0';
 else if(level==='minor')next.version=parsed.major+'.'+(parsed.minor+1)+'.0';
 else next.version=parsed.major+'.'+parsed.minor+'.'+(parsed.patch+1);
 next.platforms.android.versionCode++;next.platforms.ios.buildNumber=String(Number(next.platforms.ios.buildNumber)+1);next.platforms.windows.buildNumber++;
 validateTransition(current,next);return next;
}
export function adoptApiBaseline(current,target){
 const from=validateRelease(current),to=parseVersion(target),next=structuredClone(current);
 if(from.major!==0||to.major!==1||to.minor!==from.minor||to.patch!==0||to.prerelease.length||to.metadata)fail('baseline adoption must be one reviewed 0.x to 1.x.0 transition retaining the minor.');
 next.version=target;next.compatibility={viewerApiMajor:1,status:'stable',publicContract:'docs/api/viewer-v1.openapi.json'};
 next.platforms.android.versionCode++;next.platforms.ios.buildNumber=String(Number(next.platforms.ios.buildNumber)+1);next.platforms.windows.buildNumber++;
 validateTransition(current,next);return next;
}
export function publicMetadata(release){
 const v=validateRelease(release);
 return {...(release.compatibility?{compatibility:release.compatibility}:{}),product:'Ahsan Stream',version:release.version,tag:'v'+release.version,channel:release.channel,androidVersionName:v.core,androidVersionCode:release.platforms.android.versionCode,iosVersion:v.core,iosBuildNumber:release.platforms.ios.buildNumber,windowsVersion:v.core,windowsBuildVersion:v.core+'.'+release.platforms.windows.buildNumber};
}
export const configurationFiles=['package.json','clients/mobile/package.json','clients/mobile/app.json','clients/desktop/package.json','public/version.json'];
export function synchronizedFiles(release,files){
 const version=validateRelease(release),result=structuredClone(files),p=release.platforms;
 result['package.json'].version=release.version;
 result['clients/mobile/package.json'].version=release.version;
 result['clients/desktop/package.json'].version=release.version;
 const app=result['clients/mobile/app.json'].expo;
 app.version=version.core;app.android.versionCode=p.android.versionCode;app.ios.buildNumber=p.ios.buildNumber;
 result['clients/desktop/package.json'].build.buildVersion=version.core+'.'+p.windows.buildNumber;
 result['public/version.json']=publicMetadata(release);return result;
}
export function validateConfiguration(release,files){
 const expected=synchronizedFiles(release,files);
 for(const name of configurationFiles)if(JSON.stringify(files[name])!==JSON.stringify(expected[name]))fail(name+' is out of sync; run version:sync.');
 const app=files['clients/mobile/app.json'].expo,desktop=files['clients/desktop/package.json'];
 if(app.android.package!==release.platforms.android.applicationId||app.ios.bundleIdentifier!==release.platforms.ios.bundleIdentifier||app.scheme!=='ahsanstream'||desktop.build.appId!==release.platforms.windows.appId||desktop.name!=='ahsan-stream-desktop')fail('application identity or desktop account-storage name drifted.');
}
export async function readConfiguration(root=repository){
 const entries=await Promise.all(configurationFiles.map(async name=>[name,JSON.parse(await readFile(path.join(root,name),'utf8'))]));return Object.fromEntries(entries);
}
export async function checkVersions(root=repository){
 const release=JSON.parse(await readFile(path.join(root,'release.json'),'utf8'));validateConfiguration(release,await readConfiguration(root));
 if(release.compatibility){const api=JSON.parse(await readFile(path.join(root,release.compatibility.publicContract),'utf8'));if(api.openapi!=='3.1.0'||api.info?.version!=='1.0.0'||!api.paths?.['/api/v1/client/account']||!api.paths?.['/api/v1/client/activate'])fail('the stable public API document is missing or incompatible.');}
 const history=JSON.parse(await readFile(path.join(root,'docs/releases/version-history.json'),'utf8'));
 if(history.schemaVersion!==1||!Array.isArray(history.releases)||!history.releases.length)fail('missing source version history.');
 for(let i=0;i<history.releases.length;i++){validateRelease(history.releases[i]);if(i)validateTransition(history.releases[i-1],history.releases[i]);}
 if(JSON.stringify(history.releases.at(-1))!==JSON.stringify(release))fail('latest version-history entry differs from release.json.');
 const baseline=JSON.parse(await readFile(path.join(root,'docs/releases/legacy-release46.json'),'utf8'));
 if(compareVersions(release.version,baseline.highestExistingSemanticCore)<=0||release.platforms.android.versionCode<=baseline.android.versionCode||Number(release.platforms.ios.buildNumber)<=Number(baseline.ios.generatedBuildNumber))fail('new release must follow the verified legacy platform baseline.');
 // The ledger and legacy source map are immutable prefixes of published Git
 // history. A version sync must not silently reset or rewrite those records.
 function published(name){try{return JSON.parse(execFileSync('git',['show','HEAD:'+name],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}));}catch{return null;}}
 const oldHistory=published('docs/releases/version-history.json');
 if(oldHistory){
  if(history.releases.length<oldHistory.releases.length||JSON.stringify(history.releases.slice(0,oldHistory.releases.length))!==JSON.stringify(oldHistory.releases))fail('published version ledger entries cannot be removed or rewritten.');
  const prior=oldHistory.releases.at(-1);if(JSON.stringify(prior)!==JSON.stringify(release))validateTransition(prior,release);
 }
 const oldLegacy=published('docs/releases/legacy-history.json');
 if(oldLegacy&&JSON.stringify(oldLegacy)!==JSON.stringify(JSON.parse(await readFile(path.join(root,'docs/releases/legacy-history.json'),'utf8'))))fail('legacy release history cannot be rewritten.');
 return release;
}
