// Serve an immutable build on a loopback port, without a dev reload proxy.
import { createVerificationRuntime } from './verification-runtime.mjs';
import { readFile,realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
const port=Number(process.argv[2]);
if(process.argv.length!==3||!Number.isInteger(port)||port<1||port>65535)throw new Error('A valid loopback verification port is required.');
const root=process.env.AHSAN_STREAM_VERIFY_PERSIST_ROOT;
if(!root||!path.isAbsolute(root)||!path.basename(root).startsWith('ahsan-stream-integration-')||path.dirname(await realpath(root))!==await realpath(tmpdir()))throw new Error('Streaming verification requires its own fresh temporary directory.');
const runtime=await createVerificationRuntime({port,persistRoot:path.join(root,'v3')});
let stopping;
function stop(){
 stopping??=runtime.dispose().catch(error=>{console.error(error);process.exitCode=1;});
 return stopping;
}
process.once('SIGTERM',()=>void stop());
process.once('SIGINT',()=>void stop());
try{
 const db=await runtime.getD1Database('DB');
 if((await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all()).results.length)throw new Error('Streaming verification does not migrate existing storage.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){
  const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');
  await db.batch(sql.split('--> statement-breakpoint').map(statement=>statement.trim()).filter(Boolean).map(statement=>db.prepare(statement)));
 }
 console.log('Immutable local verification Worker ready.');
}catch(error){
 console.error(error);
 process.exitCode=1;
 await stop();
}
