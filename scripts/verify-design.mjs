// Rendered route semantics and native navigation on an isolated built Worker.
// This is not browser layout, assistive-technology or media decoding acceptance.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {projectRoot} from './sites-env.mjs';
import {createVerificationRuntime} from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Design verification accepts no target, credentials or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'design-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','design-viewer@example.test'),OTHER=identity('other','design-other@example.test'),EDITOR=identity('editor','design-editor@example.test'),SUPPORT=identity('support','design-support@example.test'),ADMIN=identity('admin','design-admin@example.test'),SUSPENDED=identity('suspended','design-suspended@example.test');
const uid=user=>user['oai-authenticated-user-id'];
const longName=('A story & a <new> chapter on a remarkable journey اردو ').repeat(4).slice(0,200);
const fullDescription=('The full story remains readable on its title page. اردو & <details> ').repeat(75).slice(0,5000);
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-design-'));
let runtime,db,checks=0;
const routes=new Set();
const check=(value,label)=>{assert.ok(value,label);checks++;};
const same=(value,expected,label)=>{assert.deepEqual(value,expected,label);checks++;};
async function request(route,{user=null,data}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:'text/html',...(user||{})};if(data){headers.Origin=origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method:data?'POST':'GET',headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 return {status:response.status,headers:response.headers,html:(await response.text()).replaceAll('<!-- -->','')};
}
function inspect(html){return JSON.parse(execFileSync('python3',['scripts/inspect-document.py'],{cwd:projectRoot,input:html,encoding:'utf8',maxBuffer:2*1024*1024}));}
async function page(route,user=null,{status=200,account,studio=false}={}){
 const response=await request(route,{user});same(response.status,status,'Route: '+route);routes.add(route);
 const doc=inspect(response.html),label=route+': ';
 same(doc.mainCount,1,label+'one main landmark');same(doc.h1.length,1,label+'one primary heading');
 same(doc.duplicateIds,[],label+'unique IDs');check(doc.ids.includes('main-content'),label+'working skip link target');
 same(doc.missingImageAlt,[],label+'all images declare alt');same(doc.unlabelledControls,[],label+'all fields have labels');
 same(doc.unnamedActions,[],label+'links, buttons and disclosure controls have names');same(doc.brokenReferences,[],label+'label/description references resolve');same(doc.missingFragments,[],label+'in-page links resolve');
 check(doc.styles.length>0,label+'compiled styles present');
 if(account){const nav=doc.navs.find(nav=>nav.class==='account-nav');check(nav,label+'account navigation present');same(nav.links.filter(link=>link.current==='page').map(link=>link.href),[account],label+'current account destination');check(doc.classes.includes('account-workspace'),label+'shared account workspace');}
 if(studio){check(doc.classes.includes('admin-shell'),label+'Studio shell');check(doc.details.some(d=>d.id==='staff-navigation'&&'open' in d),label+'navigation has a working no-JS disclosure fallback');check(doc.scripts.includes('/studio-nav.js?v=studio-2'),label+'navigation enhancement served');}
 return {doc,html:response.html};
}
function navigationFixture(route,compact=false,hrefs=['/admin','/admin/media','/admin/dashboard','/admin/support','/admin/users','/admin/operations','/admin/billing','/admin/activity','/admin/guide','/admin/handover']){
 let onChange;const media={matches:compact,addEventListener(type,handler){same(type,'change','Resize listener');onChange=handler;}};
 const links=hrefs.map(href=>({attrs:{href},classes:[],getAttribute(name){return this.attrs[name]},setAttribute(name,value){this.attrs[name]=value},classList:{add(value){this.node.classes.push(value)}}}));for(const link of links)link.classList.node=link;
 const shell={open:true,querySelectorAll(){return links}};
 vm.runInNewContext(navigationSource,{document:{getElementById:id=>id==='staff-navigation'?shell:null},window:{location:{pathname:route},matchMedia:()=>media}});
 return {shell,links,change(value){media.matches=value;onChange();}};
}
const navigationSource=await readFile(path.join(projectRoot,'public/studio-nav.js'),'utf8');
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-design-fixture',outboundService:()=>{throw new Error('Design fixtures do not access external services.');}});
 db=await runtime.getD1Database('DB');check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only a fresh fixture is initialized');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 for(const user of [OWNER,VIEWER,OTHER,EDITOR,SUPPORT,ADMIN,SUSPENDED])await request('/profile',{user});
 await db.batch([['editor',EDITOR],['support',SUPPORT],['admin',ADMIN],['admin',SUSPENDED]].map(([role,user])=>db.prepare('UPDATE members SET role=?,status=? WHERE user_id=?').bind(role,user===SUSPENDED?'suspended':'active',uid(user))));
 const bucket=await runtime.getR2Bucket('BUCKET');
 for(const [id,file,kind,type] of [['design-video','public/media/sintel-trailer.mp4','video','video/mp4'],['design-poster','public/images/bunny.jpg','poster','image/jpeg'],['design-subtitle',null,'subtitle','text/vtt']]){
  const bytes=file?await readFile(path.join(projectRoot,file)):Buffer.from('WEBVTT\n\n00:00.000 --> 00:02.000\nFixture caption\n');await bucket.put('design/'+id,bytes,{httpMetadata:{contentType:type}});
  await db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,created_at) VALUES (?,?,?,?,?,?,?,'ready',?)").bind(id,uid(OWNER),'design/'+id,id,kind,type,bytes.length,2000000000).run();
 }
 for(const [id,type,status] of [['design-movie','movie','published'],['design-series','series','published'],['design-draft','movie','draft']])await db.prepare('INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,poster_asset,video_asset,subtitle_asset,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,id==='design-draft'?'Private draft <secret>':id==='design-movie'?longName:'A story & a <new> chapter '+id,type,2026,'52 sec',id==='design-movie'?fullDescription:'A useful description with escaped <markup> and a long story title.','["Adventure","Fixture"]','English',status,'design-poster',type==='movie'?'design-video':null,type==='movie'?'design-subtitle':null,2000000000,id==='design-movie'?2000000001:2000000000).run();
 for(let i=1;i<=2;i++)await db.prepare('INSERT INTO episodes (id,title_id,season,number,title,duration,video_asset,subtitle_asset) VALUES (?,?,?,?,?,?,?,?)').bind('design-episode-'+i,'design-series',i,1,'Chapter '+i+' & <story>','52 sec','design-video','design-subtitle').run();
 await db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(uid(VIEWER),'design-movie',2000000000).run();
 await db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,15,52,2000000000)').bind(uid(VIEWER),'design-series','design-episode-1').run();
 await db.prepare("INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES ('design-ticket',?,'playback','A playback question & <detail>','My private problem description.','in_progress',2000000000,2000000000)").bind(uid(VIEWER)).run();
 await db.prepare("INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES ('design-reply','design-ticket',?,'A useful staff reply.',1,2000000001)").bind(uid(SUPPORT)).run();
 await db.prepare("INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES ('design-other-ticket',?,'account','PRIVATE OTHER REQUEST','A separate private message.','open',2000000000,2000000000)").bind(uid(OTHER)).run();
 for(const [id,user,environment] of [['design-live-order',VIEWER,'live'],['design-test-order',OWNER,'sandbox']])await db.prepare("INSERT INTO billing_orders (id,user_id,request_id,provider,environment,amount_minor,currency,status,created_at,updated_at) VALUES (?,?,?,'safepay',?,12500,'PKR','paid',2000000000,2000000000)").bind(id,uid(user),'request-'+id,environment).run();
 for(const [id,expires,applied,result] of [['design-preview',Math.floor(Date.now()/1000)+1800,0,'{}'],['design-expired',1,0,'{}'],['design-complete',Math.floor(Date.now()/1000)+1800,1,'{"titles":1,"episodes":0,"kept":2}']])await db.prepare('INSERT INTO catalog_recoveries (id,owner_id,filename,payload,created_at,expires_at,applied_at,result) VALUES (?,?,?,?,?,?,?,?)').bind(id,uid(OWNER),'fixture.json','{"titles":[],"episodes":[],"assets":[]}',1,expires,applied,result).run();
 console.log('Checking every viewer/account and Studio page family on the actual built Worker.');
 for(const route of ['/','/?type=movie','/?type=series','/?q=no-match','/title/sintel','/title/design-movie','/title/design-series','/watch/sintel','/watch/design-movie','/watch/design-series?episode=design-episode-1','/help','/privacy','/terms','/signin','/signup','/playback-paused'])await page(route);
 for(const [route,account] of [['/profile','/profile'],['/settings','/settings'],['/library','/library'],['/profile/history','/profile/history'],['/membership','/membership'],['/membership/checkout?id=design-live-order','/membership'],['/support','/support'],['/support/design-ticket','/support'],['/help','/help']]){
  const p=await page(route,VIEWER,{account});check(!p.html.includes('PRIVATE OTHER REQUEST'),route+' preserves another account’s private requests');check(!p.doc.navs.some(nav=>nav.links.some(link=>link.href?.startsWith('/admin'))),route+' shows no staff links to viewers');
 }
 await page('/account-restricted',SUSPENDED);
 for(const action of ['clear-history','clear-list','reset-settings','delete-data'])await page('/settings/manage?action='+action,VIEWER);
 const studio=['/admin','/admin/new','/admin/design-movie','/admin/design-series','/admin/design-movie/review','/admin/design-movie/delete','/admin/media','/admin/media/design-video','/admin/media/design-video/details','/admin/media/pick?kind=video&field=title_video_asset&return_to=%2Fadmin%2Fnew','/admin/dashboard','/admin/users','/admin/operations','/admin/backups','/admin/media-backup','/admin/recovery','/admin/recovery-check','/admin/recovery/design-preview','/admin/recovery/design-expired','/admin/recovery/design-complete','/admin/checks','/admin/billing','/admin/billing/orders','/admin/billing/orders/design-live-order','/admin/billing/checkout?id=design-test-order','/admin/activity','/admin/support','/admin/support/design-ticket','/admin/guide','/admin/handover'];
 for(const route of studio)await page(route,OWNER,{studio:true});
 const launch=await request('/admin/handover',{user:OWNER});
 check(launch.html.includes('Run your free website')&&launch.html.includes('free-launch-heading'),'The Owner sees the free operating sequence.');
 check(launch.html.includes('Financial transactions are unsupported on this Sites hosting')&&launch.html.includes('$1 monthly / $10 yearly'),'The launch review explains preserved price drafts and permitted-hosting acceptance.');
 for(const user of [VIEWER,EDITOR,SUPPORT,ADMIN,SUSPENDED]){
  const blocked=await request('/admin/handover',{user});same(blocked.status,404,'Nonowners cannot open the launch review');check(!blocked.html.includes('Run your free website'),'Denied accounts see no Owner operating content');
 }
 const handbook=await request('/api/admin/guide',{user:OWNER});same(handbook.status,200,'Owner can download the operating guide');
 same(handbook.headers.get('content-type'),'text/markdown; charset=utf-8','Guide download declares Markdown UTF-8');same(handbook.headers.get('content-disposition'),'attachment; filename="ahsan-stream-owner-guide.md"','Guide download has a safe filename');
 check(handbook.headers.get('cache-control').includes('no-store'),'Private guide download is not cached');same(handbook.headers.get('x-content-type-options'),'nosniff','Guide content type is not guessed');
 same(handbook.html,await readFile(path.join(projectRoot,'docs/OWNER-GUIDE.md'),'utf8'),'Downloaded guide exactly matches generated source handover document');
 check(!handbook.html.includes(uid(OWNER))&&!handbook.html.includes(OWNER['oai-authenticated-user-email'])&&!handbook.html.includes('PRIVATE OTHER REQUEST'),'Guide has no account IDs, email or private records');
 for(const user of [VIEWER,EDITOR,SUPPORT,ADMIN,SUSPENDED]){const blocked=await request('/admin/guide',{user});same(blocked.status,404,'Nonowners cannot view the Owner guide');check(!blocked.html.includes('Complete backup set banayein'),'Denied guide page contains no Owner handbook content');const download=await request('/api/admin/guide',{user});same(download.status,403,'Nonowners cannot download the guide');check(!download.html.includes('Final acceptance worksheet'),'Denied guide download contains no handbook');}
 const anonymousGuide=await request('/api/admin/guide');same(anonymousGuide.status,401,'Anonymous guide download requires sign-in');
 for(const [user,route,expected] of [[EDITOR,'/admin',['/admin','/admin/media']],[SUPPORT,'/admin/support',['/admin/support']],[ADMIN,'/admin/dashboard',['/admin','/admin/media','/admin/dashboard','/admin/support']]]){
  const p=await page(route,user,{studio:true});same(p.doc.navs.find(nav=>nav.class==='admin-nav').links.filter(link=>link.href.startsWith('/admin')).map(link=>link.href),expected,'Only permitted staff tools are included in rendered navigation');
 }
 const longTitle=await page('/title/design-movie',VIEWER);same(longTitle.doc.h1,[longName],'A long Unicode title remains complete in the primary heading');check(longTitle.html.includes(fullDescription.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')),'The full uploaded description remains available in title information');
 const player=await page('/watch/design-movie',VIEWER);same(player.doc.video.length,1,'One playable video element');for(const id of ['stream-video','player-tools','player-play','seek-back','seek-forward','player-speed','player-fullscreen','sleep-timer','toggle-subtitles','resume-actions','progress-status','video-error','retry-video','video-access-link'])check(player.doc.ids.includes(id),'Accessible player hook '+id);
 same(player.doc.video[0]['data-save-progress'],'yes','The viewer’s progress stays enabled');check('controls' in player.doc.video[0],'Native video controls are retained');
 for(const state of [{theme:'light',textSize:'large',contrast:'high',reduceMotion:'yes'},{theme:'system',textSize:'standard',contrast:'standard'}]){
  const saved=await request('/api/account/preferences',{user:VIEWER,data:{section:'display',language:'en',cardSize:'comfortable',...state}});same(saved.status,303,'Native display settings save');const p=await page('/settings',VIEWER,{account:'/settings'});same(p.doc.html['data-theme'],state.theme,'Saved theme is rendered');same(p.doc.html['data-contrast'],state.contrast,'Saved contrast is rendered');same(p.doc.html['data-text-size'],state.textSize,'Saved text size is rendered');
 }
 await request('/api/account/preferences',{user:VIEWER,data:{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'}});
 for(const [route,account] of [['/settings','/settings'],['/library','/library'],['/support','/support'],['/membership','/membership']]){const p=await page(route,VIEWER,{account});same(p.doc.html.lang,'ur-Latn','Roman Urdu presentation remains available');}
 await page('/missing-story',null,{status:404});await page('/admin/missing-title',OWNER,{status:404,studio:true});
 for(const user of [VIEWER,SUSPENDED]){const p=await page('/admin',user,{status:404});check(!p.doc.classes.includes('admin-shell'),'Unauthorized accounts cannot see staff workspace');}
 const nativeError=await request('/api/account/preferences',{user:VIEWER,data:{section:'display',theme:'invalid'}});same(nativeError.status,400,'Invalid native settings use the error screen');check(nativeError.html.includes('/form-error.css'),'Native error screen has shared styling');
 console.log('Checking compact/desktop navigation, nested routes and keyboard-native fallbacks.');
 for(const [route,href] of [['/admin','/admin'],['/admin/design-series?episode=x','/admin'],['/admin/media/design-video/details','/admin/media'],['/admin/media-backup','/admin/media'],['/admin/billing/orders/design-live-order','/admin/billing'],['/admin/recovery/design-preview','/admin/operations'],['/admin/checks','/admin/operations'],['/admin/backups','/admin/operations'],['/admin/support/design-ticket','/admin/support'],['/admin/guide','/admin/guide']]){
  const fixture=navigationFixture(route);same(fixture.shell.open,true,'Desktop navigation stays open');same(fixture.links.filter(link=>link.attrs['aria-current']==='page').map(link=>link.attrs.href),[href],'Nested route highlights the correct section');fixture.change(true);same(fixture.shell.open,false,'Compact sidebar closes at a breakpoint change');fixture.shell.open=true;fixture.change(false);same(fixture.shell.open,true,'Resizing restores desktop navigation');
 }
 const mobile=navigationFixture('/admin/support/design-ticket',true,['/admin/support']);same(mobile.shell.open,false,'Compact navigation starts collapsed');same(mobile.links[0].attrs['aria-current'],'page','Support-only staff keep the current section');
 vm.runInNewContext(navigationSource,{document:{getElementById:()=>null}});check(true,'Enhancement is inert outside Studio');
 const css=await readFile(path.join(projectRoot,'app/cinema.css'),'utf8');
 const palette=block=>Object.fromEntries([...block.matchAll(/--([a-z-]+):\s*(#[a-f0-9]{6})\b/gi)].map(match=>[match[1],match[2]]));
 const dark=palette(css.match(/:root\s*\{([^}]+)\}/)[1]),light={...dark,...palette(css.match(/html\[data-theme="light"\]\s*\{([^}]+)\}/)[1])};
 const luminance=hex=>{const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
 const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for(const [name,values] of [['dark',dark],['light',light]])for(const [foreground,background,minimum] of [['foreground','background',7],['muted-foreground','background',4.5],['muted-foreground','card',4.5],['muted-foreground','secondary',4.5],['primary-foreground','primary',4.5],['primary','accent',4.5],['destructive','card',4.5],['input','card',3],['ring','card',3]])check(ratio(values[foreground],values[background])>=minimum,`${name} ${foreground} on ${background} meets its contrast target`);
 for(const foreground of ['cinema-text','cinema-muted','cinema-lime'])check(ratio(dark[foreground],dark['cinema-ink'])>=4.5,'Cinematic reading surfaces meet their contrast target');
 console.log(`PASS: ${checks} isolated design/navigation checks across ${routes.size} rendered routes. Browser layout, screen-reader operation and video decoding are not measured.`);
}finally{if(runtime)await runtime.dispose();await rm(temporary,{recursive:true,force:true});}
