import {readFile, readdir, lstat, open} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';

export async function sha256(file) {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    return hash.digest('hex');
}
export function asarReader(archive) {
    if (archive.length < 16 || archive.readUInt32LE(0) !== 4) throw new Error('Invalid ASAR header.');
    const size = archive.readUInt32LE(4), length = archive.readUInt32LE(12), offset = 8 + size;
    if (length < 2 || length > 16 * 1024 * 1024 || length + 16 > offset || offset > archive.length)
        throw new Error('Invalid ASAR header bounds.');
    const header = JSON.parse(archive.subarray(16, 16 + length).toString('utf8'));
    return function read(file) {
        if (!file || file.includes('\\') || file.startsWith('/') || file.split('/').some(part => !part || part === '.' || part === '..'))
            throw new Error('Unsafe ASAR file path.');
        let node = header;
        for (const part of file.split('/')) node = node?.files?.[part];
        if (!node || node.unpacked || node.link || typeof node.offset !== 'string' || !/^\d+$/.test(node.offset) || !Number.isSafeInteger(node.size) || node.size < 0)
            throw new Error('Missing or unsupported embedded file: ' + file);
        const start = offset + Number(node.offset), end = start + node.size;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < offset || end > archive.length)
            throw new Error('Invalid embedded file bounds.');
        return archive.subarray(start, end);
    };
}
export function peIdentity(bytes) {
    if (bytes.length < 64 || bytes.subarray(0, 2).toString() !== 'MZ') throw new Error('Invalid Windows executable.');
    const offset = bytes.readUInt32LE(0x3c);
    if (offset + 24 > bytes.length || bytes.subarray(offset, offset + 4).toString() !== 'PE\0\0') throw new Error('Invalid PE header.');
    const machine = bytes.readUInt16LE(offset + 4), optionalSize = bytes.readUInt16LE(offset + 20), magic = bytes.readUInt16LE(offset + 24);
    if (![0x10b, 0x20b].includes(magic) || offset + 24 + optionalSize > bytes.length) throw new Error('Unsupported PE optional header.');
    const directory = offset + 24 + (magic === 0x20b ? 112 : 96);
    if (directory + 40 > offset + 24 + optionalSize) throw new Error('Incomplete PE certificate directory.');
    return {machine, certificateOffset: bytes.readUInt32LE(directory + 32), certificateBytes: bytes.readUInt32LE(directory + 36)};
}
export async function filePeIdentity(file) {
    const handle = await open(file, 'r');
    try {
        const prefix = Buffer.alloc(64);
        if ((await handle.read(prefix, 0, 64, 0)).bytesRead !== 64) throw new Error('Truncated Windows executable.');
        const offset = prefix.readUInt32LE(0x3c);
        if (offset > 1024 * 1024) throw new Error('Unsupported PE header offset.');
        const bytes = Buffer.alloc(offset + 4096);
        const result = await handle.read(bytes, 0, bytes.length, 0);
        return peIdentity(bytes.subarray(0, result.bytesRead));
    } finally { await handle.close(); }
}
export async function regularFiles(root, prefix = '') {
    const result = [];
    for (const entry of await readdir(path.join(root, prefix), {withFileTypes: true})) {
        const file = prefix ? prefix + '/' + entry.name : entry.name;
        if (entry.isDirectory()) result.push(...await regularFiles(root, file));
        else if (entry.isFile()) result.push(file);
        else throw new Error('Linked package files are not accepted.');
    }
    return result.sort();
}
export function embeddedIdentity(actual, expected) {
    for (const field of ['name', 'version', 'main']) if (actual[field] !== expected[field])
        throw new Error('Embedded package identity mismatch: ' + field);
}
export async function inspectEmbeddedBuild(asar, buildDirectory, expectedPackage) {
    if (!(await lstat(asar)).isFile()) throw new Error('ASAR must be a regular file.');
    const read = asarReader(await readFile(asar));
    embeddedIdentity(JSON.parse(read('package.json').toString('utf8')), expectedPackage);
    const files = await regularFiles(buildDirectory);
    if (!files.includes('main.cjs') || !files.includes('preload.cjs') || !files.includes('renderer/index.html'))
        throw new Error('Incomplete compiled Windows client.');
    const evidence = [];
    for (const file of files) {
        const actual = read('build/' + file), expected = await readFile(path.join(buildDirectory, file));
        if (!actual.equals(expected)) throw new Error('Portable contains different compiled code: ' + file);
        evidence.push({path: 'build/' + file, bytes: actual.length, sha256: createHash('sha256').update(actual).digest('hex')});
    }
    return evidence;
}
