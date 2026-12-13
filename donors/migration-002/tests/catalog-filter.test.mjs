import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPublished } from '../catalog-filter/catalog-filter.js';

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

test('küçük/büyük harf ve boşluk toleransı', () => {
  assert.equal(isPublished({ published: ' FALSE ' }).published, false);
  assert.equal(isPublished({ status: ' Draft ' }).published, false);
  assert.equal(isPublished({ published: 'true', status: 'yayında' }).published, true);
});

test('katalog filtresi published kayıtları düşürür', async () => {
  const { filterPublished } = await import('../catalog-filter/catalog-filter.js');
  const catalog = [
    { slug: 'a', published: 'false' },
    { slug: 'b' },
    { slug: 'c', status: 'draft' },
    { slug: 'd' },
  ];
  const kept = filterPublished(catalog, (e) => e);
  assert.deepEqual(kept.map(e => e.slug), ['b', 'd']);
});
