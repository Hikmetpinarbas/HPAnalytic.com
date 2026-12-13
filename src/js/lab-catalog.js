import { renderStatus } from './status-system.js';

// Data Lab katalog modülü — lab.html'e değil, veri sözleşmesine bağlıdır.
// Aynı modül lab-main.js (Vite sayfası) ve lab-catalog-embed.js (statik
// public/lab/datalab-gallery.html) tarafından kullanılır.

export const MANIFEST_URL = '/assets/data/lab_manifest.json';
export const LAB_PAGE_URL = '/lab.html';

export async function fetchLabManifest() {
  const res = await fetch(MANIFEST_URL);
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  const data = await res.json();
  if (!data || data.schema !== 'hpa.lab_manifest.v1' || !Array.isArray(data.entries)) {
    throw new Error('manifest şeması hpa.lab_manifest.v1 değil');
  }
  return data;
}

export function entryById(manifest, id) {
  if (!manifest) return null;
  return manifest.entries.find(e => e.id === id) || null;
}

export function entryCountText(entry) {
  if (!entry) return '';
  if (entry.status !== 'ready' || entry.count == null) return '';
  return `${entry.count} ${entry.unit}`;
}

export function entryBadge(entry) {
  if (!entry) return { cls: 'is-unknown', text: 'Bilinmiyor' };
  if (entry.status === 'hold') return { cls: 'is-hold', text: 'ASKIDA' };
  if (entry.status === 'ready') return { cls: 'is-ready', text: 'AÇIK' };
  return { cls: 'is-unknown', text: 'Bilinmiyor' };
}

// Sahneleri manifest ile eşler: sayılar yalnızca manifestten gelir.
export function applyManifestToCountSpans(root, manifest) {
  const nodes = (root || document).querySelectorAll('[data-lc-count]');
  nodes.forEach((node) => {
    const entry = entryById(manifest, node.dataset.lcCount);
    const text = entryCountText(entry);
    if (text) node.textContent = text;
    else if (entry && entry.status === 'hold') node.textContent = 'askıda';
  });
}

// Statik galeri sayfası için katalog kartları.
export function renderCatalogCards(host, manifest, { heading = 'Data Lab kataloğu' } = {}) {
  if (!host) return;
  host.innerHTML = '';

  const title = document.createElement('h2');
  title.className = 'dlg-title';
  title.textContent = heading;
  host.appendChild(title);

  if (!manifest) {
    renderStatus(host, { state: 'error', label: 'Katalog manifesti yüklenemedi', retry: () => loadCatalogCards(host) });
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'dlg-grid';
  grid.setAttribute('role', 'list');

  manifest.entries.forEach((entry, i) => {
    const badge = entryBadge(entry);
    const card = document.createElement('a');
    card.className = `dlg-card ${badge.cls}`;
    card.setAttribute('role', 'listitem');
    card.href = entry.status === 'hold' ? LAB_PAGE_URL : `${LAB_PAGE_URL}#${entry.id}`;
    if (entry.status === 'hold') card.setAttribute('aria-disabled', 'true');

    const num = document.createElement('span');
    num.className = 'dlg-num';
    num.textContent = String(i + 1).padStart(2, '0');
    card.appendChild(num);

    const body = document.createElement('span');
    body.className = 'dlg-body';

    const name = document.createElement('span');
    name.className = 'dlg-name';
    name.textContent = entry.label;
    body.appendChild(name);

    const meta = document.createElement('span');
    meta.className = 'dlg-meta';
    meta.textContent = entry.status === 'hold'
      ? (entry.hold_reason || 'Doğrulanmış veri yayında değil')
      : entryCountText(entry);
    body.appendChild(meta);

    card.appendChild(body);

    const tag = document.createElement('span');
    tag.className = `dlg-badge ${badge.cls}`;
    tag.textContent = badge.text;
    card.appendChild(tag);

    grid.appendChild(card);
  });

  host.appendChild(grid);

  const foot = document.createElement('p');
  foot.className = 'dlg-foot';
  foot.textContent = 'Kaynaklar: public/assets/data gerçek veri manifestleri · hpa.lab_manifest.v1';
  host.appendChild(foot);
}

export async function loadCatalogCards(host, opts) {
  if (!host) return;
  renderStatus(host, { state: 'loading', label: 'Katalog yükleniyor' });
  try {
    const manifest = await fetchLabManifest();
    renderCatalogCards(host, manifest, opts);
  } catch (err) {
    renderStatus(host, {
      state: 'error',
      label: 'Katalog manifesti yüklenemedi',
      detail: err && err.message ? String(err.message) : '',
      retry: () => loadCatalogCards(host, opts),
    });
  }
}
