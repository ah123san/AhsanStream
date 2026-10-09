import {app,BrowserWindow,ipcMain,net,protocol,safeStorage,session,shell} from 'electron';
import {createHash,randomBytes} from 'node:crypto';
import {readFile,writeFile,rename,rm} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {StreamClient,type Connection} from '../../shared/api';
import {backend,type Account} from '../../shared/contracts';
import {allowedForm,allowedGet,localPath,mediaTarget,validProgress,rewritePlaylist} from './security';
protocol.registerSchemesAsPrivileged([{scheme:'ahsan',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true}}]);
const client=new StreamClient(backend);let verifier='',currentUser='',connected=false,deviceEpoch=0;let mutations=Promise.resolve();
function serialize<T>(fn:()=>Promise<T>):Promise<T>{const task=mutations.then(fn,fn);mutations=task.then(()=>{},()=>{});return task;}
function storageFile(){return path.join(app.getPath('userData'),'viewer-connection.enc');}
function protectedStorage(){if(!safeStorage.isEncryptionAvailable()||process.platform==='linux'&&safeStorage.getSelectedStorageBackend()==='basic_text')throw new Error('Protected OS storage is unavailable. Use the website.');}
async function save(value:Connection){protectedStorage();const target=storageFile(),temporary=target+'.tmp';await writeFile(temporary,safeStorage.encryptString(JSON.stringify({origin:backend,connection:value})),{mode:0o600});await rename(temporary,target);}
async function restore(){try{protectedStorage();const raw=JSON.parse(safeStorage.decryptString(await readFile(storageFile())));if(raw.origin!==backend||raw.connection.expiresAt<=Date.now()/1000)throw new Error('Expired account connection.');client.setConnection(raw.connection);connected=true;}catch{await rm(storageFile(),{force:true});}}
async function account(){if(!connected)return null;const value=await client.get<Account>('account');currentUser=value.userId;return {...value,deviceEpoch};}
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' https: blob:; connect-src 'self' https:; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'";
app.whenReady().then(async()=>{
    await restore();
    protocol.handle('ahsan',async request=>{try{
        const route=localPath(request.url);
        if(route.startsWith('media/')){
            if(!['GET','HEAD'].includes(request.method)||!connected)return new Response('Unavailable',{status:403});
            const asset=route.slice(6);if(!/^[A-Za-z0-9_.-]+$/.test(asset))return new Response('Missing',{status:404});
            const url=backend+'/assets/'+asset,headers=new Headers(client.mediaHeaders(url));
            for(const key of ['range','if-none-match','if-modified-since','if-range']){const value=request.headers.get(key);if(value)headers.set(key,value);}
            const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
            try{const response=await fetch(url,{method:request.method,headers,redirect:'error',credentials:'omit',signal:controller.signal});
                const output=new Headers();for(const key of ['content-type','content-length','content-range','accept-ranges','etag','last-modified']){const value=response.headers.get(key);if(value)output.set(key,value);}
                output.set('cache-control','private, no-store');output.set('x-content-type-options','nosniff');
                if(request.method==='GET'&&response.ok&&/mpegurl/i.test(output.get('content-type')||'')){
                    if(Number(output.get('content-length'))>1024*1024)return new Response('Playlist too large',{status:413});
                    const reader=response.body?.getReader();let raw='',size=0;
                    if(reader){const decoder=new TextDecoder();try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1024*1024){await reader.cancel();throw new Error('Playlist too large.');}raw+=decoder.decode(part.value,{stream:true});}raw+=decoder.decode();}finally{reader.releaseLock();}}
                    output.delete('content-length');output.delete('content-range');output.delete('etag');return new Response(rewritePlaylist(raw,url),{headers:output});
                }
                return new Response(response.body,{status:response.status,headers:output});
            }finally{clearTimeout(timer);}
        }
        if(!['GET','HEAD'].includes(request.method))return new Response('Unavailable',{status:405});
        const root=path.join(__dirname,'renderer'),target=path.resolve(root,route);if(!target.startsWith(root+path.sep))return new Response('Missing',{status:404});
        const response=await net.fetch(pathToFileURL(target).href);const headers=new Headers(response.headers);headers.set('Content-Security-Policy',csp);headers.set('X-Content-Type-Options','nosniff');return new Response(response.body,{status:response.status,headers});
    }catch{return new Response('Unavailable',{status:404});}});
    session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
    session.defaultSession.setPermissionCheckHandler(()=>false);
    const window=new BrowserWindow({width:1280,height:820,minWidth:720,minHeight:550,title:'Ahsan Stream',backgroundColor:'#080b14',webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
    ipcMain.handle('stream',async(event,action,...args)=>{
        if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||event.senderFrame.url!=='ahsan://app/'&&event.senderFrame.url!=='ahsan://app/index.html')throw new Error('Unauthorized app frame.');
        if(action==='get'&&allowedGet(args[0]))return client.get(args[0]);
        if(action==='media'){const media=mediaTarget(args[0]);let hls=/\.m3u8(?:\?|$)/i.test(media.url);
            if(media.asset){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{const response=await fetch(media.url,{method:'HEAD',headers:client.mediaHeaders(media.url),redirect:'error',credentials:'omit',signal:controller.signal});if(!response.ok)throw new Error('Video unavailable.');hls=/mpegurl/i.test(response.headers.get('content-type')||'');}finally{clearTimeout(timer);}}
            return {url:media.asset?'ahsan://app/media/'+media.asset:media.url,hls};}
        if(action==='captions'){const media=mediaTarget(args[0]);return client.captions(media.url);}
        if(action==='website'&&['home','devices','support'].includes(args[0]))return shell.openExternal(backend+({home:'',devices:'/profile/devices',support:'/support'}[args[0] as 'home'|'devices'|'support']));
        return serialize(async()=>{
            if(action==='account')return account();
            if(action==='begin'){verifier=randomBytes(32).toString('hex');return shell.openExternal(client.connectionUrl(createHash('sha256').update(verifier).digest('hex')));}
            if(action==='activate'){if(!verifier||typeof args[0]!=='string'||args[0].length>200)throw new Error('Start a new connection from this app.');const secret=verifier;verifier='';const connection=await client.activate(args[0].trim(),secret);await save(connection);deviceEpoch++;client.setConnection(connection);connected=true;return account();}
            if(action==='disconnect'){const revoke=connected?client.disconnect():Promise.resolve();client.setConnection(null);currentUser='';connected=false;verifier='';deviceEpoch++;await Promise.all([rm(storageFile(),{force:true}),revoke]);return;}
            if(action==='form'&&allowedForm(args[0],args[1]))return client.form(args[0],args[1]);
            if(action==='progress'&&args[0]===currentUser&&currentUser&&args[1]===deviceEpoch&&validProgress(args[2]))return client.progress(args[2]);
            throw new Error('Unsupported viewer action.');
        });
    });
    window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    window.webContents.on('will-navigate',(event,url)=>{if(url!=='ahsan://app/'&&url!=='ahsan://app/index.html')event.preventDefault();});
    window.webContents.on('will-attach-webview',event=>event.preventDefault());
    await window.loadURL('ahsan://app/');
});
app.on('window-all-closed',()=>app.quit());
