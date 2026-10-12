// Isolated behavioral fixtures. Never connects to the live website or database.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=process.cwd(),temporary=await mkdtemp(path.join(os.tmpdir(),'ahsan-native-'));
let checks=0;const ok=(value,message)=>{assert.ok(value,message);checks++;};
const eq=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);checks++;};
const rejects=async(action,message)=>{await assert.rejects(action,message);checks++;};
const throws=action=>{assert.throws(action);checks++;};
try{
 await writeFile(path.join(temporary,'package.json'),'{"type":"module"}');
 for(const file of ['clients/shared/protocol.ts','clients/shared/api.ts','clients/shared/connect.ts','clients/shared/contracts.ts','clients/shared/progress.ts','clients/shared/captions.ts','clients/shared/settings.ts','clients/desktop/src/security.ts','lib/preferences.ts']){
  const output=ts.transpileModule(await readFile(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_all,start,value,end)=>start+value+'.js'+end);
  const destination=path.join(temporary,file.replace(/\.ts$/,'.js'));await mkdir(path.dirname(destination),{recursive:true});await writeFile(destination,output);
 }
 const module=async file=>import(pathToFileURL(path.join(temporary,file)).href);
 const [{StreamClient},{ProgressQueue},{parseCaptions,captionAt},security,{preferenceForm},{defaults},{titleRoute,backend}]=await Promise.all(['clients/shared/api.js','clients/shared/progress.js','clients/shared/captions.js','clients/desktop/src/security.js','clients/shared/settings.js','lib/preferences.js','clients/shared/contracts.js'].map(module));
 for(const route of ['account','catalog?q=hello&page=2','library','history?filter=ongoing','title/Movie_X-1','playback/Series.1?episode=ep-1'])ok(security.allowedGet(route),'Viewer route permitted');
 for(const route of ['admin','../account','account#key','https://evil.example/account','title/a/b','catalog//evil',null])ok(!security.allowedGet(route),'Invalid route refused');
 ok(security.allowedForm('preferences',{section:'privacy',historyEnabled:'no'}));
 for(const [route,value] of [['admin',{role:'owner'}],['preferences',null],['library',{x:['x'.repeat(41)]}],['profile',{name:'x'.repeat(501)}]])ok(!security.allowedForm(route,value));
 const sample={titleId:'Movie_X',episodeId:'',position:4,duration:60};ok(security.validProgress(sample));
 for(const patch of [{position:NaN},{duration:Infinity},{position:-1},{position:61},{duration:86401},{titleId:'../x'}])ok(!security.validProgress({...sample,...patch}));
 eq(security.mediaTarget(backend+'/assets/abc-1').asset,'abc-1');eq(security.mediaTarget('https://cdn.example/film.mp4').asset,null);
 for(const value of ['http://cdn.example/a','https://secret@cdn.example/a',backend+'/api/admin/users'])throws(()=>security.mediaTarget(value));
 eq(security.localPath('ahsan://app/'),'index.html');throws(()=>security.localPath('ahsan://evil/index.html'));throws(()=>security.localPath('ahsan://app/%5csecret'));
 const rewritten=security.rewritePlaylist('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="'+backend+'/assets/key"\n'+backend+'/assets/segment\nhttps://cdn.example/segment.ts',backend+'/assets/list');
 ok(rewritten.includes('URI="ahsan://app/media/key"'));ok(rewritten.includes('ahsan://app/media/segment'));ok(rewritten.includes('https://cdn.example/segment.ts'));
 throws(()=>security.rewritePlaylist('http://cdn.example/segment.ts',backend+'/assets/list'));
 eq(titleRoute('title','My_Movie.1'), 'title/My_Movie.1');throws(()=>titleRoute('title','../../admin'));
 const privacy=preferenceForm('privacy',{...defaults,historyEnabled:false});eq(privacy.historyEnabled,'no');eq(privacy.rememberProgress,'yes');
 eq(preferenceForm('genres',{...defaults,favoriteGenres:['Action']}).favoriteGenres,['Action']);
 const cues=parseCaptions('WEBVTT\n\n00:00.000 --> 00:02.000\n<b>Hello</b> &amp; world\n\nNOTE hidden\nignore\n\n00:02.000 --> 00:03.000\nNext');
 eq(cues.length,2);eq(captionAt(cues,1),'Hello & world');eq(captionAt(cues,2),'Next');eq(captionAt(cues,3),'');throws(()=>parseCaptions('x'.repeat(1024*1024+1)));
 let clock=0,allowed=true,release;const sent=[],pending=new Promise(resolve=>{release=resolve;});
 const queue=new ProgressQueue(async value=>{sent.push(value);if(sent.length===1)await pending;},()=>allowed,()=>{},()=>clock);
 queue.sample(sample,true);queue.sample({...sample,position:10},true);queue.sample({...sample,position:20},true);eq(sent.length,1);
 release();await new Promise(resolve=>setTimeout(resolve,0));eq(sent.length,2);eq(sent[1].position,20);
 clock=1000;queue.sample({...sample,position:22});eq(sent.length,2);clock=17000;queue.sample({...sample,position:100});await new Promise(resolve=>setTimeout(resolve,0));eq(sent[2].position,60);
 allowed=false;queue.sample(sample,true);eq(sent.length,3);queue.close();allowed=true;queue.sample(sample,true);eq(sent.length,3);
 let failCalls=0;const failed=new ProgressQueue(async()=>{failCalls++;throw new Error('offline');},()=>true);failed.sample(sample,true);await new Promise(resolve=>setTimeout(resolve,0));eq(failCalls,1,'Mutations never implicitly retry');failed.close();
 let held;const inFlight=new Promise(resolve=>{held=resolve;});allowed=true;const privateWrites=[];
 const privacyQueue=new ProgressQueue(async value=>{privateWrites.push(value);await inFlight;},()=>allowed);
 privacyQueue.sample(sample,true);privacyQueue.sample({...sample,position:30},true);allowed=false;held();await new Promise(resolve=>setTimeout(resolve,0));eq(privateWrites.length,1,'Privacy change suppresses pending work');privacyQueue.close();
 const calls=[],connection={token:'as1.12345678-1234-1234-1234-123456789abc.'+'a'.repeat(64),expiresAt:Math.floor(Date.now()/1000)+100,scope:'viewer'};
 const transport=async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json'}});};
 const client=new StreamClient(backend,transport,'legacy');client.setConnection(connection);await client.get('title/My_Movie.1');eq(calls[0].options.headers.Authorization,'Bearer '+connection.token);eq(calls[0].options.redirect,'error');eq(calls[0].options.credentials,'omit');
 eq(client.mediaHeaders('https://cdn.example/video.mp4'),{});eq(client.mediaHeaders(backend+'/assets/file').Authorization,'Bearer '+connection.token);eq(client.mediaHeaders(backend+'/profile'),{});
 const sink=client.progressSink();client.setConnection({...connection,token:connection.token.replace(/a$/,'b')});await sink(sample);eq(calls.length,1,'Old player cannot use the replacement key');
 await rejects(()=>client.get('../admin'));client.setConnection(null);await rejects(()=>client.get('account'));
 const huge=new StreamClient(backend,async()=>new Response('x',{headers:{'content-length':String(1024*1024+1)}}));await rejects(()=>huge.captions('https://cdn.example/track.vtt'));
 console.log('PASS: '+checks+' native client behavior, privacy, transport and desktop boundary checks.');
}finally{await rm(temporary,{recursive:true,force:true});}
