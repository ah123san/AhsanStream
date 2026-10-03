// Serve an immutable production build for loopback D1/R2 verification.
// Unlike `wrangler dev`, this server has no source watcher or reload proxy.
import { createRequire } from 'node:module';
import { readFile,readdir } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';

const port=Number(process.argv[2]);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('A valid loopback verification port is required.');
const require=createRequire(import.meta.url);
const { unstable_getMiniflareWorkerOptions }=require('wrangler');
// Use Wrangler's pinned Miniflare version and its own config/binding conversion.
const { Miniflare,Log,LogLevel }=createRequire(require.resolve('wrangler'))('miniflare');
const configPath=path.join(projectRoot,'dist/server/wrangler.json');
const config=JSON.parse(await readFile(configPath,'utf8'));
if(config.d1_databases?.some(binding=>binding.remote)||config.r2_buckets?.some(binding=>binding.remote)){
 throw new Error('Verification requires local database and media bindings.');
}
const { main,workerOptions,externalWorkers }=unstable_getMiniflareWorkerOptions(configPath);
if(externalWorkers.length)throw new Error('Verification does not start external or remote workers.');
const modulesRoot=path.dirname(main);
async function modulePaths(directory){
 const paths=[];
 for(const entry of await readdir(directory,{withFileTypes:true})){
  if(entry.name.startsWith('.')||entry.name==='node_modules')continue;
  const file=path.join(directory,entry.name);
  if(entry.isDirectory())paths.push(...await modulePaths(file));
  else if(entry.isFile()&&/\.m?js$/.test(entry.name))paths.push(file);
 }
 return paths;
}
// Vinext uses dynamic import specifiers. Supply every built JS chunk explicitly,
// with the entrypoint first, instead of Miniflare's static import discovery.
const paths=await modulePaths(modulesRoot);
const modules=[main,...paths.filter(file=>file!==main).sort()].map(file=>({type:'ESModule',path:file}));
const runtime=new Miniflare({
 ...workerOptions,
 name:config.name,
 modules,
 modulesRoot,
 host:'127.0.0.1',
 port,
 defaultPersistRoot:path.join(projectRoot,'.wrangler/state/v3'),
 d1Persist:true,
 r2Persist:true,
 log:new Log(LogLevel.ERROR),
});
let stopping;
function stop(){
 stopping??=runtime.dispose().catch(error=>{console.error(error);process.exitCode=1;});
 return stopping;
}
process.once('SIGTERM',()=>void stop());
process.once('SIGINT',()=>void stop());
try{
 await runtime.ready;
 console.log('Immutable local verification Worker ready.');
}catch(error){
 console.error(error);
 process.exitCode=1;
 await stop();
}
