/** A connection probe is separate from playback, integrity and whole-bucket backup. */
export const STORAGE_HEALTH_MS=5_000;
export type StorageHealth='connected'|'unavailable'|'timed_out';

export async function mediaStorageHealth(read:()=>Promise<unknown>):Promise<StorageHealth>{
 const deadline=Date.now()+STORAGE_HEALTH_MS;
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  // Both settlements are consumed, even after the deadline. An already issued
  // provider operation cannot be recalled, and no object names are returned.
  const pending=Promise.resolve().then(read).then(
   ():StorageHealth=>Date.now()>=deadline?'timed_out':'connected',
   ():StorageHealth=>Date.now()>=deadline?'timed_out':'unavailable'
  );
  return await Promise.race([pending,new Promise<StorageHealth>(resolve=>{
   timer=setTimeout(()=>resolve('timed_out'),STORAGE_HEALTH_MS);
  })]);
 }finally{if(timer!==undefined)clearTimeout(timer);}
}
