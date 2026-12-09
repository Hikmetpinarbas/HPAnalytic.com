import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const home = readFileSync('dist/index.html', 'utf8');
const latest = home.match(/<!-- HPA_LATEST_START -->([\s\S]*?)<!-- HPA_LATEST_END -->/);
const cards = [...(latest?.[1] ?? '').matchAll(
  /<a href="(\/yazi\/[a-z0-9-]+\.html)" class="explore-card">\s*<div class="ec-meta">.*?<span class="ec-date">(\d{2})\.(\d{2})\.(\d{4})<\/span><\/div>\s*<h3 class="ec-title">(.+?)<\/h3>/g,
)].map(([, path, day, month, year, title]) => ({
  path,
  slug: path.slice('/yazi/'.length, -'.html'.length),
  date: `${year}-${month}-${day}`,
  title,
}));

test('homepage contains six unique recent article cards', () => {
  assert.ok(latest, 'missing generated recent-articles section');
  assert.equal(cards.length, 6);
  assert.equal(new Set(cards.map(card => card.path)).size, cards.length);
});

test('recent articles follow date descending and slug ascending for ties', () => {
  assert.ok(cards.length);
  assert.deepEqual(cards, [...cards].sort((a, b) =>
    b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug),
  ));
});

test('every recent article links to generated HTML with the same title', () => {
  assert.ok(cards.length);
  for (const { path, title } of cards) {
    const article = readFileSync(`dist${path}`, 'utf8');
    assert.equal(article.match(/<h1>(.*?)<\/h1>/)?.[1], title, path);
  }
});

test('draft content is omitted from the homepage and build output', () => {
  assert.ok(!cards.some(card => card.slug === 'draft'));
  assert.ok(!existsSync('dist/yazi/draft.html'));
});
