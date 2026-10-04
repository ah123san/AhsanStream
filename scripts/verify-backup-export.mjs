// Complete/bounded owner exports on fresh local D1; no existing target accepted.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import { randomUUID } from 'node:crypto';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { projectRoot } from './sites-env.mjs';
import { createVerificationRuntime } from './verification-runtime.mjs';
if(process.argv.length!==2)throw new Error('Backup-export verification accepts no URL or existing state.');
for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete process.env[key];
const identity=(id,email)=>({'oai-authenticated-user-id':'backup-export-'+id,'oai-authenticated-user-email':email});
const OWNER=identity('owner','ahsanhameed451@gmail.com'),VIEWER=identity('viewer','backup-viewer@example.test');
const temporary=await mkdtemp(path.join(tmpdir(),'ahsan-stream-backup-export-'));
let runtime,db,checks=0;
const same=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;},check=(a,label)=>{assert.ok(a,label);checks++;};
async function request(route,{user=OWNER,method='GET',data,native=false}={}){
 const origin=new URL(await runtime.ready);assert.equal(origin.hostname,'127.0.0.1');assert.ok(route.startsWith('/')&&!route.startsWith('//'));
 const headers={Accept:native?'text/html':'application/json',...(user||{})};if(method!=='GET')headers.Origin=origin.origin;
 const response=await fetch(new URL(route,origin),{method,headers,body:data?new URLSearchParams(data):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)}),text=(await response.text()).replaceAll('<!-- -->','');
 return {status:response.status,headers:response.headers,text,json:()=>JSON.parse(text)};
}
async function state(){
 const tables=['titles','episodes','assets','settings','members','profiles','library_items','watch_progress','support_tickets','support_messages','audit_events','catalog_backups','catalog_recoveries'];
 return (await db.batch(tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid')))).map(result=>result.results);
}
try{
 runtime=await createVerificationRuntime({persistRoot:path.join(temporary,'v3'),name:'ahsan-stream-backup-export'});db=await runtime.getD1Database('DB');
 check(!(await db.prepare("SELECT name FROM sqlite_master WHERE name='titles'").all()).results.length,'Only fresh fixture storage is initialized.');
 const journal=JSON.parse(await readFile(path.join(projectRoot,'drizzle/meta/_journal.json'),'utf8'));
 for(const entry of journal.entries){const sql=await readFile(path.join(projectRoot,'drizzle',entry.tag+'.sql'),'utf8');await db.batch(sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean).map(sql=>db.prepare(sql)));}
 same((await request('/admin')).status,200,'Owner fixture initializes through existing identity.');same((await request('/profile',{user:VIEWER})).status,200,'Viewer fixture initializes through existing identity.');
 await db.batch([
  db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,upload_id,parts,created_at) VALUES ('ready',?,'ready-object','Ready.mp4','video','video/mp4',52,'ready','SECRET-READY-UPLOAD','SECRET-READY-PARTS',1)").bind(OWNER['oai-authenticated-user-id']),
  db.prepare("INSERT INTO assets (id,owner_id,object_key,name,kind,content_type,size,status,upload_id,parts,created_at) VALUES ('incomplete',?,'incomplete-object','Incomplete.mp4','video','video/mp4',52,'uploading','SECRET-INCOMPLETE-UPLOAD','{}',1)").bind(OWNER['oai-authenticated-user-id']),
  db.prepare("INSERT INTO settings (key,value) VALUES ('show_samples','false')"),
  db.prepare("INSERT INTO settings (key,value) VALUES ('playback_paused','false')"),
  db.prepare('INSERT INTO settings (key,value) VALUES (?,?)').bind('site_notice','اردو <script> and "\n\t\u0000 text'),
  db.prepare('INSERT INTO settings (key,value) VALUES (?,?)').bind('private-setting','Private owner setting'),
  db.prepare('INSERT INTO profiles (user_id,display_name,preferences,created_at,updated_at) VALUES (?,?,?,1,1)').bind(VIEWER['oai-authenticated-user-id'],'Private viewer profile',JSON.stringify({language:'ur-Latn'})),
  db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,video_asset,rights_notes,created_at,updated_at) VALUES ('title','Own movie','movie',2026,'52 sec','Description',?,'English','draft','ready','Private license note',1,1)").bind(JSON.stringify(['Drama'])),
  db.prepare("INSERT INTO catalog_backups (id,owner_id,object_key,filename,status,size,sha256,title_count,episode_count,created_at) VALUES ('ready-copy',?,'copy-object','copy.json','ready',123,'hash',1,0,1)").bind(OWNER['oai-authenticated-user-id']),
  db.prepare("INSERT INTO catalog_backups (id,owner_id,object_key,filename,status,size,sha256,title_count,episode_count,created_at) VALUES ('failed-copy',?,'failed-object','failed.json','failed',0,'',0,0,1)").bind(OWNER['oai-authenticated-user-id'])
 ]);
 const traces=[];
 class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const context=vm.createContext({HttpError,TextEncoder,Date,Number,database:()=>({prepare:sql=>db.prepare(sql),batch:async statements=>{const result=await db.batch(statements);traces.push(result.map(item=>item.results.length));return result;}})});
 const source=await readFile(path.join(projectRoot,'lib/server/backup-export.ts'),'utf8'),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/^import[\s\S]*?;\n/gm,'').replace(/^export\s+/gm,'');
 vm.runInContext(code,context);const helper=vm.runInContext('({exportBackup,columns,BACKUP_EXPORT_LIMIT,BACKUP_EXPORT_ROWS})',context);
 for(const [table,fields] of Object.entries(helper.columns)){
  const expected=(await db.prepare('PRAGMA table_info('+table+')').all()).results.map(record=>record.name).filter(name=>table!=='assets'||!['upload_id','parts'].includes(name)).sort();
  same(fields.split(',').sort(),expected,'Export fields preserve the complete '+table+' schema while excluding upload credentials.');
  check(fields.split(',').length<=32,'JSON value-size checks stay within D1’s documented function-argument limit.');
 }
 console.log('Checking catalog/full format, exact records and excluded credentials.');
 const before=await state(),catalog=await helper.exportBackup(),full=await helper.exportBackup(true);
 same(Object.keys(catalog.payload.tables),['titles','episodes','assets','settings'],'Catalog scope retains its four datasets.');
 same(Object.keys(full.payload.tables).length,14,'Full scope retains the twelve earlier datasets plus billing orders/events.');
 same(catalog.payload.tables.settings.map(row=>row.key).sort(),['playback_paused','show_samples','site_notice'],'Catalog scope exports only its existing public operations settings.');
 check(full.payload.tables.settings.some(row=>row.key==='private-setting'),'Full scope retains private recovery settings.');
 same(full.payload.tables.profiles.length,1,'Full scope includes private account records.');same(full.payload.tables.assets.map(row=>row.id),['ready'],'Incomplete uploads are excluded.');
 same(full.payload.tables.catalog_backups.map(row=>row.id),['ready-copy'],'Only complete saved-copy records are exported.');
 check(!full.content.includes('SECRET-')&&!full.content.includes('upload_id')&&!full.content.includes('"parts"'),'Even full exports exclude multipart credentials.');
 check(!('catalog_recoveries' in full.payload.tables),'Temporary recovery payloads remain excluded.');
 same(new TextDecoder().decode(full.bytes),full.content,'Exported bytes exactly match the compatible JSON content.');
 same(JSON.parse(full.content).tables,JSON.parse(JSON.stringify(full.payload.tables)),'Serialization preserves Unicode, control characters, nulls and numeric values.');
 same(await state(),before,'Direct export helpers are read-only.');
 const response=await request('/api/admin/backup');same(response.status,200,'The actual catalog download remains available.');same(response.json().tables,JSON.parse(JSON.stringify(catalog.payload.tables)),'Actual HTTP download includes the same complete catalog.');
 check(response.headers.get('Content-Disposition')?.startsWith('attachment;'),'The existing attachment download is retained.');check(response.headers.get('Cache-Control')?.includes('no-store'),'Backups remain no-store.');
 const privacyBefore=await state();
 same((await request('/api/admin/backup?scope=full')).status,400,'Full exports still require explicit private-data confirmation.');
 same((await request('/api/admin/backup',{user:VIEWER})).status,403,'Viewer accounts cannot download owner backups.');same((await request('/api/admin/backup',{user:null})).status,401,'Anonymous accounts cannot download owner backups.');
 same(await state(),privacyBefore,'Denied/unconfirmed exports preserve all records and audits.');
 const nativeUnconfirmed=await request('/api/admin/backup?scope=full',{native:true});same(nativeUnconfirmed.status,400,'Native unconfirmed full backups retain the error status.');
 check(nativeUnconfirmed.text.includes('Could not download this backup')&&nativeUnconfirmed.text.includes('href="/admin"'),'Native download errors explain the problem and offer a working return link.');
 console.log('Checking conservative byte budgets and stored-copy preflight.');
 const notice=('"\\\n\t\u0000اردو').repeat(500);
 await db.prepare("UPDATE settings SET value=? WHERE key='site_notice'").bind(notice).run();
 const unicode=await helper.exportBackup();same(unicode.payload.tables.settings.find(row=>row.key==='site_notice').value,notice,'Escaping-sensitive records remain complete.');
 check(unicode.bytes.length<=helper.BACKUP_EXPORT_LIMIT,'Admitted Unicode content remains inside the real byte limit.');
 await assert.rejects(helper.exportBackup(false,8192),error=>error.status===413);checks++;
 same(traces.at(-1),[4,0,0,0,0],'A too-small byte budget returns metadata and no record payloads.');
 const longDescription='Owned description '.repeat(150);
 for(let start=0;start<2500;start+=100)await db.batch(Array.from({length:Math.min(100,2500-start)},(_,i)=>db.prepare("INSERT INTO titles (id,title,type,year,duration,description,genres,language,status,created_at,updated_at) VALUES (?,?,'movie',2026,'52 sec',?,?,'English','draft',1,1)").bind('large-title-'+(start+i),'Owned title '+(start+i),longDescription,JSON.stringify(['Drama']))));
 const storedBefore=await state();
 await assert.rejects(helper.exportBackup(false,5*1024*1024),error=>error.status===413);checks++;same(traces.at(-1),[4,0,0,0,0],'Oversized stored copies do not load the catalog record payloads.');
 const save=await request('/api/admin/backups',{method:'POST',data:{action:'create',request_id:randomUUID()}});same(save.status,413,'The stored-copy route applies its 5 MiB budget before reserving a slot.');
 same(await state(),storedBefore,'Stored-copy rejection reserves no slot, writes no audit and preserves catalog data.');
 const manual=await helper.exportBackup();same(manual.payload.tables.titles.length,2501,'A larger catalog still has a complete ordinary download below its 25 MiB budget.');
 await db.prepare("DELETE FROM titles WHERE id LIKE 'large-title-%'").run();
 console.log('Checking full-backup byte rejection with individually bounded support records.');
 const message='x'.repeat(2000);
 for(let start=0;start<8000;start+=500)await db.batch(Array.from({length:Math.min(500,8000-start)},(_,i)=>db.prepare("INSERT INTO support_tickets (id,user_id,category,subject,message,status,created_at,updated_at) VALUES (?,?,'account','Stored request',?,'open',1,1)").bind('byte-ticket-'+(start+i),VIEWER['oai-authenticated-user-id'],message)));
 for(let start=0;start<5000;start+=500)await db.batch(Array.from({length:Math.min(500,5000-start)},(_,i)=>{const n=start+i;return db.prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,0,1)').bind('byte-reply-'+n,'byte-ticket-'+Math.floor(n/100),VIEWER['oai-authenticated-user-id'],message);}));
 const summary=()=>db.prepare('SELECT (SELECT COUNT(*) FROM support_tickets) AS tickets,(SELECT COUNT(*) FROM support_messages) AS replies,(SELECT SUM(length(message)) FROM support_tickets) AS ticket_chars,(SELECT SUM(length(message)) FROM support_messages) AS reply_chars,(SELECT COUNT(*) FROM audit_events) AS audits').first();
 const byteBefore=await summary();await assert.rejects(helper.exportBackup(true),error=>error.status===413);checks++;
 same(traces.at(-1),[14,...Array(14).fill(0)],'A full byte-budget rejection loads no record payloads from any dataset.');
 same((await request('/api/admin/backup?scope=full&confirm=yes')).status,413,'The actual endpoint rejects a full byte budget without exhausting the record transport.');
 same(await summary(),byteBefore,'Large full-export rejection preserves every support record and creates no success audit.');
 const nativeLarge=await request('/api/admin/backup?scope=full&confirm=yes',{native:true});same(nativeLarge.status,413,'Native large-backup errors retain the real status.');
 check(nativeLarge.text.includes('provider-level database backup')&&!nativeLarge.text.includes('Stored request'),'Native large-backup guidance exposes no partial private record data.');
 await db.prepare("DELETE FROM support_tickets WHERE id LIKE 'byte-ticket-%'").run();
 console.log('Checking row-limit rejection before any record payloads are returned.');
 for(let start=0;start<10001;start+=500)await db.batch(Array.from({length:Math.min(500,10001-start)},(_,i)=>db.prepare('INSERT INTO settings (key,value) VALUES (?,?)').bind('large-private-'+(start+i),'Private setting '+(start+i))));
 const rowBefore=await state();await assert.rejects(helper.exportBackup(true),error=>error.status===413);checks++;
 same(traces.at(-1),[14,...Array(14).fill(0)],'An oversized full dataset returns bounded size metadata and no records from any table.');
 same((await request('/api/admin/backup?scope=full&confirm=yes')).status,413,'The actual full-download endpoint rejects oversized datasets.');
 same(await state(),rowBefore,'Oversized full exports never truncate records or create a success audit.');
 const small=await helper.exportBackup();same(small.payload.tables.settings.length,3,'Large private-only settings do not block catalog scope.');
 check(!(await db.prepare('PRAGMA foreign_key_check').all()).results.length,'Fixture references remain intact.');
}finally{try{if(runtime)await runtime.dispose();}finally{await rm(temporary,{recursive:true,force:true});}}
console.log('PASS: '+checks+' isolated complete-backup, schema, privacy, byte/row preflight and preservation checks.');
