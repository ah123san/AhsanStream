// Serve an immutable build on a loopback port, without a dev reload proxy.
import { createVerificationRuntime } from './verification-runtime.mjs';
const port=Number(process.argv[2]);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('A valid loopback verification port is required.');
const runtime=await createVerificationRuntime({port});
let stopping;
function stop(){
 stopping??=runtime.dispose().catch(error=>{console.error(error);process.exitCode=1;});
 return stopping;
}
process.once('SIGTERM',()=>void stop());
process.once('SIGINT',()=>void stop());
try{
 console.log('Immutable local verification Worker ready.');
}catch(error){
 console.error(error);
 process.exitCode=1;
 await stop();
}
