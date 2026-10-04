// Complete own-account downloads and oversize rejection on disposable local D1.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Account-export verification accepts no target or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'account-export-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','export-viewer@example.test'),OTHER=identity('other','export-other@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-account-export-'));
let runtime,db,checks=0;
const same=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);checks++;};
const check=(value,label)=>{assert.ok(value,label);checks++;};
async function request(route,user=VIEWER,native=false){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const response=await fetch(new URL(route,origin),{headers:{Accept:native?'text/html':'application/json',...(user||{})},redirect:'manual',signal:AbortSignal.timeout(15000)}),text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function state(){
 const tables=['titles','episodes','assets','profiles','settings','library_items','watch_progress','support_tickets','support_messages','audit_events','members'];
 return (await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(item=>item.results);
}
async function seedTicket(id,user=VIEWER,replies=0,message='Private initial request'){
 const time=2000000000;
 await db.prepare('INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(id,user['oai-authenticated-user-id'],'account','Private subject '+id,message,'open',time,time).run();
 for(let start=0;start<replies;start+=100){
  await db.batch(Array.from({length:Math.min(100,replies-start)},(_,offset)=>{const i=start+offset;return db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,?,?)').bind(id+'-message-'+String(i).padStart(5,'0'),id,i%2?OWNER['oai-authenticated-user-id']:user['oai-authenticated-user-id'],message,i%2,time+i);}));
 }
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-account-export'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh export fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin',OWNER)).status,200,'The fixture owner initializes through existing identity.');
 for(const user of [VIEWER,OTHER])same((await request('/profile',user)).status,200,'Fixture viewers initialize through existing identity.');
 await db.batch([db.prepare("INSERT INTO profiles (user_id,display_name,preferences,created_at,updated_at) VALUES (?,?,?,1,1)").bind(VIEWER['oai-authenticated-user-id'],'Private own profile',JSON.stringify({language:'ur-Latn',theme:'light',historyEnabled:false})),db.prepare("INSERT INTO profiles (user_id,display_name,preferences,created_at,updated_at) VALUES (?,?,?,1,1)").bind(OTHER['oai-authenticated-user-id'],'Other secret profile',JSON.stringify({theme:'dark'}))]);
 await db.batch([
  db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(VIEWER['oai-authenticated-user-id'],'missing-own-title',10),
  db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(OTHER['oai-authenticated-user-id'],'private-other-title',20),
  db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(VIEWER['oai-authenticated-user-id'],'draft-own-series','missing-episode',12,52,10),
  db.prepare('INSERT INTO watch_progress (user_id,title_id,episode_id,position,duration,updated_at) VALUES (?,?,?,?,?,?)').bind(OTHER['oai-authenticated-user-id'],'private-other-series','other-episode',40,52,20)
 ]);
 await seedTicket('own-ticket',VIEWER,3,'اردو and <script> private text \n with a newline.');await seedTicket('other-ticket',OTHER,2,'Other secret ticket data');
 const before=await state(),empty=await request('/api/account/export',OWNER);same(empty.status,200,'An empty account downloads normally.');
 const emptyData=empty.json();for(const key of ['savedTitles','watchHistory','supportRequests','supportReplies','paymentRecords'])same(emptyData[key],[],'An empty account has the complete empty '+key+' field.');
 console.log('Checking complete own records, historical/unavailable items and privacy.');
 const own=await request('/api/account/export?user_id='+OTHER['oai-authenticated-user-id']);same(own.status,200,'A normal own-data download succeeds.');
 const data=own.json();same(Object.keys(data).sort(),['exportedAt','profile','savedTitles','watchHistory','supportRequests','supportReplies','paymentRecords'].sort(),'The existing export fields are retained with additive own payment records.');
 same(data.profile.userId,VIEWER['oai-authenticated-user-id'],'Export identity is the trusted signed-in viewer.');same(data.profile.preferences.theme,'light','Saved preferences are retained.');
 same(data.savedTitles,[{title_id:'missing-own-title',created_at:10}],'Saved unavailable titles remain part of the complete export.');
 same(data.watchHistory,[{title_id:'draft-own-series',episode_id:'missing-episode',position:12,duration:52,updated_at:10}],'History is retained even with disabled history and unavailable content.');
 same(data.supportRequests.map(record=>record.id),['own-ticket'],'Only the viewer’s request is included.');
 same(data.supportReplies.length,3,'Every own-ticket reply, including staff responses, is included.');check(data.supportReplies.every(record=>record.ticket_id==='own-ticket'),'Reply scope follows ticket ownership.');
 check(!own.text.includes('Other secret')&&!own.text.includes('private-other')&&!own.text.includes('object_key')&&!own.text.includes('owner_user_id'),'The download contains no other-account or owner/storage records.');
 check(/\bno-store\b/.test(own.headers.get('Cache-Control')||''),'Account downloads cannot be cached.');same(own.headers.get('Content-Disposition'),'attachment; filename="ahsan-stream-account.json"','The download filename remains compatible.');
 same(own.headers.get('X-Content-Type-Options'),'nosniff','The JSON download has nosniff protection.');
 const native=await request('/api/account/export',VIEWER,true);same(native.status,200,'Native browser links still download the same format.');same(native.json().supportReplies,data.supportReplies,'Native download includes the same complete replies.');
 same(await state(),before,'Reading exports preserves all stored records.');
 const trace=[];
 class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const context=vm.createContext({HttpError,TextEncoder,Date,database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const result=await db.batch(statements);trace.push(result.map(item=>item.results.length));return result;}})});
 const source=await readFile(path.join(projectRoot,'lib/server/account-export.ts'),'utf8'),compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
 vm.runInContext(compiled,context);const helper=vm.runInContext('({accountExportRecords,accountExportContent,ACCOUNT_EXPORT_LIMIT,ACCOUNT_EXPORT_ROWS})',context);
 const actual=await helper.accountExportRecords(VIEWER['oai-authenticated-user-id']);same(JSON.parse(JSON.stringify(actual)).supportReplies,data.supportReplies,'The actual server helper reads the same saved records.');
 same(trace.at(-1),[1,1,1,1,3,0],'One transaction reads one budget row and all five complete datasets.');
 console.log('Checking large other accounts do not limit or expose this account.');
 for(let start=0;start<10100;start+=500)await db.batch(Array.from({length:Math.min(500,10100-start)},(_,i)=>db.prepare('INSERT INTO library_items (user_id,title_id,created_at) VALUES (?,?,?)').bind(OTHER['oai-authenticated-user-id'],'other-'+(start+i),start+i+100)));
 const otherLarge=await request('/api/account/export',OTHER);same(otherLarge.status,413,'An account above the row limit is explicitly rejected.');
 const unaffected=await request('/api/account/export');same(unaffected.status,200,'Another account’s size cannot block the viewer’s own export.');same(unaffected.json().supportReplies,data.supportReplies,'The own conversation remains complete.');
 const oversizedBefore=await state();
 await assert.rejects(helper.accountExportRecords(OTHER['oai-authenticated-user-id']),error=>error.status===413);checks++;
 same(trace.at(-1),[1,0,0,0,0,0],'An oversized account returns no private record payloads into Worker memory.');
 same(await state(),oversizedBefore,'Size rejection never removes or truncates stored data.');
 const friendly=await request('/api/account/export',OTHER,true);same(friendly.status,413,'A native too-large download returns a real error status.');
 check(friendly.text.includes('Could not download your data')&&friendly.text.includes('Contact support')&&friendly.text.includes('href="/settings#privacy"'),'Native download errors explain how to get help and return to Settings.');
 check(!friendly.text.includes('Other secret')&&!friendly.text.includes('SELECT '),'Native error output exposes no partial records or database internals.');
 console.log('Checking byte budgets for ordinary full conversations and oversized legacy data.');
 await seedTicket('bulk-own',VIEWER,100,'x'.repeat(2000));const medium=await request('/api/account/export');same(medium.status,200,'An ordinary 100-reply conversation downloads completely.');
 same(medium.json().supportReplies.length,103,'All ordinary and full-thread replies are exported.');
 await seedTicket('oversized-own',VIEWER,600,'x'.repeat(2000));const oversized=await request('/api/account/export');same(oversized.status,413,'The byte budget rejects a too-large account before serialization.');
 const bytesBefore=await state();await assert.rejects(helper.accountExportRecords(VIEWER['oai-authenticated-user-id']),error=>error.status===413);checks++;same(trace.at(-1),[1,0,0,0,0,0],'The byte-budget guard also loads no private record payloads.');same(await state(),bytesBefore,'Byte limits preserve the original data.');
 await assert.rejects(Promise.resolve().then(()=>helper.accountExportContent({value:'x'.repeat(helper.ACCOUNT_EXPORT_LIMIT+1)},{})),error=>error.status===413);checks++;
 const savedState=await state();same((await request('/api/account/export',null)).status,401,'Anonymous exports still require sign-in.');same(await state(),savedState,'Unauthorized exports preserve all data.');
 await db.prepare("UPDATE members SET status='suspended' WHERE user_id=?").bind(OTHER['oai-authenticated-user-id']).run();
 await db.prepare("DELETE FROM library_items WHERE user_id=? AND title_id LIKE 'other-%'").bind(OTHER['oai-authenticated-user-id']).run();
 const suspended=await request('/api/account/export',OTHER);same(suspended.status,200,'Suspended users retain access to their own data export.');same(suspended.json().profile.userId,OTHER['oai-authenticated-user-id'],'A suspended account still exports only its own identity.');
 check(!suspended.text.includes('Private own profile')&&!suspended.text.includes('own-ticket'),'Suspended status does not cross account boundaries.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'No fixture references are orphaned.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated account-export privacy, completeness, bounded-memory, native-error and preservation checks.');
