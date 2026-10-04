// Complete own support browsing and return navigation on disposable loopback state.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';

if(process.argv.length!==2)throw new Error('Viewer-support checks accept no target or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'viewer-support-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','request-viewer@example.test'),OTHER=identity('other','request-other@example.test'),SUSPENDED=identity('suspended','request-suspended@example.test');
const userId=user=>user['oai-authenticated-user-id'];
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-viewer-support-'));
let runtime,db,checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
const plain=value=>JSON.parse(JSON.stringify(value));
const compiled=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
const decode=value=>value.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>');
const ticketIds=html=>[...html.matchAll(/data-ticket-id="([^"]+)"/g)].map(match=>decode(match[1]));
const field=(html,name)=>decode(html.match(new RegExp('name="'+name+'" value="([^"]*)"'))?.[1]||'');
const hrefs=html=>[...html.matchAll(/href="([^"]+)"/g)].map(match=>decode(match[1]));
const tickets=Array.from({length:125},(_,i)=>({id:'own-request-'+String(i).padStart(3,'0'),category:['account','playback','suggestion','other'][i%4],status:['open','in_progress','resolved'][i%3],subject:i===0?'<script>alert("request")</script>':i===1?'Literal %_ question':i===2?'Literal %X question':i===3?'رابطہ درخواست':'Bulk own request '+i,message:i===4?'Specific initial MESSAGE needle.':'Private initial message '+i,updated_at:2000000000-Math.floor(i/2)}));
const ordered=[...tickets].sort((a,b)=>b.updated_at-a.updated_at||(a.id<b.id?1:a.id>b.id?-1:0));
function matches(query){return ordered.filter(item=>(!['open','in_progress','resolved'].includes(query.status)||item.status===query.status)&&(!query.q||(item.subject+'\n'+item.message+'\n'+item.category+'\n'+item.id).toLowerCase().includes(query.q.toLowerCase())));}
async function request(route,{user=VIEWER,method='GET',data,native=false}={}){
 const base=new URL(await runtime.ready);assert.equal(base.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};if(method!=='GET'){headers.Origin=base.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,base),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const text=(await response.text()).replaceAll('<!-- -->','');return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function get(route,user=VIEWER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(data,{user=VIEWER,native=false,status=native?303:200}={}){const result=await request('/api/support',{user,method:'POST',data,native});same(result.status,status,'Support write');return result;}
async function saved(){return (await db.batch(['support_tickets','support_messages','audit_events'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(result=>result.results);}
async function view(query={}){
 const expected=matches(query),pages=Math.max(1,Math.ceil(expected.length/25)),page=Math.min(Number(query.page||1),pages);
 const html=await get('/support'+(Object.keys(query).length?'?'+new URLSearchParams(query):''));
 same(ticketIds(html),expected.slice((page-1)*25,page*25).map(item=>item.id),'Only the current complete own window renders.');
 check(html.includes(expected.length+' matching requests · Page '+page+' / '+pages),'Count and page cover every matching request.');
 check(!html.includes('Other-account secret')&&!html.includes('other-request-'),'Other-account requests never appear.');
 return html;
}

try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-viewer-support'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh local fixture state is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 await get('/admin',OWNER);for(const user of [VIEWER,OTHER,SUSPENDED])await get('/profile',user);
 await db.prepare("UPDATE members SET role='support',status='suspended' WHERE user_id=?").bind(userId(SUSPENDED)).run();
 await db.batch(tickets.map(item=>db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(item.id,userId(VIEWER),item.category,item.subject,item.message,item.status,1999999000,item.updated_at)));
 await db.batch(Array.from({length:75},(_,i)=>db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind('other-request-'+i,userId(OTHER),'account','Other-account secret '+i,'Other-account secret message','open',1999999000,2000001000)));
 await db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind('suspended-own',userId(SUSPENDED),'account','Suspended own question','Please help with access','open',1999999000,2000001000).run();
 const before=await saved();
 console.log('Checking complete private pages beyond the opening 50-request cap.');
 for(const page of ['1','2','3','5','9999'])await view({page});
 for(const query of [{q:'bulk',page:'3'},{q:'%_'},{q:'رابطہ'},{q:'specific initial message'},{q:'own-request-124'},{q:'suggestion'},{q:"' OR 1=1--"},{q:'<script>'},{q:'other-account secret'}])await view(query);
 for(const status of ['open','in_progress','resolved'])await view({q:'BuLk',status,page:'2'});
 const html=await view({q:'Bulk',status:'resolved',page:'2'});check(hrefs(html).includes('/support?q=Bulk&status=resolved'),'Previous keeps search/status and resets only the page.');
 check(html.includes('for="own-request-search"')&&html.includes('for="own-request-status"')&&html.includes('role="search"'),'Native search/status controls have visible labels.');
 const unsafe=await view({q:'<script>'});check(unsafe.includes('&lt;script&gt;')&&!unsafe.includes('<script>alert("request")'),'Stored subjects and search text are escaped.');
 check((await view({q:'no matches'})).includes('No requests match these filters'),'No matches retain clear-filter guidance.');
 check((await get('/support',OWNER)).includes('You have not sent a request yet.'),'An empty own history has the distinct original empty state.');
 same(ticketIds(await get('/support',SUSPENDED)),['suspended-own'],'Suspended users retain their own support access.');
 check((await get('/support',null)).includes('Continue with ChatGPT'),'Anonymous requests require native sign-in.');
 const invalid=await get('/support?q=other&q=Bulk&status=resolved&status=open&page=2&page=4');same(ticketIds(invalid),ordered.slice(0,25).map(item=>item.id),'Repeated HTML filter/page inputs normalize to the safe default.');
 same(await saved(),before,'Searching and paging preserve requests, replies and audit records.');
 console.log('Checking optional summary API pages without breaking the legacy response.');
 const legacy=await request('/api/support');same(legacy.status,200,'The original own-request API remains available.');same(Object.keys(legacy.json()),['tickets'],'Legacy response retains tickets only.');same(legacy.json().tickets.length,50,'Legacy response retains its documented recent-50 bound.');
 check(legacy.json().tickets.every(item=>item.user_id===userId(VIEWER))&&legacy.json().tickets.some(item=>item.message),'Legacy details remain scoped and compatible.');
 for(const query of [{page:'1'},{page:'3'},{page:'9999'},{q:'Bulk',status:'resolved',page:'2'},{q:'message needle'}]){
  const response=await request('/api/support?'+new URLSearchParams({...query,user_id:userId(OTHER)}));same(response.status,200,'Paged own support ignores a forged account selector.');
  const expected=matches(query),pages=Math.max(1,Math.ceil(expected.length/25)),page=Math.min(Number(query.page||1),pages),data=response.json();
  same(data,{tickets:expected.slice((page-1)*25,page*25).map(({id,category,subject,status,updated_at})=>({id,category,subject,status,updated_at})),total:expected.length,page,pages,pageSize:25},'API returns only bounded display metadata and complete counts.');
  check(!response.text.includes('"message":')&&!response.text.includes('"user_id":')&&!response.text.includes('other-request-'),'New summary pages omit messages and account identity.');
  check(/\bno-store\b/.test(response.headers.get('Cache-Control')||''),'Private support summaries cannot be cached.');
 }
 same((await request('/api/support?page=1',{user:OWNER})).json().total,0,'Owner role cannot turn the viewer API into a staff inbox.');
 same((await request('/api/support?page=1',{user:SUSPENDED})).json().tickets.map(item=>item.id),['suspended-own'],'Suspended summary API remains scoped.');
 for(const query of ['page=0','page=1.2','page=10001','page=2&page=3','status=unknown','status=open&status=resolved','q=a&q=b','q='+('x'.repeat(201))])same((await request('/api/support?'+query)).status,400,'Invalid/ambiguous API filters reject explicitly.');
 same((await request('/api/support?page=bad',{user:null})).status,401,'Authentication precedes metadata validation.');
 const trace=[],context=vm.createContext({URLSearchParams,supportListPageSize:25,database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const result=await db.batch(statements);trace.push(result.map(x=>x.results.length));return result;}})});
 for(const file of ['lib/staff-lists.ts','lib/support-list.ts','lib/server/support-list.ts'])vm.runInContext(compiled(await readFile(path.join(projectRoot,file),'utf8')),context);
 const actual=vm.runInContext('({viewerSupportList,supportReturnPath,supportListUrl,readSupportList})',context);
 const measured=await actual.viewerSupportList(userId(VIEWER),{q:'Bulk',status:'',page:3});check(measured.items.length===25&&measured.total>50,'Actual reader reaches beyond recent-only history.');same(trace.at(-1),[1,25],'Actual list reads one count and at most 25 display rows in one batch.');
 check(Object.keys(measured.items[0]).every(key=>['id','category','subject','status','updated_at'].includes(key)),'Actual read omits full message/user payloads.');
 console.log('Checking playback reports and complete thread/back/reply context.');
 const listPath='/support?q=Bulk&status=resolved&page=2&title=open-cinema&episode=ep-2',report=await get(listPath);
 check(report.includes('Open Cinema: playback issue')&&field(report,'title_id')==='open-cinema'&&field(report,'episode_id')==='ep-2','Playback reporting retains its validated title/episode.');
 check(report.includes('name="title" value="open-cinema"')&&report.includes('name="episode" value="ep-2"'),'Native filter forms retain the reporting context.');
 check(hrefs(report).includes('/support?title=open-cinema&episode=ep-2'),'Clear filters retains reporting context without saving or deleting requests.');
 const selected=matches({q:'Bulk',status:'resolved'})[25].id;
 await db.batch(Array.from({length:55},(_,i)=>db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,?,?)').bind(selected+'-reply-'+String(i).padStart(3,'0'),selected,i%2?userId(OWNER):userId(VIEWER),'Existing private reply '+i,i%2,2000000000)));
 const link=hrefs(report).find(href=>href.startsWith('/support/'+selected+'?'));check(link,'An older selected request has a native conversation link.');
 const url=new URL(link,'https://local.test');same(url.searchParams.get('return_to'),listPath,'Conversation opening retains the full safe list/report context.');
 const thread=await get(link);check(hrefs(thread).includes(listPath),'Back returns to exactly the filtered list.');
 const older=hrefs(thread).find(href=>href.startsWith('/support/'+selected+'?reply_page=2'));check(older,'Earlier reply pages remain available.');
 same(new URL(older,'https://local.test').searchParams.get('return_to'),listPath,'Reply-page navigation retains the list context.');
 const oldest=await get('/support/'+selected+'?reply_page=1&return_to='+encodeURIComponent(listPath));check(hrefs(oldest).includes(listPath),'Back from an earlier reply page remains correct.');
 same(field(oldest,'return_to'),listPath,'Reply forms preserve the safe return target.');
 const requestId=randomUUID(),message='Reply retains private list context.',body={action:'reply',ticket_id:selected,request_id:requestId,message,return_to:listPath};
 const reply=await post(body),redirect=new URL(reply.json().redirect,'https://local.test');same(redirect.searchParams.get('return_to'),listPath,'Confirmed enhanced reply retains all list context.');same(redirect.searchParams.get('notice'),'sent','Sent confirmation remains.');
 const native=await post(body,{native:true});same(native.headers.get('Location'),reply.json().redirect,'Native identical retry has the same safe destination.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?').bind(selected).first()).n,56,'Retry does not append a second reply.');
 const badTargets=['https://outside.example','//outside.example','/admin/support','/support?status=admin','/support?page=10001','/support?page=2&page=3','/support?q=a&q=b','/support?user_id=other','/support?q='+('x'.repeat(201)),'/support?episode=ep-2','/support?q=x#outside'];
 for(const target of badTargets){
  same(actual.supportReturnPath(target),undefined,'Unsafe or ambiguous support destinations reject.');
  same((await post({...body,return_to:target})).json().redirect,'/support/'+selected+'?notice=sent','Unsafe destinations use the compatible own-conversation fallback.');
 }
 const badThread=await get('/support/'+selected+'?return_to='+encodeURIComponent('//outside.example'));check(hrefs(badThread).includes('/support')&&!badThread.includes('href="//outside.example"'),'Unsafe thread context cannot escape the website.');
 const repeated=await get('/support/'+selected+'?return_to='+encodeURIComponent(listPath)+'&return_to='+encodeURIComponent('/support?status=open'));same(field(repeated,'return_to'),'/support','Repeated thread targets use the base own list.');
 const foreign=await request('/support/'+selected+'?return_to='+encodeURIComponent(listPath),{user:OTHER});same(foreign.status,404,'List return context never grants access to another conversation.');
 same((await request('/support/'+selected,{user:OWNER})).status,404,'Owner reads viewer conversations only through authorized staff routes.');
 const denied=await post({...body,request_id:randomUUID()},{user:OTHER,status:404});check(!denied.text.includes(message),'Cross-account reply failure reveals no saved reply text.');
 const freshId=randomUUID(),fresh={request_id:freshId,category:'account',subject:'Fresh native request',message:'A new private account question.',return_to:listPath};
 const created=await post(fresh,{native:true});same(new URL(created.headers.get('Location'),'https://local.test').searchParams.get('return_to'),listPath,'New-request confirmation retains safe list context.');
 await post(fresh);same((await db.prepare('SELECT COUNT(*) AS n FROM support_tickets WHERE id=?').bind(freshId).first()).n,1,'New-request retries remain idempotent.');
 same((await db.prepare('SELECT COUNT(*) AS n FROM support_tickets WHERE user_id=?').bind(userId(OTHER)).first()).n,75,'Own navigation/replies preserve every other account request.');
 const original=(await db.prepare('SELECT id,category,subject,message,created_at FROM support_tickets WHERE user_id=? AND id<>? ORDER BY id').bind(userId(VIEWER),freshId).all()).results;
 same(original,before[0].filter(item=>item.user_id===userId(VIEWER)).map(({id,category,subject,message,created_at})=>({id,category,subject,message,created_at})).sort((a,b)=>a.id.localeCompare(b.id)),'Original request content and IDs remain unchanged.');
 same((await request('/api/account/preferences',{method:'POST',data:{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'}})).status,200,'Roman Urdu is saved through the actual preferences API.');
 const ur=await get('/support?q=no-match');check(ur.includes('Request dhoondein')&&ur.includes('Filters saaf karein')&&ur.includes('Is filter mein koi request nahi'),'Search/status/empty guidance follows Roman Urdu.');
 const css=await readFile(path.join(projectRoot,'app/cinema.css'),'utf8');check(css.includes('.support-layout>section{min-width:0}')&&css.includes('@media(max-width:26rem){.support-toolbar'),'Support controls and long subjects have narrow-layout rules.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated viewer-support checks. Hosted sign-in, browser layout and device accessibility are not measured.');
