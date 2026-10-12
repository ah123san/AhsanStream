import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
export async function sourceFingerprint(root=process.cwd()){
 const files=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024}).split('\0').filter(Boolean);
 const hash=createHash('sha256');
 for(const file of files.filter(file=>/^(app|build|components|clients|db|lib|public|scripts|drizzle|\.github)\//.test(file)||file==='.openai/hosting.json'||!file.includes('/')&&!/^(README|PROGRESS|AGENTS)\.md$/.test(file)).sort()){
  const bytes=await readFile(path.join(root,file));hash.update(file+'\0'+bytes.length+'\0');hash.update(bytes);
 }
 return hash.digest('hex');
}
