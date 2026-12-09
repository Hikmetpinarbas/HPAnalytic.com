import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { restoreFiles, verifyFiles } from '../scripts/release/verify-files.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'hpa-release-files-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const payload = join(root, 'payload');
  const manifest = join(root, 'SHA256SUMS');
  const source = 'Article with citation https://doi.org/10.0000/example\n';
  mkdirSync(payload);
  writeFileSync(join(payload, 'index.html'), source);
  const digest = createHash('sha256').update(source).digest('hex');
  writeFileSync(manifest, digest + '  ./index.html\n');
  return { root, payload, manifest, source, digest };
}

test('exact manifest stages verified rollback without changing active files or citations', t => {
  const { root, payload, manifest, source } = fixture(t);
  const destination = join(root, 'restore');
  const active = join(root, 'active');
  writeFileSync(active, 'current site');
  assert.equal(verifyFiles(manifest, payload), 1);
  assert.equal(restoreFiles(manifest, payload, destination), 1);
  assert.equal(readFileSync(join(destination, 'index.html'), 'utf8'), source);
  assert.equal(readFileSync(active, 'utf8'), 'current site');
  assert.throws(() => restoreFiles(manifest, payload, destination), /RESTORE_DESTINATION_EXISTS/);
});

test('files outside the reviewed list are rejected even with ordinary extensions', t => {
  const { payload, manifest } = fixture(t);
  writeFileSync(join(payload, 'extra.html'), 'not approved');
  assert.throws(() => verifyFiles(manifest, payload), /UNAPPROVED_FILE/);
});

test('hash drift and removed files block a release', t => {
  const { payload, manifest } = fixture(t);
  const page = join(payload, 'index.html');
  writeFileSync(page, 'changed');
  assert.throws(() => verifyFiles(manifest, payload), /HASH_MISMATCH/);
  rmSync(page);
  assert.throws(() => verifyFiles(manifest, payload), /MISSING_APPROVED_FILE/);
});

test('symlinks, traversal and duplicate manifest entries are rejected', t => {
  const { payload, manifest, digest } = fixture(t);
  symlinkSync(manifest, join(payload, 'link'));
  assert.throws(() => verifyFiles(manifest, payload), /NON_REGULAR_FILE/);
  writeFileSync(manifest, digest + '  ../index.html\n');
  assert.throws(() => verifyFiles(manifest, payload), /INVALID_APPROVED_PATH/);
  writeFileSync(manifest, (digest + '  index.html\n').repeat(2));
  assert.throws(() => verifyFiles(manifest, payload), /DUPLICATE_APPROVED_PATH/);
});
