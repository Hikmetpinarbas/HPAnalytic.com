import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { isPublished } from '../scripts/lib/publication-gate.mjs';

test('meta bildirmiyorsa içerik yayına hazır sayılır (geriye dönük uyum)', () => {
  assert.equal(isPublished({}).published, true);
  assert.equal(isPublished(null).published, true);
});

test('published=false içerik katalog dışı kalır', () => {
  const r = isPublished({ published: 'false' });
  assert.equal(r.published, false);
  assert.match(r.reason, /published/);
});

test('status: draft/taslak/review/hold içerik yayına girmez', () => {
  for (const s of ['draft', 'taslak', 'review', 'hold', 'wip']) {
    assert.equal(isPublished({ status: s }).published, false, `status=${s} yayınlanmamalı`);
  }
  assert.equal(isPublished({ status: 'yayında' }).published, true);
});

test('draft.md yayın kapısı işaretli ve public alana üretilmez', () => {
  const raw = readFileSync('content/yazilar/draft.md', 'utf8');
  assert.match(raw, /^---\n[\s\S]*published:\s*false/);
  assert.equal(existsSync('public/yazi/draft.html'), false, 'draft.html üretilmemiş olmalı');
});

test('articles.json yalnızca yayında olan HTML dosyalarına işaret eder', () => {
  const catalog = JSON.parse(readFileSync('public/assets/data/articles.json', 'utf8'));
  assert.ok(Array.isArray(catalog) && catalog.length > 0);
  for (const e of catalog) {
    assert.ok(e.slug, 'slug zorunlu');
    assert.ok(existsSync(`public/yazi/${e.slug}.html`), `hayalet katalog kaydı: ${e.slug}`);
  }
});

test('build-yazi yayın kapısını kullanır', () => {
  const src = readFileSync('scripts/build-yazi.mjs', 'utf8');
  assert.match(src, /publication-gate\.mjs/);
  assert.match(src, /isPublished\(/);
  assert.match(src, /articles\.json/);
});
