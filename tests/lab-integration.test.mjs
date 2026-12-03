import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root = process.cwd();
const read = (p) => readFileSync(p, 'utf8');

const lab = read('lab.html');

test('lab.html ships as a Vite build input', () => {
  const cfg = read('vite.config.js');
  assert.match(cfg, /lab:\s*resolve\(__dirname,\s*'lab\.html'\)/);
});

test('lab.html has six chapter tabs wired to real panels', () => {
  const tabs = [...lab.matchAll(/<button class="lab-chapter[^"]*" role="tab"[^>]*>/g)];
  assert.equal(tabs.length, 6);
  for (const m of tabs) {
    const controls = m[0].match(/aria-controls="([^"]+)"/);
    assert.ok(controls, 'her bölüm aria-controls içermeli');
    assert.ok(lab.includes(`id="${controls[1]}"`), `panel yok: ${controls[1]}`);
  }
  const panels = [...lab.matchAll(/role="tabpanel"/g)];
  assert.equal(panels.length, 6);
});

test('chapter rail exposes tablist semantics', () => {
  assert.match(lab, /role="tablist"/);
  assert.match(lab, /aria-selected="true"/);
});

test('editorial bridge links point to real published articles', () => {
  const js = read('src/js/lab-main.js');
  const hrefs = [...`${lab}\n${js}`.matchAll(/\/yazi\/[a-z0-9-]+\.html/g)].map(m => m[0]);
  assert.ok(hrefs.length >= 6, `en az 6 geçiş bağlantısı beklenir, ${hrefs.length} bulundu`);
  for (const h of new Set(hrefs)) {
    const file = 'public' + h;
    assert.ok(existsSync(file), `makale dosyası yok: ${file}`);
  }
});

test('chapter controller supports hash deep links, keyboard and touch', () => {
  const js = read('src/js/lab-main.js');
  assert.match(js, /location\.hash/);
  assert.match(js, /history\.replaceState/);
  assert.match(js, /ArrowRight/);
  assert.match(js, /ArrowLeft/);
  assert.match(js, /touchstart/);
  assert.match(js, /touchend/);
  assert.match(js, /prefers-reduced-motion/);
  assert.match(js, /aria-selected/);
});

test('editorial layer removes dashboard boxes and respects reduced motion', () => {
  const css = read('src/css/lab-editorial.css');
  assert.match(css, /\.lab-panel:not\(\.active\)\s*\{\s*display:\s*none !important/);
  assert.match(css, /prefers-reduced-motion: no-preference/);
  assert.match(css, /focus-visible/);
});

test('built output contains the Data Lab page and its bundle', () => {
  assert.ok(existsSync('dist/lab.html'), 'npm run build sonrası dist/lab.html üretilmelidir');
  const built = read('dist/lab.html');
  assert.match(built, /lab-chapter/);
  assert.match(built, /role="tablist"/);
});

test('Hazine Odasi hub opens the Data Lab gate', () => {
  const hub = read('public/lab/index.html');
  assert.match(hub, /href="\/lab\.html"/);
  assert.doesNotMatch(hub, /pointer-events:none;opacity:0\.5/);
});
