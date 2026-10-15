// Executes provenance and binary-reader failures; no OS/device acceptance claim.
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, mkdir, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {packageSource, unchangedPackageSource} from './package-provenance.mjs';
import {asarReader, peIdentity, embeddedIdentity, inspectEmbeddedBuild} from '../clients/desktop/scripts/windows-artifact.mjs';
const temporary = await mkdtemp(path.join(os.tmpdir(), 'ahsan-package-')); let checks = 0;
const equal = (a, b) => { assert.deepEqual(a, b); checks++; };
const throws = fn => { assert.throws(fn); checks++; };
const rejects = async fn => { await assert.rejects(fn); checks++; };
function asar(files) {
    const header = {files: {}}, chunks = []; let offset = 0;
    for (const [file, value] of Object.entries(files)) {
        const data = Buffer.from(value); let dir = header; const parts = file.split('/');
        for (const part of parts.slice(0, -1)) dir = dir.files[part] ||= {files: {}};
        dir.files[parts.at(-1)] = {size: data.length, offset: String(offset)}; chunks.push(data); offset += data.length;
    }
    const json = Buffer.from(JSON.stringify(header)), prefix = Buffer.alloc(16);
    prefix.writeUInt32LE(4, 0); prefix.writeUInt32LE(json.length + 8, 4); prefix.writeUInt32LE(json.length, 12);
    return Buffer.concat([prefix, json, ...chunks]);
}
try {
    const git = (...args) => execFileSync('git', args, {cwd: temporary, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8'}).trim();
    git('init', '--initial-branch=main'); git('config', 'user.name', 'Package fixture'); git('config', 'user.email', 'fixture@example.test');
    await writeFile(path.join(temporary, 'code.txt'), 'original\n');
    await writeFile(path.join(temporary, 'tsconfig.tsbuildinfo'), 'generated one');
    git('add', '.'); git('commit', '-m', 'Fixture baseline');
    const baseline = await packageSource(temporary);
    equal(baseline.commit, git('rev-parse', 'HEAD')); equal(baseline.tree, git('rev-parse', 'HEAD^{tree}'));
    equal(baseline.sha256.length, 64); equal(baseline.trackedFileCount, 1);
    equal(await unchangedPackageSource(temporary, baseline), baseline);
    await writeFile(path.join(temporary, 'tsconfig.tsbuildinfo'), 'generated two');
    equal(await packageSource(temporary), baseline);
    await writeFile(path.join(temporary, 'code.txt'), 'different'); await rejects(() => packageSource(temporary));
    await writeFile(path.join(temporary, 'code.txt'), 'original\n');
    await writeFile(path.join(temporary, 'uncommitted.txt'), 'hidden change'); await rejects(() => packageSource(temporary));
    await rm(path.join(temporary, 'uncommitted.txt')); git('commit', '--allow-empty', '-m', 'Different source identity');
    await rejects(() => unchangedPackageSource(temporary, baseline));
    const expected = {name: 'ahsan-stream-desktop', version: '1.48.2', main: 'build/main.cjs'};
    const files = {'package.json': JSON.stringify(expected), 'build/main.cjs': 'main', 'build/preload.cjs': 'preload', 'build/renderer/index.html': '<html></html>'};
    const archive = asar(files), read = asarReader(archive);
    equal(read('build/main.cjs').toString(), 'main');
    for (const file of ['../secret', '/package.json', 'build\\main.cjs', 'build//main.cjs', 'build/./main.cjs', 'absent']) throws(() => read(file));
    throws(() => asarReader(Buffer.alloc(8))); throws(() => asarReader(Buffer.alloc(16)));
    const oversized = Buffer.from(archive); oversized.writeUInt32LE(0xffffffff, 4); throws(() => asarReader(oversized));
    const linked = asar({'build/main.cjs': 'main'}), header = JSON.parse(linked.subarray(16, 16 + linked.readUInt32LE(12)));
    header.files.build.files['main.cjs'].link = 'secret';
    const linkJson = Buffer.from(JSON.stringify(header)), linkPrefix = Buffer.alloc(16); linkPrefix.writeUInt32LE(4, 0); linkPrefix.writeUInt32LE(linkJson.length + 8, 4); linkPrefix.writeUInt32LE(linkJson.length, 12);
    throws(() => asarReader(Buffer.concat([linkPrefix, linkJson, Buffer.from('main')]))('build/main.cjs'));
    for (const field of ['name', 'version', 'main']) throws(() => embeddedIdentity({...expected, [field]: 'wrong'}, expected));
    const asarPath = path.join(temporary, 'application.asar'), build = path.join(temporary, 'build');
    await mkdir(path.join(build, 'renderer'), {recursive: true}); await writeFile(asarPath, archive);
    for (const [file, bytes] of Object.entries(files).filter(([file]) => file.startsWith('build/'))) await writeFile(path.join(temporary, file), bytes);
    const inspected = await inspectEmbeddedBuild(asarPath, build, expected); equal(inspected.length, 3);
    await writeFile(path.join(build, 'preload.cjs'), 'altered preload'); await rejects(() => inspectEmbeddedBuild(asarPath, build, expected));
    await rejects(() => inspectEmbeddedBuild(asarPath, build, {...expected, version: '1.48.1'}));
    const pe = Buffer.alloc(512); pe.write('MZ'); pe.writeUInt32LE(64, 0x3c); pe.write('PE\0\0', 64); pe.writeUInt16LE(0x8664, 68); pe.writeUInt16LE(240, 84); pe.writeUInt16LE(0x20b, 88);
    equal(peIdentity(pe), {machine: 0x8664, certificateOffset: 0, certificateBytes: 0});
    pe.writeUInt32LE(900, 232); pe.writeUInt32LE(200, 236); equal(peIdentity(pe).certificateBytes, 200);
    for (const invalid of [Buffer.alloc(0), Buffer.alloc(64), pe.subarray(0, 128)]) throws(() => peIdentity(invalid));
    pe.writeUInt16LE(0xffff, 88); throws(() => peIdentity(pe));
    console.log('PASS: ' + checks + ' native package provenance and embedded-binary assertions.');
} finally { await rm(temporary, {recursive: true, force: true}); }
