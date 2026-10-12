// Prevent private operating data and key files entering a source repository.
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const files=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{encoding:'utf8',maxBuffer:4*1024*1024}).split('\0').filter(Boolean);
const failures=[];
for(const file of files){
 if(/(^|\/)\.env(?:\..*)?$/.test(file)&&!file.endsWith('.example')||/\.(?:jks|keystore|p12|pfx|pem|sqlite|sqlite3|db|apk|aab|ipa|exe|zip|bundle)$/.test(file)||/^(database|backups|handover)\//.test(file))failures.push(file+' (private data or artifact path)');
 if(!/\.(?:ts|tsx|mjs|js|json|md|txt|yml|yaml|sh|sql)$/.test(file))continue;
 const data=await readFile(file,'utf8');
 if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:ghp|github_pat|gho|ghu|ghs)_[A-Za-z0-9_]{30,}\b/.test(data))failures.push(file+' (credential material)');
}
if(failures.length)throw new Error('Source publication refused: '+failures.join('; '));
console.log('PASS: source publication guard found no forbidden key/data/artifact paths or recognized GitHub/private-key material. This is a scoped scan, not a universal secret detector.');
