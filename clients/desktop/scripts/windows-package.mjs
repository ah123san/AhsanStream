// Builds an unsigned internal portable; Owner/device acceptance is separate.
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {readFile, writeFile, mkdir, rename, stat, rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkVersions} from '../../../scripts/versioning.mjs';
import {packageSource, unchangedPackageSource, packageRun} from '../../../scripts/package-provenance.mjs';
import {sha256, regularFiles, inspectEmbeddedBuild, filePeIdentity} from './windows-artifact.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), repository = path.resolve(root, '../..');
const require = createRequire(path.join(root, 'package.json')), output = path.join(root, 'dist/package');
const reportPath = path.join(output, 'windows-package-report.json');
const report = {format: 'ahsan-stream-windows-package', status: 'running', startedAt: new Date().toISOString(), steps: [], artifact: null,
    deviceTests: 'not performed', nativeIngress: 'closed on current restricted Site; live app acceptance pending', workflow: packageRun()};
await mkdir(output, {recursive: true});
async function save() { await writeFile(reportPath + '.tmp', JSON.stringify(report, null, 2) + '\n'); await rename(reportPath + '.tmp', reportPath); }
await save();
async function step(name, fn) {
    const start = Date.now();
    try { const result = await fn(); report.steps.push({name, status: 'passed', durationMs: Date.now() - start}); await save(); return result; }
    catch (error) { report.steps.push({name, status: 'failed', durationMs: Date.now() - start}); await save(); throw error; }
}
function run(command, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {cwd: root, env: {...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false'}, stdio: 'inherit'});
        child.on('error', () => reject(new Error('Required Windows build tool unavailable.')));
        child.on('exit', code => code === 0 ? resolve() : reject(new Error('Windows build step failed with exit ' + code + '.')));
    });
}
function binary(pkg, name) {
    const file = require.resolve(pkg + '/package.json'), configuration = require(file);
    const entry = typeof configuration.bin === 'string' ? configuration.bin : configuration.bin?.[name];
    if (!entry) throw new Error('Missing declared build-tool entry point.');
    return path.resolve(path.dirname(file), entry);
}
try {
    if (process.platform !== 'win32') throw new Error('Run the verified Windows packaging flow on Windows.');
    const release = await step('Source and platform versions', () => checkVersions(repository)); report.semanticVersion = release.version;
    const source = await step('Clean source provenance', () => packageSource(repository)); report.source = source;
    await step('TypeScript', () => run(process.execPath, [binary('typescript', 'tsc'), '--noEmit']));
    await step('Renderer production build', () => run(process.execPath, [binary('vite', 'vite'), 'build']));
    await step('Main and preload build', () => run(process.execPath, [path.join(root, 'scripts/build-main.mjs')]));
    await step('Windows portable compilation', () => run(process.execPath, [binary('electron-builder', 'electron-builder'), '--win', 'portable', '--x64', '--config.compression=store']));
    const file = 'Ahsan-Stream-' + release.version + '-x64-portable.exe', executable = path.join(output, file);
    const inspect = path.join(root, 'dist/inspect');
    await step('Independent portable extraction', async () => {
        await rm(inspect, {recursive: true, force: true});
        await run('7z', ['x', executable, '-o' + path.join(inspect, 'outer'), '-y']);
        const candidates = (await regularFiles(path.join(inspect, 'outer'))).filter(file => path.basename(file) === 'app-64.7z');
        if (candidates.length !== 1) throw new Error('Expected one extracted x64 portable payload.');
        await run('7z', ['x', path.join(inspect, 'outer', candidates[0]), '-o' + path.join(inspect, 'inner'), '-y']);
    });
    const embedded = await step('Embedded identity and every compiled file', async () => {
        const candidates = (await regularFiles(path.join(inspect, 'inner'))).filter(file => path.basename(file) === 'app.asar');
        if (candidates.length !== 1) throw new Error('Expected one independently extracted ASAR.');
        const asar = path.join(inspect, 'inner', candidates[0]);
        if (await sha256(asar) !== await sha256(path.join(output, 'win-unpacked/resources/app.asar')))
            throw new Error('Portable ASAR differs from the compiled unpacked application.');
        return inspectEmbeddedBuild(asar, path.join(root, 'build'), JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')));
    });
    const identity = await step('Native executable architecture and signing boundary', async () => {
        const wrapper = await filePeIdentity(executable), native = await filePeIdentity(path.join(output, 'win-unpacked/Ahsan Stream.exe'));
        if (native.machine !== 0x8664 || wrapper.certificateOffset || wrapper.certificateBytes)
            throw new Error('Unexpected Windows architecture or unsigned-preview signature state.');
        return {payloadArchitecture: 'x64', wrapperMachine: wrapper.machine, unsigned: true};
    });
    await step('Unchanged source after packaging', () => unchangedPackageSource(repository, source));
    report.configuredBuildVersion = release.version + '.' + release.platforms.windows.buildNumber;
    report.embeddedFileCount = embedded.length; report.embeddedFiles = embedded; report.portableEmbeddedAsarMatches = true;
    report.artifact = {file, bytes: (await stat(executable)).size, sha256: await sha256(executable), ...identity};
    report.status = 'passed'; report.completedAt = new Date().toISOString(); await save();
    await writeFile(path.join(output, 'SHA256SUMS.txt'), report.artifact.sha256 + '  ' + file + '\n' + await sha256(reportPath) + '  ' + path.basename(reportPath) + '\n');
    console.log('Verified ' + file + '; actual device/account acceptance remains pending.');
} catch (error) {
    report.status = 'failed'; report.completedAt = new Date().toISOString(); report.error = error.message;
    await save(); console.error(error.message); process.exitCode = 1;
}
