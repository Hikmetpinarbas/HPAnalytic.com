import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root = process.cwd();
const read = (p) => readFileSync(p, 'utf8');
const slug = 'galatasaray-stuttgart-xg-paradoksu';
test('build script generates article HTML for Stuttgart', () => {
  assert.match(read('package.json'), /node scripts\/build-yazi\.mjs/);
  assert.ok(existsSync(`dist/yazi/${slug}.html`));
  assert.match(read(`dist/yazi/${slug}.html`), /xG Paradoksu/);
});
test('compiled homepage contains live Stuttgart article link', () => {
  assert.match(read('dist/index.html'), /\/yazi\/gs-stuttgart-batrakov-059\.html/);
  assert.match(read('dist/index.html'), new RegExp(`/yazi/${slug}\\.html|/yazi/2026-11-03-galatasaray-vs-vfb-stuttgart\\.html`));
});
test('homepage recent articles are built from Markdown', () => {
  assert.match(read('dist/index.html'), /HPA_LATEST_START/);
  assert.match(read('dist/index.html'), /HPA_LATEST_END/);
});
test('homepage manifesto section is not empty (source)', () => {
  const html = read('index.html');
  const section = html.match(/<section class="manifesto">[\s\S]*?<\/section>/);
  assert.ok(section, 'manifesto section exists');
  assert.match(section[0], /manifesto-text">\s*\S/);
  assert.match(section[0], /Tracking aramay/);
});
test('built homepage keeps manifesto text (dist)', () => {
  assert.match(read('dist/index.html'), /Tracking aramay/);
});
