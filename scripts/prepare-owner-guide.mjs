// Export the exact served handbook from one source; no runtime/user records.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';
if(process.argv.length!==2)throw new Error('Guide preparation accepts no account, target or runtime configuration.');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),modules=new Map();
async function compile(file){return ts.transpileModule(await readFile(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;}
const plan={exports:{}};vm.runInNewContext(await compile('lib/release-plan.ts'),{module:plan,exports:plan.exports});modules.set('./release-plan',plan.exports);
const guide={exports:{}};vm.runInNewContext(await compile('lib/owner-guide.ts'),{module:guide,exports:guide.exports,require:name=>{if(!modules.has(name))throw new Error('Unexpected guide source dependency.');return modules.get(name);}});
const content=guide.exports.ownerGuideMarkdown(),destination=path.join(root,'docs/OWNER-GUIDE.md');
await mkdir(path.dirname(destination),{recursive:true});
let previous;try{previous=await readFile(destination,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
if(previous!==content)await writeFile(destination,content);
console.log('Prepared matching Owner guide: '+guide.exports.ownerGuideSections.length+' topics; '+Buffer.byteLength(content)+' bytes. No user data.');
