import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseVisualMeta, validateVisualMeta, isVisualAccepted, buildVisualFigure, buildVisualBlockedComment, VIZ_EMBED_FIELDS, verifyPhysicalDigests, verifyAcceptanceReceipt, renderVisualBlock, sha256Hex } from '../scripts/viz-embed-contract.mjs';

const ACCEPTED = {
  asset_id: 'viz-gs-stuttgart-passnet-001',
  match_id: 'gs-stuttgart',
  source_sha256: 'a'.repeat(64),
  asset_sha256: 'b'.repeat(64),
  paragraph_id: 'p-42',
  claim_id: 'c-17',
  caption: 'Galatasaray pas ağı, ilk yarı',
  alt_text: 'Pas ağı grafiği: daireler oyuncuları, çizgiler pas bağlantılarını gösterir',
  aspect_ratio: '16:9',
  acceptance_status: 'accepted',
};

const VISUAL_RE = /:::visual\s*\[([^\]]+)\]\s*\|\s*([^|]+?)\s*\|\s*([^\n]+?)\s*\n((?:(?!:::)[^\n]*\n)*):::?/g;

function render(md) {
  return md.replace(VISUAL_RE, (m, type, title, note, body) => {
    const parsed = parseVisualMeta(body);
    if (!parsed.found) return '<figure class="blk-visual" data-visual="legacy"></figure>';
    if (parsed.parseError) return buildVisualBlockedComment({ asset_id: 'bilinmiyor', acceptance_status: 'meta-parse-hatasi' }, ['meta JSON çözümlenemedi']);
    const verdict = validateVisualMeta(parsed.meta);
    if (!verdict.accepted) return buildVisualBlockedComment(parsed.meta, verdict.errors);
    return buildVisualFigure(type, title, note, parsed.meta);
  });
}

test('REGRESYON: çok bloklu eski makalede tüm :::visual blokları eşleşiyor', () => {
  const multi = ':::visual [a] | A | 1.\n:::\n\nmetin\n\n:::visual [b] | B | 2.\nmeta: {"x":1}\n:::\n\n:::visual [c] | C | 3.\n:::';
  const matches = [...multi.matchAll(VISUAL_RE)];
  assert.equal(matches.length, 3);
  assert.equal(parseVisualMeta(matches[0][4]).found, false);
  assert.equal(parseVisualMeta(matches[1][4]).found, true);
  assert.equal(parseVisualMeta(matches[2][4]).found, false);
});

test('sözleşme tam alan listesini tanımlıyor', () => {
  assert.deepEqual(VIZ_EMBED_FIELDS, ['asset_id', 'match_id', 'source_sha256', 'asset_sha256', 'paragraph_id', 'claim_id', 'caption', 'alt_text', 'aspect_ratio', 'acceptance_status']);
});

test('POZİTİF: kabul edilmiş görsel makaleye girer ve sözleşme alanları taşınır', () => {
  assert.equal(isVisualAccepted(ACCEPTED), true);
  const html = buildVisualFigure('pass-network', 'Pas Ağı', 'Not', ACCEPTED);
  assert.match(html, /class="blk-visual"/);
  assert.match(html, /data-visual="pass-network"/);
  assert.match(html, /data-viz-accepted="true"/);
  for (const field of VIZ_EMBED_FIELDS) {
    assert.match(html, new RegExp(`data-viz-${field.replace(/_/g, '-')}`), field);
  }
  assert.match(html, /data-viz-match-id="gs-stuttgart"/);
  assert.match(html, /data-viz-paragraph-id="p-42"/);
  assert.match(html, /data-viz-claim-id="c-17"/);
  assert.match(html, /aria-label="Pas ağı grafiği/);
  assert.match(html, /style="aspect-ratio:16\/9"/);
  assert.match(html, /<figcaption class="bv-caption">Galatasaray pas ağı, ilk yarı<\/figcaption>/);
});

test('POZİTİF: meta satırı :::visual bloğundan çözümleniyor', () => {
  const md = ':::visual [pass-network] | Pas Ağı | Not.\nmeta: ' + JSON.stringify(ACCEPTED) + '\n:::';
  const m = VISUAL_RE.exec(md);
  VISUAL_RE.lastIndex = 0;
  const parsed = parseVisualMeta(m[4]);
  assert.equal(parsed.found, true);
  assert.equal(parsed.meta.asset_id, ACCEPTED.asset_id);
  assert.equal(validateVisualMeta(parsed.meta).accepted, true);
});

test('POZİTİF: meta satırı olmayan eski :::visual bloğu değişmeden işleniyor', () => {
  const md = ':::visual [pass-network] | Pas Ağı | Not.\n:::';
  const m = VISUAL_RE.exec(md);
  VISUAL_RE.lastIndex = 0;
  assert.equal(parseVisualMeta(m[4]).found, false);
  const html = render(md);
  assert.match(html, /data-visual="legacy"/);
  assert.doesNotMatch(html, /data-viz-accepted/);
});

test('NEGATİF: acceptance_status accepted değilse görsel makaleye girmiyor', () => {
  for (const status of ['draft', 'rejected', 'review', 'ACCEPTED']) {
    const verdict = validateVisualMeta({ ...ACCEPTED, acceptance_status: status });
    assert.equal(verdict.accepted, false, status);
    const html = render(':::visual [pass-network] | T | N\nmeta: ' + JSON.stringify({ ...ACCEPTED, acceptance_status: status }) + '\n:::');
    assert.doesNotMatch(html, /blk-visual/, status);
    assert.match(html, /hpa-viz-blocked/, status);
    assert.match(html, /acceptance_status=/, status);
  }
});

test('NEGATİF: eksik alan kabulü engelliyor', () => {
  for (const field of VIZ_EMBED_FIELDS.filter(f => f !== 'acceptance_status')) {
    const broken = { ...ACCEPTED };
    delete broken[field];
    const verdict = validateVisualMeta(broken);
    assert.equal(verdict.accepted, false, field);
    assert.ok(verdict.errors.some(e => e.startsWith(field + ':')), field);
  }
});

test('NEGATİF: bozuk sha256 ve aspect_ratio kabulü engelliyor', () => {
  assert.equal(validateVisualMeta({ ...ACCEPTED, source_sha256: 'abc123' }).accepted, false);
  assert.equal(validateVisualMeta({ ...ACCEPTED, asset_sha256: 'Z'.repeat(64) }).accepted, false);
  assert.equal(validateVisualMeta({ ...ACCEPTED, aspect_ratio: '16-9' }).accepted, false);
  assert.equal(validateVisualMeta({ ...ACCEPTED, aspect_ratio: 'wide' }).accepted, false);
});

test('NEGATİF: bozuk meta JSON engelleniyor', () => {
  const parsed = parseVisualMeta('meta: {asset_id: kırık');
  assert.equal(parsed.found, true);
  assert.notEqual(parsed.parseError, null);
  const html = render(':::visual [pass-network] | T | N\nmeta: {asset_id: kırık\n:::');
  assert.doesNotMatch(html, /blk-visual/);
  assert.match(html, /hpa-viz-blocked/);
});

test('NEGATİF: engellenen görsel için HTML yorum çıktısı nedenleri taşıyor', () => {
  const comment = buildVisualBlockedComment({ asset_id: 'viz-x', acceptance_status: 'rejected' }, ['acceptance_status: "rejected" kabul edilmedi']);
  assert.match(comment, /asset_id=viz-x/);
  assert.match(comment, /acceptance_status=rejected/);
});

const REAL_SOURCE = 'kaynak veri: gs-stuttgart olay akışı v3';
const REAL_ASSET = '{"pass_network":true}';
const VERIFY_META = () => ({
  ...ACCEPTED,
  source_path: 'veri/kaynak.csv',
  asset_path: 'varlik/gorsel.json',
  source_sha256: sha256Hex(REAL_SOURCE),
  asset_sha256: sha256Hex(REAL_ASSET),
});
const VERIFY_DEPS = () => ({
  readFile: (p) => p === 'veri/kaynak.csv' ? Buffer.from(REAL_SOURCE) : p === 'varlik/gorsel.json' ? Buffer.from(REAL_ASSET) : null,
  receipts: { receipts: { [ACCEPTED.asset_id]: { acceptance_status: 'accepted', accepted_by: 'bağımsız QA', source_sha256: sha256Hex(REAL_SOURCE), asset_sha256: sha256Hex(REAL_ASSET) } } },
});

test('NEGATİF: geçerli SHA biçimi fakat yanlış dosya özeti kabulü engelliyor', () => {
  const meta = VERIFY_META();
  meta.source_sha256 = 'c'.repeat(64);
  const verdict = verifyPhysicalDigests(meta, VERIFY_DEPS().readFile);
  assert.equal(verdict.ok, false);
  assert.ok(verdict.errors.some(e => e.startsWith('source_sha256:') && e.includes('eşleşmiyor')));
  const missing = verifyPhysicalDigests({ ...VERIFY_META(), asset_path: 'varlik/yok.json' }, VERIFY_DEPS().readFile);
  assert.ok(missing.errors.some(e => e.includes('dosya bulunamadı')));
  const blocked = renderVisualBlock('pass-network', 'T', 'N', 'meta: ' + JSON.stringify(meta) + '\n', {}, VERIFY_DEPS());
  assert.doesNotMatch(blocked, /blk-visual/);
  assert.match(blocked, /hpa-viz-blocked/);
});

test('NEGATİF: accepted beyanı fakat bağımsız kabul makbuzu yok', () => {
  const meta = VERIFY_META();
  assert.equal(validateVisualMeta(meta).accepted, true);
  const noManifest = verifyAcceptanceReceipt(meta, null);
  assert.equal(noManifest.ok, false);
  assert.ok(noManifest.errors[0].includes('makbuz'));
  const missing = verifyAcceptanceReceipt(meta, { receipts: {} });
  assert.ok(missing.errors[0].includes('bağımsız makbuz yok'));
  const unsigned = { receipts: { [meta.asset_id]: { acceptance_status: 'accepted', source_sha256: meta.source_sha256, asset_sha256: meta.asset_sha256 } } };
  assert.ok(verifyAcceptanceReceipt(meta, unsigned).errors.some(e => e.includes('accepted_by')));
  const blocked = renderVisualBlock('pass-network', 'T', 'N', 'meta: ' + JSON.stringify(meta) + '\n', {}, { ...VERIFY_DEPS(), receipts: null });
  assert.doesNotMatch(blocked, /blk-visual/);
  assert.match(blocked, /hpa-viz-blocked/);
});

test('NEGATİF: yeni makalede meta bilgisi olmayan görsel yayınlanmıyor', () => {
  const blocked = renderVisualBlock('pass-network', 'Pas Ağı', 'Not.', '', { requireContract: true }, VERIFY_DEPS());
  assert.doesNotMatch(blocked, /blk-visual/);
  assert.match(blocked, /hpa-viz-blocked/);
  assert.match(blocked, /meta yok: kabul sözleşmesi zorunlu/);
  const fullChain = renderVisualBlock('pass-network', 'Pas Ağı', 'Not.', 'meta: ' + JSON.stringify(VERIFY_META()) + '\n', { requireContract: true }, VERIFY_DEPS());
  assert.match(fullChain, /blk-visual/);
  assert.match(fullChain, /data-viz-accepted="true"/);
});
