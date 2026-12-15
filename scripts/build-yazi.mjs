import { readFileSync, readdirSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderArticleProse } from '../src/editorial-bridge/render-review-prose.mjs';
import { processBlocks } from '../src/editorial-bridge/article-directives.mjs';
import { renderWithLegacyEvidence } from '../src/editorial-bridge/legacy-evidence-blocks.mjs';
import * as esbuild from 'esbuild';
import { loadLedger, evaluateArticle, finalize, writeReport } from './publication-gate.mjs';

const SRC = resolve('content/yazilar');
const OUT = resolve('public/yazi');
mkdirSync(OUT, { recursive: true });
await esbuild.build({ entryPoints: ['src/js/article-viz.js'], bundle: true, format: 'esm', outfile: 'public/assets/js/article-viz.js', minify: true, target: 'es2020', logLevel: 'silent' });
console.log('OK article-viz.js bundle edildi');
await esbuild.build({ entryPoints: ['src/js/gsap-micro.js'], bundle: true, format: 'iife', outfile: 'public/gsap-micro.js', minify: true, target: 'es2020', logLevel: 'silent' });
console.log('OK gsap-micro.js bundle edildi');

const TYPE_LABEL = { mac: 'Maç Dosyası', metrik: 'Metrik', portre: 'Portre', scouting: 'Scouting', kultur: 'Kültür', articles: 'Analiz', portraits: 'Portre' };
const TYPE_COLOR = { mac: '#B4FF39', metrik: '#D4A548', portre: '#FF6B35', scouting: '#6B9FE8', kultur: '#9B7BB8', articles: '#B4FF39', portraits: '#FF6B35' };

const ARTICLE_MOTION = {
  pre_match:  { maxConcurrentLayers: 6, preloaderDuration: 2.0 },
  post_match: { maxConcurrentLayers: 8, preloaderDuration: 2.5 },
  tactical:   { maxConcurrentLayers: 8, preloaderDuration: 2.5 },
  portrait:   { maxConcurrentLayers: 4, preloaderDuration: 1.8 },
  metric:     { maxConcurrentLayers: 6, preloaderDuration: 2.0 },
  culture:    { maxConcurrentLayers: 4, preloaderDuration: 2.0 },
  mac:        { maxConcurrentLayers: 8, preloaderDuration: 2.5 },
  metrik:     { maxConcurrentLayers: 6, preloaderDuration: 2.0 },
  portre:     { maxConcurrentLayers: 4, preloaderDuration: 1.8 },
  scouting:   { maxConcurrentLayers: 6, preloaderDuration: 2.0 },
  kultur:     { maxConcurrentLayers: 4, preloaderDuration: 2.0 },
  articles:   { maxConcurrentLayers: 6, preloaderDuration: 2.0 },
  portraits:  { maxConcurrentLayers: 4, preloaderDuration: 1.8 },
  default:    { maxConcurrentLayers: 6, preloaderDuration: 2.0 },
};

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

const CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#08090B;--bg-elev:#0D0E12;--ink:#F4F2EC;--ink-soft:#8A8A93;--ink-faint:#4A4A52;--line:#1B1B21;--line-bright:#2A2B33;--neon:#B4FF39;--orange:#FF6B35;--serif:'Newsreader',Georgia,serif;--mono:'JetBrains Mono',monospace;--sans:'Hanken Grotesk',system-ui,sans-serif}
html{background:var(--bg);-webkit-font-smoothing:antialiased;scroll-behavior:smooth}
body{background:var(--bg);color:var(--ink);font-family:var(--sans);line-height:1.6;min-height:100vh;background-image:radial-gradient(ellipse 60% 40% at 15% -10%,rgba(180,255,57,0.06),transparent 60%);cursor:auto}
a{color:inherit;text-decoration:none}
::selection{background:var(--neon);color:var(--bg)}

/* Reading Progress */
.progress-bar{position:fixed;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,var(--neon),var(--orange));z-index:1000;width:0%;transition:width .1s}

/* Back */
.back{position:fixed;top:20px;left:20px;z-index:10;font-family:var(--mono);font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink-soft);padding:8px 14px;border:1px solid var(--line);background:rgba(10,10,12,.85);backdrop-filter:blur(12px);transition:all .2s;border-radius:4px}
.back:hover{color:var(--neon);border-color:var(--neon)}

/* Hero */
.hero{padding:100px 24px 48px;max-width:1200px;margin:0 auto;border-bottom:1px solid var(--line)}
@media(min-width:768px){.hero{padding:130px 48px 64px}}
.hero-top{display:flex;gap:16px;align-items:center;margin-bottom:28px;flex-wrap:wrap}
.type-badge{font-family:var(--mono);font-size:10px;letter-spacing:.24em;text-transform:uppercase;padding:6px 12px;border:1px solid;border-radius:2px}
.hero-date{font-family:var(--mono);font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:var(--ink-faint)}
.hero-read{font-family:var(--mono);font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:var(--ink-faint)}
.hero h1{font-family:var(--serif);font-weight:400;font-size:clamp(32px,6vw,64px);line-height:1.05;letter-spacing:-.025em;color:var(--ink);margin-bottom:24px}
@media(min-width:768px){.hero h1{font-size:clamp(40px,7vw,80px);letter-spacing:-.03em}}
.hero .lede{font-family:var(--serif);font-size:clamp(18px,2.5vw,24px);line-height:1.5;font-style:italic;color:var(--ink-soft);max-width:820px}

/* Layout */
.layout{display:grid;grid-template-columns:1fr;gap:0;max-width:1200px;margin:0 auto;padding:48px 24px 80px}
@media(min-width:1024px){.layout{grid-template-columns:220px 1fr;gap:80px;padding:64px 48px 96px}}

/* TOC */
.toc{display:none}
@media(min-width:1024px){.toc{display:block;position:sticky;top:100px;align-self:start;max-height:calc(100vh - 140px);overflow-y:auto}}
.toc-label{font-family:var(--mono);font-size:9px;letter-spacing:.24em;text-transform:uppercase;color:var(--ink-faint);margin-bottom:16px}
.toc ol{list-style:none;display:flex;flex-direction:column;gap:2px;border-left:1px solid var(--line);padding-left:0}
.toc li{padding:6px 0 6px 16px;font-family:var(--sans);font-size:13px;line-height:1.4;border-left:2px solid transparent;margin-left:-1px;transition:all .2s}
.toc a{color:var(--ink-soft);display:block}
.toc li:hover a{color:var(--ink)}
.toc li.active{border-left-color:var(--neon)}
.toc li.active a{color:var(--neon)}

/* Article */
.article{max-width:720px;font-size:17px;line-height:1.8;color:#E4E2DC}
@media(min-width:768px){.article{font-size:18px}}
.article h2{font-family:var(--serif);font-weight:400;font-size:clamp(26px,4vw,40px);line-height:1.15;letter-spacing:-.02em;margin:64px 0 20px;color:var(--ink);scroll-margin-top:100px}
.article h3{font-family:var(--serif);font-weight:500;font-size:clamp(20px,3vw,26px);line-height:1.25;margin:40px 0 16px;color:var(--ink);scroll-margin-top:100px}
.article p{margin:0 0 24px}
.article strong{color:var(--ink);font-weight:600}
.article em{font-family:var(--serif);font-style:italic}
.article a{color:var(--neon);text-decoration:underline;text-underline-offset:3px}
.article ul,.article ol{margin:0 0 24px 24px}
.article li{margin-bottom:10px}
.article blockquote{border-left:2px solid var(--neon);padding:12px 0 12px 28px;margin:32px 0;font-family:var(--serif);font-style:italic;font-size:clamp(20px,2.5vw,26px);color:var(--neon);line-height:1.5}
.article code{font-family:var(--mono);font-size:.9em;background:var(--line);padding:2px 6px;border-radius:2px}
.article hr{border:none;border-top:1px solid var(--line);margin:48px 0}
.article img{max-width:100%;height:auto;display:block;margin:24px 0;border:1px solid var(--line)}
.article table{width:100%;border-collapse:collapse;margin:24px 0;font-size:14px}
.article th,.article td{padding:10px 12px;border:1px solid var(--line);text-align:left}
.article th{background:var(--bg-elev);font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-soft)}

/* Author + Share */









/* Related */
.related{padding:0 24px 80px;max-width:1200px;margin:0 auto;border-top:1px solid var(--line);padding-top:64px}
@media(min-width:768px){.related{padding:0 48px 96px;padding-top:64px}}
.related-title{font-family:var(--serif);font-size:clamp(24px,3vw,32px);font-weight:400;margin-bottom:32px;color:var(--ink)}
.related-grid{display:grid;grid-template-columns:1fr;gap:1px;background:var(--line);border:1px solid var(--line)}
@media(min-width:768px){.related-grid{grid-template-columns:repeat(3,1fr)}}
.rel-card{background:var(--bg);padding:24px;display:flex;flex-direction:column;gap:10px;transition:background .2s;min-height:200px}
.rel-card:hover{background:var(--bg-elev)}
.rel-tag{font-family:var(--mono);font-size:9px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink-faint)}
.rel-card h4{font-family:var(--serif);font-size:18px;font-weight:500;line-height:1.25;color:var(--ink);flex:1}
.rel-cta{font-family:var(--mono);font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--neon)}

/* Footer */
.site-footer{max-width:1200px;margin:0 auto;padding:32px 24px;border-top:1px solid var(--line);display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-family:var(--mono);font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink-faint)}
.site-footer a{color:var(--ink-soft)}
.site-footer a:hover{color:var(--neon)}
@media(min-width:768px){.site-footer{padding:32px 48px}}

/* Block Types (blk-*) — from base.css, inlined for self-contained articles */
.blk-stat{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);margin:32px 0}
.blk-stat-item{background:var(--bg-elev);padding:24px 20px;text-align:left}
.blk-stat-item .bs-val{font-family:var(--serif);font-size:clamp(32px,6vw,52px);font-weight:400;line-height:1;color:var(--neon);letter-spacing:-.03em}
.blk-stat-item .bs-label{font-family:var(--mono);font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:var(--ink-soft);margin-top:12px}
.blk-stat-item .bs-sub{font-family:var(--sans);font-size:12.5px;color:var(--ink-faint);margin-top:6px;line-height:1.4}
.blk-quote{border-left:2px solid var(--neon);padding:8px 0 8px 28px;margin:40px 0;font-family:var(--serif);font-style:italic;font-size:clamp(20px,2.6vw,28px);line-height:1.5;color:var(--ink)}
.blk-quote cite{display:block;font-style:normal;font-family:var(--mono);font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:var(--ink-faint);margin-top:16px}
.blk-callout{border:1px solid var(--line);border-left:3px solid var(--neon);padding:20px 24px;margin:32px 0;background:rgba(180,255,57,0.02)}
.blk-callout.warn{border-left-color:var(--orange);background:rgba(255,107,53,0.03)}
.blk-callout .bc-title{font-family:var(--mono);font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:var(--neon);margin-bottom:10px}
.blk-callout.warn .bc-title{color:var(--orange)}
.blk-callout .bc-body{font-size:15px;line-height:1.7;color:var(--ink-soft)}
.blk-chart{border:1px solid var(--line);margin:40px 0;background:var(--bg-elev)}
.blk-chart .bc-head{padding:14px 20px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:baseline;gap:16px;flex-wrap:wrap}
.blk-chart .bc-type{font-family:var(--mono);font-size:9.5px;letter-spacing:.24em;text-transform:uppercase;color:var(--orange)}
.blk-chart .bc-title{font-family:var(--serif);font-size:18px;color:var(--ink)}
.blk-chart .bc-body{padding:40px 24px;min-height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:var(--ink-faint);font-family:var(--mono);font-size:11px;letter-spacing:.2em;text-transform:uppercase}
.blk-chart .bc-body::before{content:'';display:block;width:40px;height:2px;background:var(--neon);margin-bottom:20px}
.blk-chart .bc-note{padding:14px 20px;border-top:1px solid var(--line);font-size:12.5px;color:var(--ink-soft);font-family:var(--sans);line-height:1.6}
.blk-image{margin:40px 0}
.blk-image img{width:100%;display:block;border:1px solid var(--line)}
.blk-image figcaption{margin-top:12px;font-family:var(--mono);font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink-faint);line-height:1.5}
.blk-compare{display:grid;grid-template-columns:1fr auto 1fr;gap:24px;align-items:center;padding:28px 24px;border:1px solid var(--line);margin:32px 0;background:var(--bg-elev)}
.blk-compare .c-col{text-align:center}
.blk-compare .c-label{font-family:var(--mono);font-size:9.5px;letter-spacing:.24em;text-transform:uppercase;color:var(--ink-soft);margin-bottom:8px}
.blk-compare .c-val{font-family:var(--serif);font-size:clamp(28px,4vw,40px);font-weight:500;line-height:1;color:var(--ink)}
.blk-compare .c-col.is-left .c-val{color:var(--neon)}
.blk-compare .c-col.is-right .c-val{color:var(--orange)}
.blk-compare .c-vs{font-family:var(--mono);font-size:10px;letter-spacing:.24em;color:var(--ink-faint);text-transform:uppercase}
.blk-compare .c-caption{grid-column:1/-1;text-align:center;font-family:var(--mono);font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink-faint);margin-top:8px;padding-top:16px;border-top:1px solid var(--line)}
.blk-visual{margin:48px 0;padding:0;border:1px solid var(--line);background:rgba(255,255,255,.008)}
.bv-title{padding:20px 24px;font-family:var(--mono);font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:var(--orange);border-bottom:1px solid var(--line)}
.bv-body{padding:24px}
.bv-note{padding:16px 24px;border-top:1px solid var(--line);font-family:var(--mono);font-size:10px;letter-spacing:.06em;line-height:1.6;color:var(--ink-faint)}

/* Scientific Narrative Blocks */
.blk-thesis{border:1px solid var(--line);border-left:3px solid var(--neon);padding:24px 28px;margin:40px 0;background:rgba(180,255,57,0.03)}
.blk-thesis::before{content:'TEZ';display:block;font-family:var(--mono);font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:var(--neon);margin-bottom:12px}
.blk-thesis .bt-claim{font-family:var(--serif);font-size:clamp(18px,2.5vw,24px);line-height:1.4;color:var(--ink);font-style:italic}
.blk-method{border:1px solid var(--line);padding:0;margin:40px 0;background:var(--bg-elev)}
.blk-method .bm-head{padding:16px 24px;border-bottom:1px solid var(--line);display:flex;align-items:baseline;gap:12px}
.blk-method .bm-tag{font-family:var(--mono);font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:var(--neon)}
.blk-method .bm-title{font-family:var(--serif);font-size:18px;color:var(--ink)}
.blk-method .bm-body{padding:20px 24px;font-size:15px;line-height:1.7;color:var(--ink-soft)}
.blk-method .bm-body ol,.blk-method .bm-body ul{margin:8px 0 8px 20px}
.blk-counter{border:1px solid var(--line);border-left:3px solid var(--orange);padding:24px 28px;margin:40px 0;background:rgba(255,107,53,0.03)}
.blk-counter::before{content:'KARŞI KANIT';display:block;font-family:var(--mono);font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:var(--orange);margin-bottom:12px}
.blk-counter .bce-body{font-size:15px;line-height:1.7;color:var(--ink-soft)}
.blk-counter .bce-body strong{color:var(--ink)}
.blk-sources{border-top:1px solid var(--line);margin:56px 0 0;padding:32px 0 0}
.blk-sources .bs-head{font-family:var(--mono);font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:var(--ink-faint);margin-bottom:16px}
.blk-sources .bs-list{font-size:14px;line-height:1.7;color:var(--ink-soft)}
.blk-sources .bs-list li{margin-bottom:6px;padding-left:4px}
.blk-sources .bs-list li::marker{color:var(--ink-faint)}
.blk-footnotes{border-top:1px solid var(--line);margin:48px 0 0;padding:24px 0 0}
.blk-footnotes .bf-head{font-family:var(--mono);font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:var(--ink-faint);margin-bottom:12px}
.blk-footnotes .bf-item{display:flex;gap:10px;font-size:13px;line-height:1.6;color:var(--ink-soft);margin-bottom:8px}
.blk-footnotes .bf-num{font-family:var(--mono);font-size:11px;color:var(--neon);flex-shrink:0;min-width:20px}
sup.fn-ref{font-family:var(--mono);font-size:.7em;color:var(--neon);cursor:pointer;text-decoration:none;vertical-align:super}
sup.fn-ref:hover{text-decoration:underline}

/* Chart-viz: interactive chart inside blk-chart frame */
.blk-chart-viz .bc-body{min-height:280px}
.blk-chart-viz .bc-body[data-visual-body]{opacity:0;transition:opacity .6s ease}
.blk-chart-viz .bc-body.viz-active{opacity:1}
.blk-chart-viz .bc-body.viz-loading::before{content:'VERİ YÜKLENİYOR';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-family:var(--mono);font-size:11px;letter-spacing:.3em;color:var(--neon);animation:viz-pulse 1.5s ease-in-out infinite}

/* Table scroll wrapper */
.table-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;margin:24px 0}
.table-scroll table{min-width:400px}

/* Missing-data placeholder */
.viz-placeholder{padding:40px 24px;text-align:center;border:1px dashed var(--line-bright);background:rgba(255,255,255,.01);margin:32px 0}
.viz-placeholder::before{content:'';display:block;width:40px;height:2px;background:var(--line-bright);margin:0 auto 16px}
.viz-placeholder .vp-label{font-family:var(--mono);font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:var(--ink-faint)}
.viz-placeholder .vp-note{font-size:12px;color:var(--ink-faint);margin-top:8px;font-family:var(--sans)}

@media(max-width:640px){.blk-compare{grid-template-columns:1fr;gap:16px;padding:20px 16px}.blk-compare .c-vs{text-align:center}.blk-compare .c-caption{padding-top:12px}.blk-stat{grid-template-columns:1fr}.blk-thesis,.blk-counter,.blk-callout{padding:16px 18px}.blk-method .bm-head{padding:12px 18px}.blk-method .bm-body{padding:16px 18px}.blk-visual{margin:32px -12px}.bv-title,.bv-note{padding:14px 16px}.bv-body{padding:16px}}

html{opacity:1;transition:opacity .22s cubic-bezier(.2,.9,.3,1)}html.page-leaving{opacity:0}@keyframes pageFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}body{animation:pageFadeIn .4s cubic-bezier(.2,.9,.3,1)}
/* hp-viz-embed-marker */
/* HPAnalytic — Viz Görsel Dili (Rams + Scher) */

[data-visual-body] {
  margin: 3rem 0;
  padding: 2rem 1rem;
  position: relative;
  min-height: 200px;
  opacity: 0;
  transition: opacity 0.6s ease;
}

[data-visual-body].viz-active {
  opacity: 1;
}

[data-visual-body].viz-loading {
  opacity: 1;
}

[data-visual-body].viz-loading::before {
  content: 'VERİ YÜKLENİYOR';
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.3em;
  color: #B4FF39;
  animation: viz-pulse 1.5s ease-in-out infinite;
}

@keyframes viz-pulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 1; }
}

/* Scher Tipografisi: Başlık = Görsel İmge */
.viz-title {
  display: flex;
  align-items: baseline;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid #1E211D;
}

.viz-title span {
  font-family: 'Playfair Display', Georgia, serif;
  font-size: clamp(1.5rem, 5vw, 2.2rem);
  font-weight: 400;
  color: #EDEFEA;
  letter-spacing: -0.02em;
  line-height: 1;
}

.viz-title small {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.3em;
  color: #FF6B35;
  text-transform: uppercase;
  font-weight: 600;
}

/* Edge Case: Hata Toleransı (Hamilton) */
.viz-error {
  padding: 2rem;
  text-align: center;
  border: 1px dashed #FF3B3B;
  color: #FF3B3B;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.1em;
}

/* Responsive (Marcotte) */
@media (max-width: 640px) {
  [data-visual-body] { margin: 2rem 0; padding: 1.5rem 0.5rem; }
  .viz-title { flex-direction: column; gap: 0.5rem; }
}
/* HPAnalytic — Viz Görsel Dili (Rams + Scher) */

[data-visual-body] {
  margin: 3rem 0;
  padding: 2rem 1rem;
  position: relative;
  min-height: 200px;
  opacity: 0;
  transition: opacity 0.6s ease;
}

[data-visual-body].viz-active {
  opacity: 1;
}

[data-visual-body].viz-loading {
  opacity: 1;
}

[data-visual-body].viz-loading::before {
  content: 'VERİ YÜKLENİYOR';
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.3em;
  color: #B4FF39;
  animation: viz-pulse 1.5s ease-in-out infinite;
}

@keyframes viz-pulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 1; }
}

/* Scher Tipografisi: Başlık = Görsel İmge */
.viz-title {
  display: flex;
  align-items: baseline;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid #1E211D;
}

.viz-title span {
  font-family: 'Playfair Display', Georgia, serif;
  font-size: clamp(1.5rem, 5vw, 2.2rem);
  font-weight: 400;
  color: #EDEFEA;
  letter-spacing: -0.02em;
  line-height: 1;
}

.viz-title small {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.3em;
  color: #FF6B35;
  text-transform: uppercase;
  font-weight: 600;
}

/* Edge Case: Hata Toleransı (Hamilton) */
.viz-error {
  padding: 2rem;
  text-align: center;
  border: 1px dashed #FF3B3B;
  color: #FF3B3B;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.1em;
}

/* Responsive (Marcotte) */
@media (max-width: 640px) {
  [data-visual-body] { margin: 2rem 0; padding: 1.5rem 0.5rem; }
  .viz-title { flex-direction: column; gap: 0.5rem; }
}

/* HPAnalytic Katmanlı Saha — dark board / layer rail */
[data-visual-body="pitch-layers"] {
  --bg:#08090B; --bg-elev:#0D0E12; --ink:#F4F2EC; --ink-soft:#8A8A93;
  --line:#1B1B21; --line-bright:#2A2B33; --neon:#B4FF39; --orange:#FF6B35;
  --serif:'Newsreader',Georgia,serif; --mono:'JetBrains Mono',ui-monospace,monospace;
  margin:4rem 0; padding:2.25rem 0 0; min-height:0; background:transparent;
  border-top:1px solid var(--line); border-bottom:0; overflow:visible;
}
.pl-header { display:flex; align-items:baseline; gap:.75rem; flex-wrap:wrap; margin:0 0 1.25rem; padding:0 0 1rem; border-bottom:1px solid var(--line); }
.pl-title { color:var(--ink); font:400 clamp(1.45rem,4vw,2.25rem)/1 var(--serif); letter-spacing:-.02em; }
.pl-subtitle { color:var(--ink-soft); font:italic 400 clamp(1rem,2.2vw,1.25rem)/1.2 var(--serif); }
.pl-svg-wrap { width:100%; max-width:960px; margin:0 auto; padding:clamp(10px,2vw,24px); background:var(--bg); border:1px solid var(--line); box-shadow:0 18px 48px rgba(0,0,0,.28); }
.pl-svg-wrap svg { display:block; width:100%; background:var(--bg) !important; cursor:crosshair; }
.pl-svg-wrap svg [data-hpa-layer] { transition:filter .25s ease; }
.pl-svg-wrap svg [data-event] { cursor:pointer; transform-box:fill-box; transform-origin:center; }
.pl-svg-wrap svg [data-hpa-layer="pitch"] rect { fill:var(--bg) !important; stroke:var(--neon) !important; }
.pl-svg-wrap svg [data-hpa-layer="halfway"] *,
.pl-svg-wrap svg [data-hpa-layer="penalty_boxes"] *,
.pl-svg-wrap svg [data-hpa-layer="goals"] * { fill:none !important; stroke:#F8F6F0 !important; }
.pl-svg-wrap svg [data-hpa-layer^="team_a_"] * { fill:var(--neon) !important; stroke:var(--neon) !important; }
.pl-svg-wrap svg [data-hpa-layer^="team_b_"] * { fill:var(--orange) !important; stroke:var(--orange) !important; }
.pl-svg-wrap svg [data-hpa-layer="counterattack_involvements"] *,
.pl-svg-wrap svg [data-hpa-layer="set_piece_involvements"] * { stroke:var(--orange) !important; }
.pl-svg-wrap svg [data-hpa-layer="carry_events"] * { fill:var(--neon) !important; stroke:var(--neon) !important; }
.pl-svg-wrap svg [data-hpa-layer] [data-event] { stroke-dasharray:8 5; stroke-dashoffset:0; transition:filter .2s ease; }
.pl-svg-wrap svg [data-event]:hover { filter:drop-shadow(0 0 6px currentColor); }
.pl-dock { position:sticky; bottom:14px; z-index:4; display:flex; flex-direction:column; gap:8px; width:min(960px,100%); margin:12px auto 0; padding:10px; background:rgba(13,14,18,.92); border:1px solid var(--line-bright); box-shadow:0 14px 35px rgba(0,0,0,.35); }
.pl-category-rail { display:flex; gap:6px; flex-wrap:wrap; }
.pl-category.cmd-btn { min-height:34px; padding:8px 12px; color:var(--ink-soft); background:transparent; border-color:var(--line); border-radius:999px; font:500 10px/1 var(--mono); letter-spacing:.16em; text-transform:uppercase; cursor:pointer; }
.pl-category.cmd-btn:hover,.pl-category.cmd-btn.is-open { color:var(--ink); border-color:var(--line-bright); }
.pl-category.team_a.is-open { color:var(--neon); border-color:var(--neon); box-shadow:0 0 14px rgba(180,255,57,.18); }
.pl-category.team_b.is-open { color:var(--orange); border-color:var(--orange); box-shadow:0 0 14px rgba(255,107,53,.18); }
.pl-subrail { display:none; gap:6px; flex-wrap:wrap; padding-top:2px; }
.pl-subrail.is-open { display:flex; }
.pl-layer-btn { appearance:none; border:1px solid var(--line); border-radius:999px; padding:7px 10px; color:var(--ink-soft); background:rgba(8,9,11,.72); font:500 9px/1.2 var(--mono); letter-spacing:.06em; cursor:pointer; transition:color .2s,border-color .2s,box-shadow .2s,background .2s; }
.pl-layer-btn:hover { color:var(--ink); border-color:var(--line-bright); }
.pl-layer-btn.is-on { color:var(--neon); border-color:rgba(180,255,57,.75); background:rgba(180,255,57,.1); box-shadow:0 0 12px rgba(180,255,57,.18); }
.pl-layer-btn.team_b.is-on { color:var(--orange); border-color:rgba(255,107,53,.78); background:rgba(255,107,53,.1); box-shadow:0 0 12px rgba(255,107,53,.18); }
.pl-layer-btn.team_a.is-on { color:var(--neon); }
.pl-loading { min-height:220px; display:grid; place-items:center; color:var(--neon); font:10px var(--mono); letter-spacing:.22em; }
@media (min-width:769px) { .pl-dock { backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px); } }
@media (max-width:640px) {
  [data-visual-body="pitch-layers"] { margin:2.5rem -0.5rem 1rem; padding-top:1.5rem; }
  .pl-svg-wrap { border-left:0; border-right:0; padding:8px 0; }
  .pl-dock { position:sticky; bottom:0; margin:8px -0.5rem 0; width:calc(100% + 1rem); border-left:0; border-right:0; border-radius:0; background:var(--bg-elev); }
  .pl-category-rail,.pl-subrail { overflow-x:auto; flex-wrap:nowrap; scrollbar-width:none; }
  .pl-category-rail::-webkit-scrollbar,.pl-subrail::-webkit-scrollbar { display:none; }
  .pl-category.cmd-btn,.pl-layer-btn { flex:0 0 auto; }
}

`;


function buildTOC(html) {
  const headings = [...html.matchAll(/<h([23])[^>]*>(.*?)<\/h\1>/g)];
  if (headings.length < 2) return { html, toc: '' };
  let tocItems = '';
  const newHtml = html.replace(/<h([23])[^>]*>(.*?)<\/h\1>/g, (m, level, text) => {
    const id = 'h-' + text.replace(/<[^>]+>/g, '').trim().toLowerCase().replace(/[^a-z0-9şğıöçü]+/g, '-').slice(0, 40);
    tocItems += `<li data-level="${level}"><a href="#${id}">${text}</a></li>`;
    return `<h${level} id="${id}">${text}</h${level}>`;
  });
  return { html: newHtml, toc: tocItems };
}

function titleFromFilename(file) {
  return file
    .replace(/\.md$/i, '')
    .replace(/^\d{4}-\d{2}-\d{2}[-_]?/, '')
    .replace(/(?:[-_](?:llm|draft|final|v\d+))$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(word => /^(vs|xg|xt)$/i.test(word) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function resolveTitle(meta, body, file) {
  const heading = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const candidate = heading || meta.title?.trim();
  const looksLikeSlug = candidate && /^(?:\d{4}-\d{2}-\d{2}-)?[a-z0-9]+(?:-[a-z0-9]+)+$/i.test(candidate);
  return candidate && !looksLikeSlug ? candidate : titleFromFilename(file);
}

function page({ slug, title, bodyHtml, type, typeLabel, typeColor, date, read, excerpt, source, related, portrait = '', portrait_credit = '' }) {
  const { html: articleHtml, toc } = buildTOC(bodyHtml);
  const motion = ARTICLE_MOTION[type] || ARTICLE_MOTION.default;
  const canonicalUrl = `https://hpanalytic.com/yazi/${esc(slug)}.html`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"/><style>html{background:#08090B}body{background:#08090B;color:#F4F2EC;margin:0}</style><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/><meta name="theme-color" content="#08090B"/><title>${esc(title)} — HP//Analytic</title><link rel="canonical" href="${canonicalUrl}"/><meta name="description" content="${esc(excerpt || title)}"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(excerpt || title)}"/><meta property="og:url" content="${canonicalUrl}"/><meta property="og:type" content="article"/><meta property="og:site_name" content="HPAnalytic"/>${portrait ? `<meta property="og:image" content="https://hpanalytic.com${portrait}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="https://hpanalytic.com${portrait}"/>` : '<meta name="twitter:card" content="summary"/>'}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400;500;700&family=JetBrains+Mono:wght@400;500;700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet"><style>${CSS}</style></head><body data-article-type="${esc(type)}" data-max-layers="${motion.maxConcurrentLayers}" data-preloader-duration="${motion.preloaderDuration}">
<div class="progress-bar" id="progress"></div>
<a href="/" class="back">← Ana sayfa</a>
<section class="hero">
  <div class="hero-top">
    <span class="type-badge" style="color:${typeColor};border-color:${typeColor}">${esc(typeLabel)}</span>
    <span class="hero-date">${esc(date || '')}</span>
    ${read ? `<span class="hero-read">${read} dk okuma</span>` : ''}
  </div>
  ${portrait ? `<figure class="hero-portrait"><img src="${portrait}" alt="${esc(title)}" loading="lazy"/>${portrait_credit ? `<figcaption>${esc(portrait_credit)}</figcaption>` : ''}</figure>` : ''}
  <h1>${esc(title)}</h1>
  ${excerpt ? `<p class="lede">${esc(excerpt)}</p>` : ''}
</section>
<div class="layout">
  ${toc ? `<aside class="toc"><div class="toc-label">İçindekiler</div><ol>${toc}</ol></aside>` : '<div></div>'}
  <article class="article">
    ${articleHtml}
    </article>
</div>
${related && related.length ? `<section class="related"><h2 class="related-title">Benzer Yazılar</h2><div class="related-grid">${related.map(r => `<a href="/yazi/${r.slug}.html" class="rel-card"><span class="rel-tag">${esc(r.typeLabel)}</span><h4>${esc(r.title)}</h4><span class="rel-cta">Oku →</span></a>`).join('')}</div></section>` : ''}
<footer class="site-footer"><span>© 2026 HP//Analytic</span><a href="/">Ana sayfa</a></footer>
<script>
const bar = document.getElementById('progress');
window.addEventListener('scroll', () => {
  const h = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.width = (window.scrollY / h * 100) + '%';
}, { passive: true });
// TOC active state
const tocLinks = document.querySelectorAll('.toc a');
const headings = [...document.querySelectorAll('.article h2, .article h3')];
if (tocLinks.length && headings.length) {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        tocLinks.forEach(l => l.parentElement.classList.remove('active'));
        const active = document.querySelector('.toc a[href="#' + e.target.id + '"]');
        if (active) active.parentElement.classList.add('active');
      }
    });
  }, { rootMargin: '-100px 0px -70% 0px' });
  headings.forEach(h => obs.observe(h));
}
</script>
<script src="/page-transition.js" defer></script>
<script src="/extras2.js" defer></script>
<script type="module" src="/assets/js/article-viz.js"></script>
<div id="viz-and-stars-container"></div>
<!-- VIZ_SLOT -->
<!-- STARS_SLOT -->
</body></html>`;
}

const files = readdirSync(SRC).filter(f => f.endsWith('.md'));
const all = [];
const selectedSources = new Map();
// Publication gate (hpa.publication_eligibility.v1): default deny, see scripts/publication-gate.mjs
const gateLedger = loadLedger('.');
const gateDecisions = [];
for (const file of files) {
  const raw = readFileSync(resolve(SRC, file), 'utf-8');
  const gateDecision = evaluateArticle({ file, raw }, gateLedger);
  gateDecisions.push(gateDecision);
  if (!gateDecision.publish) {
    console.log('⛔ yayın dışı: ' + file + ' → ' + gateDecision.reasons.join(', '));
    continue;
  }
  if (gateDecision.warnings.length) console.log('⚠ STAGING önizleme: ' + file + ' → ' + gateDecision.warnings.join(', '));

  const m = raw.match(/^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/);
  if (!m) { console.log('✗ ' + file); continue; }
  const meta = {};
  let portrait = '', portrait_credit = '';
  m[1].split('\n').forEach(line => {
    const i = line.indexOf(':');
    if (i > 0) {
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
      if (k === 'portrait') portrait = v;
      else if (k === 'portrait_credit') portrait_credit = v;
      else meta[k] = v;
    }
  });
  const slug = meta.slug || file.replace(/\.md$/, '');
  if (!/^[a-z0-9-]+$/.test(slug)) { console.warn('⚠ Geçersiz slug: ' + file); continue; }
  const parsedRead = Number(meta.read);
  const read = Number.isFinite(parsedRead) && parsedRead > 0 ? parsedRead : Math.max(1, Math.ceil(m[2].split(/\s+/).length / 200));
  const sourceBody = m[2].trim();
  const article = { slug, title: resolveTitle(meta, sourceBody, file), type: meta.type || 'articles', excerpt: meta.excerpt || '', date: meta.date || '', read, source: meta.source || '', portrait, portrait_credit, body: sourceBody.replace(/^#\s+.*$/m, '').trim() };
  const previous = selectedSources.get(slug);
  if (previous) {
    // The slug-named Markdown is canonical. Never allow a second filename
    // to overwrite its HTML or duplicate its homepage card.
    if (previous === slug + '.md') {
      console.warn('⚠ Tekrarlanan slug atlandı: ' + file + ' (öncelik: ' + previous + ')');
      continue;
    }
    if (file !== slug + '.md') throw new Error('Çakışan slug: ' + slug + ' (' + previous + ', ' + file + ')');
    const i = all.findIndex(item => item.slug === slug);
    all.splice(i, 1);
    console.warn('⚠ Canonical slug kaynak seçildi: ' + file + ' (yerine: ' + previous + ')');
  }
  selectedSources.set(slug, file);
  all.push(article);
}
const { report: gateReport } = finalize(gateLedger, gateDecisions);
writeReport('.', 'last-build-yazi.json', gateReport);
console.log(`✓ Yayın kapısı (${gateReport.mode}): ${gateReport.published.length} onaylı, ${gateReport.blocked.length} yayın dışı`);

for (const a of all) {
  const typeLabel = TYPE_LABEL[a.type] || 'Yazı';
  const typeColor = TYPE_COLOR[a.type] || '#B4FF39';
  const related = all.filter(x => x.slug !== a.slug && x.type === a.type).slice(0, 3);
  if (related.length < 3) {
    const extra = all.filter(x => x.slug !== a.slug && x.type !== a.type).slice(0, 3 - related.length);
    related.push(...extra);
  }
  const relatedData = related.map(r => ({ slug: r.slug, title: r.title, typeLabel: TYPE_LABEL[r.type] || 'Yazı' }));
  const bodyHtml = renderWithLegacyEvidence(a.body, text => renderArticleProse(text, processBlocks));
  const out = page({ slug: a.slug, portrait: a.portrait, portrait_credit: a.portrait_credit, title: a.title, bodyHtml, type: a.type, typeLabel, typeColor, date: a.date, read: a.read, excerpt: a.excerpt, source: a.source, related: relatedData });
  writeFileSync(resolve(OUT, a.slug + '.html'), out, 'utf-8');
  console.log('✓ ' + a.slug + ' · ' + out.length + ' bytes');
}
console.log('\n── ' + all.length + ' yazı yeniden üretildi ──');

// Public editorial listings share the single publication ledger.
const indexRows = all.map(a => ({slug:a.slug,type:a.type,date:a.date,title:a.title,excerpt:a.excerpt,read:a.read}));
writeFileSync(resolve('public/assets/data/articles.json'),JSON.stringify(indexRows,null,2)+'\n','utf8');
const rss = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>HPAnalytic</title><link>https://hpanalytic.com/</link><description>Futbol ve spor araştırmaları</description><language>tr-TR</language>'+all.map(a=>{const url='https://hpanalytic.com/yazi/'+a.slug+'.html';return '<item><title>'+esc(a.title)+'</title><link>'+url+'</link><guid>'+url+'</guid><description>'+esc(a.excerpt)+'</description></item>'}).join('')+'</channel></rss>\n';
writeFileSync(resolve('public/feed.xml'),rss,'utf8');

// Sitemap.xml: only publication-gate approved articles + canonical public hubs.
const sitemapEntries = [
  { loc: 'https://hpanalytic.com/', lastmod: null, changefreq: 'daily', priority: '1.0' },
  { loc: 'https://hpanalytic.com/lab/', lastmod: null, changefreq: 'weekly', priority: '0.7' },
  ...[...all]
    .filter(a => gateDecisions.some(d => d.slug === a.slug && d.publish))
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map(a => ({
      loc: `https://hpanalytic.com/yazi/${esc(a.slug)}.html`,
      lastmod: /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : null,
      changefreq: 'monthly',
      priority: '0.8',
    })),
];
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map(u => `  <url>\n    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`).join('\n')}\n</urlset>\n`;
writeFileSync(resolve('public/sitemap.xml'), sitemapXml, 'utf-8');
console.log('✓ public/sitemap.xml: ' + sitemapEntries.length + ' kanonik URL (yalnız onaylı sayfalar)');


// Son Analizler fragment. The homepage keeps its own markup and CSS. This build
// only emits the card list into .generated/recent-articles.html; vite.config.js
// injects it between the HPA_LATEST markers inside .son-analizler-scroll.
// index.html (the source) is never written by this script.
const latest = [...all]
  .filter(a => a.slug && a.title && /^\d{4}-\d{2}-\d{2}$/.test(a.date))
  .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug))
  .slice(0, 3);
for (const a of latest) {
  if (!gateDecisions.some(d => d.slug === a.slug && d.publish)) {
    throw new Error('Yayın kapısı dışı slug ana sayfaya girmeye çalıştı: ' + a.slug);
  }
}
const CARD_STYLE = 'flex: 0 0 320px; background: var(--bg-elev); border: 1px solid rgba(248,246,240,0.08); padding: 24px; border-radius: 4px; text-decoration: none; display: flex; flex-direction: column;';
const TITLE_STYLE = "font-family: 'Newsreader', serif; font-size: 1.4rem; color: var(--ink); margin: 16px 0; line-height: 1.2;";
const META_STYLE = "font-family: 'JetBrains Mono', monospace; font-size: 10px; color: var(--ink-soft); margin-top: auto;";
const latestCards = latest.map(a => {
  const label = TYPE_LABEL[a.type] || 'Analiz';
  const color = a.type === 'mac' ? '#FF6B35' : '#B4FF39';
  return `      <a href="/yazi/${esc(a.slug)}.html" style="${CARD_STYLE}">
        <span style="font-family: 'JetBrains Mono', monospace; font-size: 10px; color: ${color}; text-transform: uppercase;">${esc(label)}</span>
        <h3 style="${TITLE_STYLE}">${esc(a.title)}</h3>
        <span style="${META_STYLE}">${a.read} DK OKUMA</span>
      </a>`;
}).join('\n');
mkdirSync(resolve('.generated'), { recursive: true });
writeFileSync(resolve('.generated/recent-articles.html'), latestCards + '\n', 'utf-8');
console.log('✓ Son Analizler fragmanı: ' + latest.length + ' onaylı makale (.generated/recent-articles.html)');
