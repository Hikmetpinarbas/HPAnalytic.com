import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const read = (p) => readFileSync(p, 'utf8');
const slug = 'galatasaray-stuttgart-xg-paradoksu';

test('published article URL stays live across builds', () => {
  assert.ok(existsSync(`public/yazi/${slug}.html`), 'yayınlanmış HTML korunmalıdır');
  assert.ok(existsSync(`dist/yazi/${slug}.html`), 'dist çıktısı URLı taşımaya devam etmelidir');
  assert.match(read(`dist/yazi/${slug}.html`), /xG paradoksu/i);
});

test('homepage article links never point to missing pages (no 404 catalogs)', () => {
  const index = read('dist/index.html');
  const links = [...index.matchAll(/\/yazi\/([a-z0-9-]+)\.html/g)].map(m => m[1]);
  assert.ok(links.length >= 3, 'ana sayfa güncel yazı bağlantıları taşımalıdır');
  for (const s of new Set(links)) {
    assert.ok(existsSync(`public/yazi/${s}.html`), `ana sayfa 404 bağlantısı: ${s}`);
  }
});

test('homepage recent articles are built from Markdown', () => {
  const index = read('dist/index.html');
  assert.match(index, /HPA_LATEST_START/);
  assert.match(index, /HPA_LATEST_END/);
});

test('every built article HTML has a current Markdown source or is excluded from catalogs', () => {
  const catalog = JSON.parse(read('public/assets/data/articles.json'));
  const sources = new Set(readdirSync('content/yazilar').filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, '')));
  for (const e of catalog) {
    assert.ok(sources.has(e.slug) || existsSync(`public/yazi/${e.slug}.html`),
      `katalog kaydının kaynağı veya yayını yok: ${e.slug}`);
  }
});
