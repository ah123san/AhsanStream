// Long support history on fresh disposable local D1/R2; no live target accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Support-thread verification accepts no target or state path.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'thread-fixture-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','thread-viewer@example.test'),OTHER=identity('other','thread-other@example.test'),SUPPORT=identity('support','thread-support@example.test'),EDITOR=identity('editor','thread-editor@example.test'),SUSPENDED=identity('suspended','thread-suspended@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-threads-'));
let runtime,db,checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,{user=VIEWER,method='GET',data,native=false}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};if(method!=='GET'){headers.Origin=origin.origin;headers['Content-Type']='application/x-www-form-urlencoded';}
 const response=await fetch(new URL(route,origin),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 return {status:response.status,headers:response.headers,text:(await response.text()).replaceAll('<!-- -->','')};
}
async function get(route,user=VIEWER){const result=await request(route,{user});same(result.status,200,route);return result.text;}
async function post(route,data,{status=200,...options}={}){const result=await request(route,{method:'POST',data,...options});same(result.status,status,route);return result;}
const replyIds=html=>[...html.matchAll(/data-reply-id="([^"]+)"/g)].map(match=>match[1]);
const hrefs=html=>[...html.matchAll(/href="([^"]+)"/g)].map(match=>match[1].replaceAll('&amp;','&'));
async function state(){const result=await db.batch([db.prepare('SELECT * FROM support_tickets ORDER BY id'),db.prepare('SELECT * FROM support_messages ORDER BY id'),db.prepare('SELECT * FROM audit_events ORDER BY id')]);return result.map(item=>item.results);}
const fixed=Math.floor(Date.now()/1000)-100;
async function ticket(id,user,count){
 await db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(id,user['oai-authenticated-user-id'],'account','PRIVATE request '+id,'Original private request '+id,'resolved',fixed,fixed).run();
 if(count)await db.batch(Array.from({length:count},(_,i)=>db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,?,?)').bind(id+'-reply-'+String(i).padStart(3,'0'),id,i%2?SUPPORT['oai-authenticated-user-id']:user['oai-authenticated-user-id'],i===0?'<script>alert("reply")</script>':'PRIVATE reply '+i,i%2,fixed)));
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-thread-fixture'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 await get('/admin',OWNER);for(const user of [VIEWER,OTHER,SUPPORT,EDITOR,SUSPENDED])await get('/profile',user);
 await db.batch([db.prepare("UPDATE members SET role='support' WHERE user_id=?").bind(SUPPORT['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='editor' WHERE user_id=?").bind(EDITOR['oai-authenticated-user-id']),db.prepare("UPDATE members SET role='support',status='suspended' WHERE user_id=?").bind(SUSPENDED['oai-authenticated-user-id'])]);
 await ticket('private-thread',VIEWER,73);await ticket('other-thread',OTHER,2);await ticket('empty-thread',VIEWER,0);await ticket('full-thread',VIEWER,100);await ticket('tie-thread',VIEWER,0);
 await db.batch(['z-last-id','a-first-id'].map((id,index)=>db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,?,?)').bind(id,'tie-thread',VIEWER['oai-authenticated-user-id'],'Same-time insertion '+index,0,fixed)));
 const before=await state(),all=(await db.prepare('SELECT id FROM support_messages WHERE ticket_id=? ORDER BY created_at,id').bind('private-thread').all()).results.map(item=>item.id);
 console.log('Checking latest-first opening and complete chronological reply pages.');
 same(replyIds(await get('/support/tie-thread')),['z-last-id','a-first-id'],'Same-time replies retain send/insertion order independently of random IDs.');
 for(const [query,start,count,page] of [['',50,23,3],['?reply_page=1',0,25,1],['?reply_page=2',25,25,2],['?reply_page=3',50,23,3],['?reply_page=99999',50,23,3],['?reply_page=Infinity',50,23,3],['?reply_page=-1',50,23,3],['?reply_page=1&reply_page=2',50,23,3]]){
  for(const staff of [false,true]){
   const base=(staff?'/admin/support/':'/support/')+'private-thread',html=await get(base+query,staff?SUPPORT:VIEWER);
   same(replyIds(html),all.slice(start,start+count),'Only the selected chronological reply window renders.');check(html.includes('73 replies · Page '+page+' / 3'),'Reply counts and clamped page labels are complete.');check(html.includes('Original private request private-thread'),'The initial viewer request remains visible on every page.');
   check(!html.includes('PRIVATE request other-thread'),'Another conversation is never included.');
  }
 }
 const old=await get('/support/private-thread?reply_page=1');check(!old.includes('<script>alert("reply")</script>')&&old.includes('&lt;script&gt;'),'Stored reply text is escaped.');check(hrefs(old).includes('/support/private-thread?reply_page=2')&&hrefs(old).includes('/support/private-thread'),'Older pages offer newer and direct latest navigation.');
 const latest=await get('/admin/support/private-thread',OWNER);check(hrefs(latest).includes('/admin/support/private-thread?reply_page=2'),'Latest staff page links back to older replies.');
 for(const staff of [false,true]){const html=await get((staff?'/admin/support/':'/support/')+'empty-thread?reply_page=999',staff?SUPPORT:VIEWER);same(replyIds(html),[],'An empty conversation has no false reply rows.');check(html.includes('0 replies · Page 1 / 1'),'Empty reply windows stay on page one.');}
 same(await state(),before,'Reading all history pages preserves requests, replies and audits.');
 console.log('Checking owner/member privacy and existing reply/status behavior.');
 for(const user of [OTHER,OWNER,SUPPORT]){const denied=await request('/support/private-thread?reply_page=1',{user});same(denied.status,404,'Viewer conversations require the actual ticket owner.');check(!denied.text.includes('PRIVATE reply 1'),'Denied viewer pages reveal no replies.');}
 for(const user of [VIEWER,EDITOR,SUSPENDED]){const denied=await request('/admin/support/private-thread?reply_page=1',{user});same(denied.status,404,'Staff conversation pages require active support permission.');check(!denied.text.includes('Original private request'),'Denied staff pages reveal no ticket body.');}
 for(const base of ['/support/','/admin/support/'])same((await request(base+'private-thread',{user:null})).status,307,'Anonymous conversation pages use native sign-in.');
 const viewerReply=await post('/api/support',{action:'reply',ticket_id:'private-thread',message:'New viewer reply after browsing old history.'});
 check(JSON.parse(viewerReply.text).redirect==='/support/private-thread?notice=sent','Viewer reply redirects to the default latest window.');
 same((await db.prepare('SELECT status FROM support_tickets WHERE id=?').bind('private-thread').first()).status,'open','Existing resolved-request reopening remains.');
 const staffReply=await post('/api/admin/support',{ticket_id:'private-thread',status:'in_progress',message:'New staff reply to the viewer.'},{user:SUPPORT,native:true,status:303});
 same(staffReply.headers.get('Location'),'/admin/support/private-thread?notice=saved','Native staff reply opens the latest window.');
 check((await get('/support/private-thread')).includes('New staff reply to the viewer.'),'The latest viewer window includes the new staff response.');
 await post('/api/support',{action:'reply',ticket_id:'private-thread',message:'Reply crossing the next page boundary.'});
 const moved=await get('/support/private-thread');same(replyIds(moved).length,1,'A new fourth page reads only its new reply.');check(moved.includes('76 replies · Page 4 / 4')&&moved.includes('Reply crossing the next page boundary.'),'New replies remain visible after a page boundary.');
 check((await get('/support/private-thread?reply_page=1')).includes('PRIVATE reply 1'),'Earlier replies remain reachable after new messages.');
 await post('/api/account/preferences',{section:'display',language:'ur-Latn',theme:'dark',textSize:'standard',contrast:'standard',cardSize:'comfortable'});
 const ur=await get('/support/private-thread?reply_page=1');check(ur.includes('Naye jawab')&&ur.includes('Sab se naye jawab')&&ur.includes('76 jawab'),'Viewer reply navigation follows Roman Urdu preferences.');
 const beforeFull=await state();await post('/api/support',{action:'reply',ticket_id:'full-thread',message:'Must still respect the existing limit.'},{status:429});await post('/api/admin/support',{ticket_id:'full-thread',status:'open',message:'Must still respect the existing limit.'},{user:SUPPORT,status:429});same(await state(),beforeFull,'The existing 100-reply limit rejects without record/audit changes.');
 console.log('Checking actual reader bounds and complete saved history.');
 const trace=[],context=vm.createContext({database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const result=await db.batch(statements);trace.push(result.map(item=>item.results.length));return result;}})});
 const source=await readFile(path.join(projectRoot,'lib/server/support-thread.ts'),'utf8'),compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
 vm.runInContext(compiled,context);const reader=vm.runInContext('supportReplies',context);
 for(const page of [0,1,2,3,4,10000]){const result=await reader('private-thread',page);check(result.messages.length<=25,'The actual reader returns at most 25 reply payloads.');same(result.total,76,'The actual reader counts the entire conversation.');}
 check(trace.every(item=>item.length===2&&item[0]===1&&item[1]<=25),'Each actual read batches one count and one bounded page.');
 const saved=(await db.prepare('SELECT * FROM support_messages WHERE ticket_id=? ORDER BY created_at,id').bind('private-thread').all()).results;
 same(saved.slice(0,73),before[1].filter(item=>item.ticket_id==='private-thread'),'Original reply records remain unchanged.');
 same((await db.prepare('SELECT * FROM support_messages WHERE ticket_id=? ORDER BY id').bind('other-thread').all()).results,before[1].filter(item=>item.ticket_id==='other-thread'),'Another viewer’s conversation is preserved.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'No fixture references are orphaned.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated support-history paging, new-reply, localization, privacy and preservation checks. Browser rendering and production load remain separate.');
