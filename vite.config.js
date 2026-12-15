import { defineConfig } from 'vite';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Son Analizler: the three static cards in index.html stay the development view.
// Production builds replace the block between the HPA_LATEST markers with the
// publication-gated cards written by scripts/build-yazi.mjs to .generated/.
const START = '<!-- HPA_LATEST_START -->';
const END = '<!-- HPA_LATEST_END -->';
const FRAGMENT = resolve('.generated/recent-articles.html');

function recentArticles() {
  return {
    name: 'hpa-recent-articles',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server) return html; // development: static cards are kept as-is
        const b = html.indexOf(START);
        const e = html.indexOf(END);
        if (b < 0 || e < b) throw new Error('index.html: HPA_LATEST işaretçileri eksik');
        if (!existsSync(FRAGMENT)) throw new Error('.generated/recent-articles.html yok: önce node scripts/build-yazi.mjs çalıştırın');
        const fragment = readFileSync(FRAGMENT, 'utf8').trim();
        if (!/href="\/yazi\/[a-z0-9-]+\.html"/.test(fragment)) throw new Error('Son Analizler fragmanı boş: onaylı makale yok');
        return html.slice(0, b + START.length) + '\n' + fragment + '\n      ' + html.slice(e);
      },
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [recentArticles()],
  server: { host: '0.0.0.0', port: 5173 },
  build: { outDir: 'dist', emptyOutDir: true }
});
