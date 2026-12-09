import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, lstatSync, mkdtempSync, readFileSync,
  readdirSync, renameSync, rmSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function readManifest(path) {
  const entries = new Map();
  for (const line of readFileSync(path, 'utf8').trimEnd().split(/\r?\n/)) {
    const match = line.match(/^([a-f0-9]{64}) [ *](?:\.\/)?(.+)$/);
    if (!match) throw new Error('INVALID_SHA256SUMS_ENTRY');
    const [, hash, name] = match;
    if (/[\\\u0000-\u001f\u007f]/.test(name) ||
        name.split('/').some(part => ['', '.', '..', '.git'].includes(part))) {
      throw new Error('INVALID_APPROVED_PATH: ' + name);
    }
    if (entries.has(name)) throw new Error('DUPLICATE_APPROVED_PATH: ' + name);
    entries.set(name, hash);
  }
  return entries;
}

export function verifyFiles(manifest, root) {
  const expected = readManifest(manifest);
  const count = expected.size;
  if (!lstatSync(root).isDirectory()) throw new Error('INVALID_PAYLOAD_ROOT');

  function visit(relative = '') {
    for (const name of readdirSync(join(root, relative))) {
      const path = relative ? relative + '/' + name : name;
      const file = join(root, path);
      const stat = lstatSync(file);
      if (stat.isDirectory()) {
        visit(path);
        continue;
      }
      if (!stat.isFile()) throw new Error('NON_REGULAR_FILE: ' + path);
      if (!expected.has(path)) throw new Error('UNAPPROVED_FILE: ' + path);
      const actual = createHash('sha256').update(readFileSync(file)).digest('hex');
      if (actual !== expected.get(path)) throw new Error('HASH_MISMATCH: ' + path);
      expected.delete(path);
    }
  }

  visit();
  if (expected.size) throw new Error('MISSING_APPROVED_FILE: ' + expected.keys().next().value);
  return count;
}

export function restoreFiles(manifest, original, destination) {
  const target = resolve(destination);
  if (existsSync(target)) throw new Error('RESTORE_DESTINATION_EXISTS');
  const count = verifyFiles(manifest, original);
  const temporary = mkdtempSync(join(dirname(target), '.hpa-rollback-'));
  try {
    const staged = join(temporary, 'site');
    cpSync(original, staged, { recursive: true, errorOnExist: true, force: false });
    verifyFiles(manifest, staged);
    renameSync(staged, target);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
  return count;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [manifest, root, destination, ...extra] = process.argv.slice(2);
  try {
    if (!manifest || !root || extra.length) {
      throw new Error('Usage: verify-files.mjs SHA256SUMS payload-dir [fresh-rollback-dir]');
    }
    const count = destination ? restoreFiles(manifest, root, destination) : verifyFiles(manifest, root);
    console.log(`${count} approved files verified${destination ? ' and staged for rollback' : ''}.`);
  } catch (error) {
    console.error('FILE_MANIFEST_BLOCKED: ' + (error.code || error.message));
    process.exitCode = 1;
  }
}
