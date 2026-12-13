import './menu.js';
import './palette.js';
import { initShotMap } from '../charts/shotmap.js';
import { initPassNet } from '../charts/passnet.js';
import { initPitchLayersView } from './viz/pitch-layers-view.js';
import './lig.js';
import './oyuncular.js';
import './kars.js';
import { mountViz } from './viz-mount.js';
import { fetchLabManifest, applyManifestToCountSpans, entryById } from './lab-catalog.js';

const CHAPTERS = [
  {
    id: 'sut',
    panel: 'shotmap-container',
    num: '01',
    title: 'Şut haritası',
    lede: 'Derbinin her şutu sahanın üzerinde, türüne göre ayrışmış.',
    href: '/yazi/mac-gs-fb-2026-10-26.html',
    linkLabel: 'Derbi dosyası',
    ensure: ensureShot,
  },
  {
    id: 'pas',
    panel: 'passnet-container',
    num: '02',
    title: 'Pas ağı',
    lede: 'Topun derbide izlediği yollar: kim kime, kaç pasla.',
    href: '/yazi/2026-11-03-galatasaray-vs-stuttgart.html',
    linkLabel: 'Pas ağının hikâyesi',
    ensure: ensurePass,
  },
  {
    id: 'lig',
    panel: 'lig-container',
    num: '03',
    title: 'Lig',
    lede: 'Takımların beklenen gol dengesi, bitiricilik ve yaratıcılık sıraları.',
    href: '/yazi/super-lig-turk-futbolunun-veri-devrimi.html',
    linkLabel: 'Süper Lig veri devrimi',
    ensure: null,
  },
  {
    id: 'oyuncular',
    panel: 'oyuncular-container',
    num: '04',
    title: 'Oyuncular',
    lede: 'Oyuncuları filtrele, sırala, kendi sorunu sor.',
    href: '/yazi/gs-stuttgart-batrakov-059.html',
    linkLabel: 'Batrakov dosyası',
    ensure: null,
  },
  {
    id: 'kars',
    panel: 'kars-container',
    num: '05',
    title: 'Karşılaştırma',
    lede: 'İki oyuncuyu aynı cetvelin karşısına koy, tek bakışta oku.',
    href: '/yazi/articles-matematik-yalan-soylemeyi-bilmez.html',
    linkLabel: 'Metodoloji notu',
    ensure: null,
  },
  {
    id: 'saha',
    panel: 'saha-container',
    num: '06',
    title: 'Saha katmanları',
    lede: 'Beşiktaş — Crystal Palace dosyasının katmanlı sahası: baskı, alan, koşu.',
    href: '/yazi/mac-besiktas-crystal-palace-2026-10-22.html',
    linkLabel: 'Beşiktaş — Crystal Palace dosyası',
    ensure: ensureSaha,
  },
];

function ensureShot() {
  return mountViz({ containerId: 'shotmap-container', init: () => initShotMap('shotmap-container', ''), loadingLabel: 'Şut haritası yükleniyor' });
}

function ensurePass() {
  return mountViz({ containerId: 'passnet-container', init: () => initPassNet('passnet-container', ''), loadingLabel: 'Pas ağı yükleniyor' });
}

function ensureSaha(entry) {
  const hold = entry && entry.status === 'hold';
  return mountViz({
    containerId: 'saha-container',
    init: hold
      ? () => null
      : (el) => initPitchLayersView(el),
    loadingLabel: 'Saha katmanları yükleniyor',
    holdWhen: hold
      ? () => true
      : null,
  });
}

let manifestPromise = fetchLabManifest().catch(() => null);
let labManifest = null;
manifestPromise.then((manifest) => {
  labManifest = manifest;
  applyManifestToCountSpans(document, manifest);
  const meta = document.getElementById('lab-meta-counts');
  if (meta && manifest) {
    const parts = manifest.entries.map(e => {
      if (e.status !== 'ready' || e.count == null) return null;
      return `${e.count} ${e.unit}`;
    }).filter(Boolean);
    const teams = manifest.entries.find(e => e.id === 'oyuncular');
    if (teams && teams.extra && teams.extra.teams) parts.push(`${teams.extra.teams} takım`);
    if (parts.length) meta.textContent = parts.join(' · ');
  }
});

const tabs = Array.from(document.querySelectorAll('.lab-chapter'));
const stage = document.getElementById('lab-stage');
const headNum = document.getElementById('lab-ch-num');
const headTitle = document.getElementById('lab-ch-title');
const headLede = document.getElementById('lab-ch-lede');
const footnoteLink = document.getElementById('lab-footnote-link');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let current = -1;

function chapterForTarget(target) {
  return CHAPTERS.findIndex(c => c.panel === target);
}

function indexOfHash() {
  const h = (location.hash || '').replace('#', '');
  if (!h) return 0;
  const i = CHAPTERS.findIndex(c => c.id === h);
  return i === -1 ? 0 : i;
}

function renderChapterHead(ch) {
  if (!headNum || !headTitle || !headLede) return;
  headNum.textContent = ch.num;
  headTitle.textContent = ch.title;
  headLede.textContent = ch.lede;
  const head = document.getElementById('lab-chapter-head');
  if (head && !reduceMotion.matches) {
    head.classList.remove('is-entering');
    void head.offsetWidth;
    head.classList.add('is-entering');
  }
}

function renderFootnote(ch) {
  if (!footnoteLink) return;
  footnoteLink.href = ch.href;
  footnoteLink.childNodes[0].textContent = ch.linkLabel;
}

function select(index, { focusTab = false, updateHash = true } = {}) {
  if (index < 0 || index >= CHAPTERS.length || index === current) return;
  current = index;
  const ch = CHAPTERS[index];

  tabs.forEach((tab, i) => {
    const selected = i === index;
    tab.classList.toggle('is-active', selected);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focusTab) tab.focus();
  });

  CHAPTERS.forEach(c => {
    const panel = document.getElementById(c.panel);
    if (!panel) return;
    const active = c.panel === ch.panel;
    panel.classList.toggle('active', active);
    if (active) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', '');
  });

  renderChapterHead(ch);
  renderFootnote(ch);
  if (ch.ensure) ch.ensure(entryById(labManifest, ch.id));

  if (updateHash) {
    try { history.replaceState(null, '', '#' + ch.id); } catch (e) {}
  }
}

window.selectLabChapter = (id) => {
  const i = CHAPTERS.findIndex(c => c.id === id);
  if (i !== -1) select(i);
};

document.querySelectorAll('.lab-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const i = chapterForTarget(tab.dataset.target);
    if (i !== -1) select(i);
  });
});

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(i));
  tab.addEventListener('keydown', (e) => {
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % CHAPTERS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + CHAPTERS.length) % CHAPTERS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = CHAPTERS.length - 1;
    if (next !== null) {
      e.preventDefault();
      select(next, { focusTab: true });
    }
  });
});

let touchStart = null;
if (stage) {
  stage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { touchStart = null; return; }
    const t = e.touches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const next = dx < 0 ? current + 1 : current - 1;
    if (next >= 0 && next < CHAPTERS.length) select(next);
  }, { passive: true });
}

window.addEventListener('hashchange', () => {
  select(indexOfHash());
});

window.addEventListener('load', () => {
  select(indexOfHash(), { updateHash: true });
  const active = document.querySelector('.lab-chapter.is-active');
  if (active) active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
});

{
  const i = indexOfHash();
  if (i !== 0) select(i, { updateHash: false });
}
