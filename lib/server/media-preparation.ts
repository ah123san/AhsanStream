/** Bounds preparation only. A streamed movie has no playback-duration limit. */
export const MEDIA_PREPARATION_MS=30_000;
export class MediaPreparationError extends Error {
 constructor(public code:'storage-timeout'|'request-aborted'){super(code);}
}

// Storage cancellation can itself wait indefinitely. Start cleanup, consume its
// rejection and return the safe failure without exposing/buffering these bytes.
export function discardMediaBody(value:unknown){
 if(!value||typeof value!=='object'||!('body' in value))return;
 const body=value.body;
 if(!body||typeof body!=='object'||!('cancel' in body)||typeof body.cancel!=='function')return;
 try{void Promise.resolve(body.cancel()).catch(()=>{});}catch{ /* best-effort cleanup */ }
}

export function prepareMediaRequest(signal:AbortSignal){
 const deadline=Date.now()+MEDIA_PREPARATION_MS;
 return {
  read<T>(operation:()=>Promise<T>):Promise<T>{
   if(signal.aborted)return Promise.reject(new MediaPreparationError('request-aborted'));
   const remaining=deadline-Date.now();
   if(remaining<=0)return Promise.reject(new MediaPreparationError('storage-timeout'));
   return new Promise<T>((resolve,reject)=>{
    let settled=false,timer:ReturnType<typeof setTimeout>;
    const finish=()=>{if(settled)return false;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);return true;};
    const fail=(error:unknown)=>{if(finish())reject(error);};
    const abort=()=>fail(new MediaPreparationError('request-aborted'));
    timer=setTimeout(()=>fail(new MediaPreparationError('storage-timeout')),remaining);
    signal.addEventListener('abort',abort,{once:true});
    if(signal.aborted){abort();return;}
    let pending:Promise<T>;
    try{pending=operation();}catch(error){fail(error);return;}
    Promise.resolve(pending).then(value=>{
     if(settled){discardMediaBody(value);return;}
     if(signal.aborted){discardMediaBody(value);abort();return;}
     if(Date.now()>=deadline){discardMediaBody(value);fail(new MediaPreparationError('storage-timeout'));return;}
     if(finish())resolve(value);
    },fail);
   });
  }
 };
}
