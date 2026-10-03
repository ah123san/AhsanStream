// Private staff search/pagination on fresh disposable loopback D1/R2.
// No production URL, account, backup or existing state path is accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Staff-list verification accepts no target or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'staff-list-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),ADMIN=identity('admin','staff-list-admin@example.test'),SUPPORT=identity('support','staff-list-support@example.test'),EDITOR=identity('editor','staff-list-editor@example.test'),VIEWER=identity('viewer','staff-list-viewer@example.test'),OTHER=identity('other','staff-list-other@example.test'),SUSPENDED=identity('suspended','staff-list-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-staff-lists-'));
let runtime,db,checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,user=OWNER){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const response=await fetch(new URL(route,origin),{headers:{Accept:'text/html',...(user||{})},redirect:'manual',signal:AbortSignal.timeout(15000)});
 return {status:response.status,text:(await response.text()).replaceAll('<!-- -->','')};
}
async function get(route,user=OWNER){const result=await request(route,user);same(result.status,200,route);return result.text;}
const pageIds=(html,kind)=>[...html.matchAll(new RegExp('data-'+kind+'-id="([^"]+)"','g'))].map(match=>match[1]);
const hrefs=html=>[...html.matchAll(/href="([^"]+)"/g)].map(match=>match[1].replaceAll('&amp;','&'));
async function savedRows(){
 const tables=['support_tickets','support_messages','audit_events','titles','episodes','assets','profiles','settings','library_items','watch_progress','catalog_backups','catalog_recoveries'];
 const result=await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')));
 return Object.fromEntries(tables.map((table,index)=>[table,result[index].results]));
}
async function actualReaders(){
 const trace={batches:0,lengths:[]},context=vm.createContext({URLSearchParams,database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{trace.batches++;const result=await db.batch(statements);trace.lengths.push(result.map(item=>item.results.length));return result;}})});
 for(const file of ['lib/staff-lists.ts','lib/server/staff-lists.ts']){
  const source=await readFile(path.join(projectRoot,file),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s*\{[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
  vm.runInContext(compiled,context,{filename:file});
 }
 return {...vm.runInContext('({readStaffList,activityList,supportList})',context),trace};
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-staff-list-fixture'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh local fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 check((await get('/admin/activity')).includes('Recorded staff actions will appear here.'),'The empty audit history is distinct from no search matches.');
 for(const user of [ADMIN,SUPPORT,EDITOR,VIEWER,OTHER,SUSPENDED])await get('/profile',user);
 await db.batch([db.prepare("UPDATE members SET role='admin' WHERE user_id=?").bind(ADMIN['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 check((await get('/admin/support',SUPPORT)).includes('No matching support requests.'),'An empty support inbox still renders normally.');
 const tickets=[],audits=[];
 for(let i=0;i<125;i++){
  const id='private-ticket-'+String(i).padStart(3,'0'),user_id=i===124?'removed-fixture-user':(i%2?OTHER:VIEWER)['oai-authenticated-user-id'],category=['playback','account','suggestion','other'][i%4],status=['open','in_progress','resolved'][i%3];
  const subject=i===0?'رابطہ درخواست':i===1?'<script>alert("ticket")</script>':i===2?'Literal %_ request':i===3?'Literal %X request':'PRIVATE Bulk request '+i;
  const message=i===12?'Specific MESSAGE needle & <safe>.':'Private viewer message '+i;
  tickets.push({id,user_id,category,status,subject,message,email:i===124?null:(i%2?OTHER:VIEWER)['oai-authenticated-user-email']});
 }
 await db.batch(tickets.map(ticket=>db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(ticket.id,ticket.user_id,ticket.category,ticket.subject,ticket.message,ticket.status,2000000000,2000000000)));
 for(let i=0;i<105;i++){
  const details=i===0?'{invalid':i===1?'null':i===2?'[]':i===3?'"scalar"':JSON.stringify(i===4?{title:'رابطہ فلم'}:i===5?{name:'Literal %_ file.mp4'}:i===6?{name:'Literal %X file.mp4'}:i===7?{email:'changed-user@example.test'}:i===8?{title:'<script>alert("audit")</script>'}:{title:'PRIVATE Event '+i});
  audits.push({id:'private-audit-'+String(i).padStart(3,'0'),actor_email:i%2?ADMIN['oai-authenticated-user-email']:OWNER['oai-authenticated-user-email'],action:i%3?'catalog.update':'media.upload',target_id:'private-target-'+i,details});
 }
 await db.batch(audits.map(event=>db.prepare('INSERT INTO audit_events (id,actor_id,actor_email,action,target_id,details,created_at) VALUES (?,?,?,?,?,?,?)').bind(event.id,OWNER['oai-authenticated-user-id'],event.actor_email,event.action,event.target_id,event.details,2000000000)));
 const before=await savedRows(),sortedTickets=[...tickets].reverse(),sortedAudits=[...audits].reverse();
 console.log('Checking stable complete pages and clamped empty/oversized requests.');
 for(const [page,start,count,actualPage] of [[1,0,25,1],[2,25,25,2],[5,100,25,5],[6,100,25,5],[999999,100,25,5],[-1,0,25,1]]){
  const html=await get('/admin/support?page='+page,SUPPORT);same(pageIds(html,'ticket'),sortedTickets.slice(start,start+count).map(ticket=>ticket.id),'Support pages have stable timestamp/ID order.');check(html.includes('125 matching requests · Page '+actualPage+' / 5'),'Support totals and clamped page labels match.');
 }
 for(const [page,start,count,actualPage] of [[1,0,30,1],[2,30,30,2],[4,90,15,4],[5,90,15,4],[999999,90,15,4],[-1,0,30,1]]){
  const html=await get('/admin/activity?page='+page);same(pageIds(html,'activity'),sortedAudits.slice(start,start+count).map(event=>event.id),'Audit pages have stable timestamp/ID order.');check(html.includes('105 matching actions · Page '+actualPage+' / 4'),'Audit totals and clamped page labels match.');
 }
 const lastActivity=await get('/admin/activity?page=4');check(lastActivity.includes('private-target-1')&&lastActivity.includes('private-target-0'),'Null/scalar/invalid historical details render safely.');check(!lastActivity.includes('<script>alert("audit")</script>')&&lastActivity.includes('&lt;script&gt;'),'Stored audit labels are escaped.');
 const lastSupport=await get('/admin/support?page=5',SUPPORT);check(!lastSupport.includes('<script>alert("ticket")</script>')&&lastSupport.includes('&lt;script&gt;'),'Support subjects are escaped.');
 check((await get('/admin/support',ADMIN)).includes('Account removed'),'Requests survive a missing member record.');
 console.log('Checking literal/Unicode searches, status combinations and native URLs.');
 const ticketSearches=[['%_',item=>item.id==='private-ticket-002'],['رابطہ',item=>item.id==='private-ticket-000'],['specific message',item=>item.id==='private-ticket-012'],['staff-list-other@',item=>item.email?.includes('staff-list-other@')],['private-ticket-023',item=>item.id==='private-ticket-023'],['playback',item=>item.category==='playback'],["' OR 1=1--",()=>false]];
 for(const [q,predicate] of ticketSearches){
  const matches=sortedTickets.filter(predicate),html=await get('/admin/support?q='+encodeURIComponent(q),SUPPORT);
  same(pageIds(html,'ticket'),matches.slice(0,25).map(ticket=>ticket.id),'Support search returns only literal matching records.');check(html.includes(matches.length+' matching requests'),'Support search counts all matching pages.');
 }
 for(const status of ['open','in_progress','resolved']){
  const matches=sortedTickets.filter(item=>item.status===status&&item.subject.toLowerCase().includes('bulk')),html=await get('/admin/support?status='+status+'&q=bULk&page=2',SUPPORT),page=Math.min(2,Math.max(1,Math.ceil(matches.length/25)));
  same(pageIds(html,'ticket'),matches.slice((page-1)*25,page*25).map(ticket=>ticket.id),'Status and search filters combine on the complete queue.');check(html.includes(matches.length+' matching requests · Page '+page),'Filtered support totals remain complete.');
  check(hrefs(html).some(href=>href.startsWith('/admin/support?q=bULk&status='+status)),'Native page links preserve search and status.');check(html.includes('Clear filters'),'Filtered support has an explicit clear action.');
 }
 const auditSearches=[['%_',item=>item.id==='private-audit-005'],['رابطہ',item=>item.id==='private-audit-004'],['changed-user@',item=>item.id==='private-audit-007'],['private-target-42',item=>item.target_id==='private-target-42'],['MEDIA.UPLOAD',item=>item.action==='media.upload'],['staff-list-admin@',item=>item.actor_email.includes('staff-list-admin@')],["' OR 1=1--",()=>false]];
 for(const [q,predicate] of auditSearches){
  const matches=sortedAudits.filter(predicate),html=await get('/admin/activity?q='+encodeURIComponent(q));
  same(pageIds(html,'activity'),matches.slice(0,30).map(event=>event.id),'Audit search returns only matching actions.');check(html.includes(matches.length+' matching actions'),'Audit search counts every matching page.');
 }
 const auditPage=await get('/admin/activity?q=PRIVATE&page=2');check(hrefs(auditPage).includes('/admin/activity?q=PRIVATE&page=2'),'Refresh retains the current audit search and page.');check(hrefs(auditPage).includes('/admin/activity?q=PRIVATE'),'Previous retains the search and uses the canonical first page.');
 for(const route of ['/admin/activity?q=absent&page=999','/admin/support?q=absent&status=resolved&page=999']){
  const html=await get(route,route.includes('/support')?SUPPORT:OWNER);same(pageIds(html,route.includes('/support')?'ticket':'activity'),[],'No-match searches have no stale rows.');check(html.includes('Page 1 / 1'),'Empty searches clamp to page one.');
 }
 const invalidStatus=await get('/admin/support?status=resolved&status=open&page=Infinity',SUPPORT);same(pageIds(invalidStatus,'ticket'),sortedTickets.slice(0,25).map(item=>item.id),'Repeated status and nonfinite page inputs fall back safely.');
 const invalidQuery=await get('/admin/activity?q=absent&q=PRIVATE&page=2&page=4');same(pageIds(invalidQuery,'activity'),sortedAudits.slice(0,30).map(item=>item.id),'Repeated query/page inputs use a safe first-page fallback.');
 console.log('Checking actual bounded readers, permissions and unchanged records.');
 const readers=await actualReaders();
 for(const page of ['1','2','999999','Infinity']){
  const state=readers.readStaffList({page}),activity=await readers.activityList(state),queue=await readers.supportList(state);
  check(activity.items.length<=30&&queue.items.length<=25,'Actual readers return bounded full records.');same([activity.total,queue.total],[105,125],'Actual readers retain whole-list counts.');
 }
 same(readers.trace.batches,8,'Each read uses one count/page database batch.');check(readers.trace.lengths.every(result=>result.length===2&&result[0]===1&&result[1]<=30),'Count and bounded rows share one transaction snapshot.');
 for(const user of [ADMIN,SUPPORT,EDITOR,VIEWER,OTHER,SUSPENDED]){
  const denied=await request('/admin/activity?q=PRIVATE',user);same(denied.status,404,'Only the Owner can read staff audit history.');check(!denied.text.includes('PRIVATE Event 104'),'Denied audit pages hide private labels.');
 }
 for(const user of [EDITOR,VIEWER,OTHER,SUSPENDED]){
  const denied=await request('/admin/support?q=PRIVATE',user);same(denied.status,404,'Only active support-capable staff can read the inbox.');check(!denied.text.includes('PRIVATE Bulk request 123'),'Denied support pages hide requests.');
 }
 for(const route of ['/admin/activity','/admin/support'])same((await request(route,null)).status,307,'Anonymous staff pages use native sign-in.');
 same(await savedRows(),before,'Search, filters, pagination and denied reads preserve records, replies, audits, catalog, files and viewer settings.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'All fixture references remain valid.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated staff search, page-clamping, stable-order, privacy and record-preservation checks. Browser layout and production load are separate.');
