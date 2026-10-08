// Local-only factory for immutable built-Worker verification. Never deployed.
import { createRequire } from 'node:module';
import { readFile,readdir } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';

const require=createRequire(import.meta.url);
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

export async function createVerificationRuntime({port=0,persistRoot=path.join(projectRoot,'.wrangler/state/v3'),name,runtimeBindings={},outboundService}={}){
 if(!Number.isInteger(port)||port<0||port>65535)throw new Error('A valid loopback verification port is required.');
 const { unstable_getMiniflareWorkerOptions }=require('wrangler');
 const { Miniflare,Log,LogLevel }=createRequire(require.resolve('wrangler'))('miniflare');
 const configPath=path.join(projectRoot,'dist/server/wrangler.json');
 const config=JSON.parse(await readFile(configPath,'utf8'));
 if(config.d1_databases?.some(binding=>binding.remote)||config.r2_buckets?.some(binding=>binding.remote)){
  throw new Error('Verification requires local database and media bindings.');
 }
 const { main,workerOptions,externalWorkers }=unstable_getMiniflareWorkerOptions(configPath);
 if(externalWorkers.length)throw new Error('Verification does not start external or remote workers.');
 const modulesRoot=path.dirname(main),paths=await modulePaths(modulesRoot);
 const allowed=new Set(['STREAM_NATIVE_CLIENTS_ENABLED','SAFEPAY_ENVIRONMENT','SAFEPAY_PUBLIC_KEY','SAFEPAY_SECRET_KEY','SAFEPAY_WEBHOOK_SECRET','SAFEPAY_WEBHOOK_SECRET_PREVIOUS','STREAM_BILLING_ORIGIN','STREAM_VIEWING_MODE','STREAM_PAID_RELEASE_APPROVED','STREAM_ACTIVE_PLAN_HASH']);
 for(const [key,value] of Object.entries(runtimeBindings))if(!allowed.has(key)||typeof value!=='string')throw new Error('Verification accepts only named local billing fixture settings.');
 // Vinext uses dynamic imports; provide all built ES-module chunks explicitly.
 const modules=[main,...paths.filter(file=>file!==main).sort()].map(file=>({type:'ESModule',path:file}));
 const runtime=new Miniflare({
  ...workerOptions,name:name||config.name,modules,modulesRoot,
  host:'127.0.0.1',port,defaultPersistRoot:persistRoot,
  d1Persist:true,r2Persist:true,log:new Log(LogLevel.ERROR),
  bindings:{...(workerOptions.bindings||{}),...runtimeBindings},...(outboundService?{outboundService}:{}),
 });
 try{await runtime.ready;return runtime;}
 catch(error){await runtime.dispose();throw error;}
}
