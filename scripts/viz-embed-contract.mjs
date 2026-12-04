export const VIZ_EMBED_FIELDS = [
  'asset_id',
  'match_id',
  'source_sha256',
  'asset_sha256',
  'paragraph_id',
  'claim_id',
  'caption',
  'alt_text',
  'aspect_ratio',
  'acceptance_status',
];

const SHA256_RE = /^[0-9a-f]{64}$/i;
const ASPECT_RE = /^\d+:\d+$/;

export function parseVisualMeta(body) {
  const raw = String(body || '');
  const line = raw.split('\n').map(l => l.trim()).find(l => l.startsWith('meta:'));
  if (!line) return { found: false, meta: null, parseError: null };
  const json = line.slice('meta:'.length).trim();
  try {
    return { found: true, meta: JSON.parse(json), parseError: null };
  } catch (err) {
    return { found: true, meta: null, parseError: err.message };
  }
}

export function validateVisualMeta(meta) {
  const errors = [];
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return { ok: false, accepted: false, status: null, errors: ['meta: JSON nesnesi değil'] };
  }
  for (const field of VIZ_EMBED_FIELDS) {
    const value = meta[field];
    if (value === undefined || value === null || String(value).trim() === '') {
      errors.push(`${field}: eksik`);
      continue;
    }
    if (typeof value !== 'string') {
      errors.push(`${field}: string değil`);
      continue;
    }
    if ((field === 'source_sha256' || field === 'asset_sha256') && !SHA256_RE.test(value)) {
      errors.push(`${field}: sha256 biçimi geçersiz`);
    }
    if (field === 'aspect_ratio' && !ASPECT_RE.test(value)) {
      errors.push(`${field}: "W:H" bekleniyor`);
    }
  }
  const status = typeof meta.acceptance_status === 'string' ? meta.acceptance_status.trim() : null;
  const accepted = errors.length === 0 && status === 'accepted';
  if (errors.length === 0 && !accepted) {
    errors.push(`acceptance_status: "${status}" kabul edilmedi (beklenen: "accepted")`);
  }
  return { ok: errors.length === 0, accepted, status, errors };
}

export function isVisualAccepted(meta) {
  return validateVisualMeta(meta).accepted;
}

export function visualEmbedDataAttrs(meta) {
  const data = [];
  for (const field of VIZ_EMBED_FIELDS) {
    data.push(`data-viz-${field.replace(/_/g, '-')}="${escAttr(String(meta[field]))}"`);
  }
  return data.join(' ');
}

function escAttr(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function buildVisualFigure(type, title, note, meta) {
  const attrs = visualEmbedDataAttrs(meta);
  const ratio = String(meta.aspect_ratio).replace(':', '/');
  const caption = meta.caption ? `<figcaption class="bv-caption">${escAttr(meta.caption)}</figcaption>` : '';
  return `<figure class="blk-visual" data-visual="${escAttr(type)}" data-viz-accepted="true" ${attrs}>` +
    `<figcaption class="bv-title">${escAttr(title)}</figcaption>` +
    `<div class="bv-body" data-visual-body="${escAttr(type)}" role="img" aria-label="${escAttr(meta.alt_text)}" style="aspect-ratio:${escAttr(ratio)}"></div>` +
    caption +
    `<div class="bv-note">${escAttr(note)}</div>` +
    `</figure>`;
}

export function buildVisualBlockedComment(meta, errors) {
  const assetId = meta && typeof meta === 'object' ? String(meta.asset_id || 'bilinmiyor') : 'bilinmiyor';
  const status = meta && typeof meta === 'object' ? String(meta.acceptance_status || 'yok') : 'yok';
  return `<!-- hpa-viz-blocked: asset_id=${escAttr(assetId)} acceptance_status=${escAttr(status)} reasons="${escAttr(errors.join('; '))}" -->`;
}
