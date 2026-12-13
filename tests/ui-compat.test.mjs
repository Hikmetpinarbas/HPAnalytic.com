import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const read = (p) => readFileSync(p, 'utf8');
const pages = {
  index: read('index.html'),
  lab: read('lab.html'),
  gallery: read('public/lab/datalab-gallery.html'),
  hub: read('public/lab/index.html'),
};

function ids(html) {
  return [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
}

test('sayfalar arasında duplicate DOM id yok', () => {
  const files = ['index.html', 'lab.html', 'public/lab/datalab-gallery.html', 'public/lab/index.html'];
  for (const f of files) {
    const seen = new Set();
    for (const id of ids(read(f))) {
      assert.ok(!seen.has(id), `${f} içinde tekrarlanan id: ${id}`);
      seen.add(id);
    }
  }
});

test('lab.html ve index.html aynı font ailesini yükler (üç aile sözleşmesi)', () => {
  const FAMILIES = ['Hanken+Grotesk', 'Newsreader', 'JetBrains+Mono'];
  for (const [name, html] of Object.entries(pages)) {
    for (const f of FAMILIES) {
      assert.ok(html.includes(f), `${name} font ailesi eksik: ${f}`);
    }
  }
});

test('tema önyükleme betiği her yeni sayfada mevcut (FOUC koruması)', () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.ok(html.includes("localStorage.getItem('hpa-theme')"), `${name} tema boot betiği yok`);
    assert.ok(html.includes('data-theme'), `${name} data-theme kullanımı yok`);
  }
});

test("ortak durum sistemi CSS'i dört durumu ve reduced motion'ı kapsar", () => {
  const css = read('src/css/status.css');
  for (const cls of ['hpa-status--loading', 'hpa-status--ready', 'hpa-status--error', 'hpa-status--hold']) {
    assert.ok(css.includes(cls), `status.css eksik: ${cls}`);
  }
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("lab.html ortak durum CSS'ini yükler", () => {
  assert.match(pages.lab, /status\.css/);
});

test("datalab-gallery.html lab.html'e bağımlılık olmadan katalog bağlar", () => {
  assert.match(pages.gallery, /data-lab-catalog/);
  assert.match(pages.gallery, /\/assets\/js\/lab-catalog-embed\.js/);
  assert.match(pages.gallery, /\/assets\/css\/status\.css/);
  assert.ok(existsSync('public/assets/js/lab-catalog-embed.js'), 'embed bundle üretilmelidir (npm run build)');
  assert.ok(existsSync('public/assets/css/status.css'), 'status.css public alana kopyalanmalıdır');
  assert.ok(existsSync('public/assets/data/lab_manifest.json'), 'lab_manifest.json üretilmelidir');
});

test('katalog manifesti ve embed bundle varken statik sayfa asset yolları çözülür', () => {
  const refs = [...pages.gallery.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(m => m[1]);
  for (const ref of refs) {
    const clean = ref.split('?')[0];
    if (clean.startsWith('/assets/')) {
      assert.ok(existsSync('public' + clean), `asset yok: ${clean}`);
    }
  }
});

test('mobil menü tetikleyicileri her menü yüklü sayfada çözülür', () => {
  assert.match(pages.index, /id="index-btn"/, 'ana sayfa hamburgeri');
  assert.match(pages.lab, /id="mobile-burger"/, 'lab hamburgeri');
  const menu = read('src/js/menu.js');
  assert.match(menu, /getElementById\('mobile-burger'\)/);
  assert.match(menu, /\|\|\s*document\.getElementById\('index-btn'\)/, 'ana sayfa için drawer fallback');
  const masthead = read('src/js/masthead.js');
  assert.match(masthead, /querySelector\('#index-btn'\) \|\| document\.createElement/, 'masthead mevcut butonu yeniden kullanmalı (kopya buton yok)');
});

test("split-type bağımlılığı package.json'da tanımlı ve yeniden eklenmemiş", () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.dependencies['split-type'], 'split-type dependency olarak tanımlı olmalı');
  const lock = read('package-lock.json');
  assert.match(lock, /node_modules\/split-type/);
  assert.match(read('src/js/main.js'), /from 'split-type'/);
});

test("bundle giriş modüllerinin tüm bare importları package.json'da tanımlı", () => {
  const pkg = JSON.parse(read('package.json'));
  const deps = new Set(Object.keys(pkg.dependencies || {}));
  const entries = ['src/js/main.js', 'src/js/lab-main.js', 'src/js/lab-catalog-embed.js', 'src/js/article-viz.js'];
  const seen = new Set();
  const walk = (file) => {
    const abs = resolve(file);
    if (seen.has(abs) || !existsSync(abs)) return;
    seen.add(abs);
    const src = read(abs);
    for (const m of src.matchAll(/^\s*(?:import|export)\s[^;]*?from\s*['"]([^'"./][^'"]*)['"]/gm)) {
      const spec = m[1];
      if (spec.startsWith('.')) {
        walk(resolve(dirname(abs), spec));
      } else {
        const bare = spec.split('/')[0];
        assert.ok(deps.has(bare), `${file}: bare import paket bağımlılığı değil: ${bare}`);
      }
    }
  };
  for (const e of entries) walk(e);
});
