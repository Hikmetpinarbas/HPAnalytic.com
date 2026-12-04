import { createHash } from 'node:crypto';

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

export const VIZ_VERIFY_FIELDS = ['source_path', 'asset_path'];

export function sha256Hex(content) {
  return createHash('sha256').update(content).digest('hex');
}

export function verifyPhysicalDigests(meta, readFile) {
  const errors = [];
  const read = typeof readFile === 'function' ? readFile : () => null;
  for (const field of VIZ_VERIFY_FIELDS) {
    const path = meta && typeof meta === 'object' ? meta[field] : null;
    if (typeof path !== 'string' || !path.trim()) {
      errors.push(`${field}: fiziksel doğrulama için gerekli`);
      continue;
    }
    const content = read(path);
    if (content === null || content === undefined) {
      errors.push(`${field}: dosya bulunamadı (${path})`);
      continue;
    }
    const digestField = field === 'source_path' ? 'source_sha256' : 'asset_sha256';
    const declared = String(meta[digestField] || '').toLowerCase();
    const actual = sha256Hex(content);
    if (actual !== declared) {
      errors.push(`${digestField}: dosya özeti eşleşmiyor (${path} → ${actual.slice(0, 12)}…)`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function verifyAcceptanceReceipt(meta, receipts) {
  const errors = [];
  const assetId = meta && typeof meta === 'object' ? String(meta.asset_id || '') : '';
  const map = receipts && typeof receipts === 'object' ? (receipts.receipts || receipts) : null;
  if (!map || typeof map !== 'object') {
    return { ok: false, receipt: null, errors: ['kabul makbuzu: makbuz kaydı bulunamadı'] };
  }
  const receipt = map[assetId];
  if (!receipt || typeof receipt !== 'object') {
    return { ok: false, receipt: null, errors: [`kabul makbuzu: ${assetId || '?'} için bağımsız makbuz yok`] };
  }
  if (receipt.acceptance_status !== 'accepted') {
    errors.push(`kabul makbuzu: acceptance_status "${receipt.acceptance_status ?? 'yok'}" (beklenen: "accepted")`);
  }
  if (typeof receipt.accepted_by !== 'string' || !receipt.accepted_by.trim()) {
    errors.push('kabul makbuzu: accepted_by (bağımsız onaylayıcı) yok');
  }
  if (String(receipt.source_sha256 || '').toLowerCase() !== String(meta.source_sha256 || '').toLowerCase()) {
    errors.push('kabul makbuzu: source_sha256 beyanıyla uyuşmuyor');
  }
  if (String(receipt.asset_sha256 || '').toLowerCase() !== String(meta.asset_sha256 || '').toLowerCase()) {
    errors.push('kabul makbuzu: asset_sha256 beyanıyla uyuşmuyor');
  }
  return { ok: errors.length === 0, receipt, errors };
}

function legacyVisualFigure(type, title, note) {
  return `<figure class="blk-visual" data-visual="${escAttr(type)}"><figcaption class="bv-title">${escAttr(title)}</figcaption><div class="bv-body" data-visual-body="${escAttr(type)}"></div><div class="bv-note">${escAttr(note)}</div></figure>`;
}

export function renderVisualBlock(type, title, note, body, opts = {}, deps = {}) {
  const parsed = parseVisualMeta(body);
  if (!parsed.found) {
    if (opts.requireContract) {
      console.warn('⚠ Kabul sözleşmesi zorunlu ama meta yok, görsel makaleye alınmadı: ' + type);
      return buildVisualBlockedComment({ asset_id: 'bilinmiyor', acceptance_status: 'yok' }, ['meta yok: kabul sözleşmesi zorunlu']);
    }
    return legacyVisualFigure(type, title, note);
  }
  if (parsed.parseError) {
    console.warn('⚠ Görsel meta JSON hatası, makaleye alınmadı: ' + type + ' (' + parsed.parseError + ')');
    return buildVisualBlockedComment({ asset_id: 'bilinmiyor', acceptance_status: 'meta-parse-hatasi' }, ['meta JSON çözümlenemedi: ' + parsed.parseError]);
  }
  const schema = validateVisualMeta(parsed.meta);
  if (!schema.accepted) {
    console.warn('⚠ Kabul edilmemiş/geçersiz görsel makaleye alınmadı: ' + (parsed.meta.asset_id || '?') + ' (' + schema.errors.join('; ') + ')');
    return buildVisualBlockedComment(parsed.meta, schema.errors);
  }
  const physical = verifyPhysicalDigests(parsed.meta, deps.readFile);
  if (!physical.ok) {
    console.warn('⚠ Fiziksel özet doğrulaması başarısız, görsel makaleye alınmadı: ' + parsed.meta.asset_id + ' (' + physical.errors.join('; ') + ')');
    return buildVisualBlockedComment(parsed.meta, physical.errors);
  }
  const receipt = verifyAcceptanceReceipt(parsed.meta, deps.receipts);
  if (!receipt.ok) {
    console.warn('⚠ Bağımsız kabul makbuzu doğrulanamadı, görsel makaleye alınmadı: ' + parsed.meta.asset_id + ' (' + receipt.errors.join('; ') + ')');
    return buildVisualBlockedComment(parsed.meta, receipt.errors);
  }
  return buildVisualFigure(type, title, note, parsed.meta);
}
