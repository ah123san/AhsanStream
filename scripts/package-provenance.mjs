// Native packages must represent a clean, identifiable source commit.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile, lstat} from 'node:fs/promises';
import path from 'node:path';

const generatedEvidence = new Set(['tsconfig.tsbuildinfo', 'docs/verification/latest-local-checks.json']);
function git(root, ...args) {
    return execFileSync('git', args, {cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
}
export async function packageSource(root) {
    const changed = git(root, 'diff', '--name-only', '-z', 'HEAD').split('\0').filter(Boolean);
    const untracked = git(root, 'ls-files', '-z', '--others', '--exclude-standard').split('\0').filter(Boolean);
    if ([...changed, ...untracked].some(file => !generatedEvidence.has(file)))
        throw new Error('Commit the source changes before producing a native package.');
    const commit = git(root, 'rev-parse', '--verify', 'HEAD').trim();
    const tree = git(root, 'rev-parse', '--verify', 'HEAD^{tree}').trim();
    const files = git(root, 'ls-files', '-z').split('\0').filter(file => file && !generatedEvidence.has(file)).sort();
    const digest = createHash('sha256');
    for (const file of files) {
        const target = path.join(root, file);
        if (!(await lstat(target)).isFile()) throw new Error('Native source must contain regular tracked files.');
        const bytes = await readFile(target);
        digest.update(file + '\0' + bytes.length + '\0'); digest.update(bytes);
    }
    return {commit, tree, sha256: digest.digest('hex'), trackedFileCount: files.length};
}
export async function unchangedPackageSource(root, original) {
    const current = await packageSource(root);
    if (JSON.stringify(current) !== JSON.stringify(original))
        throw new Error('Source changed during packaging. Rebuild the exact unchanged commit.');
    return current;
}
export function packageRun() {
    const id = process.env.GITHUB_RUN_ID, attempt = process.env.GITHUB_RUN_ATTEMPT;
    if (process.env.GITHUB_REPOSITORY !== 'ah123san/AhsanStream' || !/^\d+$/.test(id || '') || !/^\d+$/.test(attempt || '')) return null;
    return {id, attempt: Number(attempt), url: 'https://github.com/ah123san/AhsanStream/actions/runs/' + id};
}
