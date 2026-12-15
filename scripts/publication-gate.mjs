// HPAnalytic publication eligibility contract (hpa.publication_eligibility.v1).
//
// Default is DENY. A Markdown article becomes a public page only when ALL hold:
//   1. it has front matter and a valid slug;
//   2. content/yayin-defteri.json has an entry for exactly that slug and file;
//   3. the file's SHA-256 equals the approved hash in that entry;
//   4. no draft / review / lock marker is present (name, front matter or body).
// A ledger entry that cannot be honoured (file missing, changed, or marked as a
// draft) is a hard build error, so an approved page can never silently vanish
// and an unapproved edit can never silently go live.
//
// Staging mode (HPA_PUBLICATION_MODE=staging) additionally reads
// content/yayin-defteri.staging.json. Only there are STAGING_PREVIEW entries
// honoured, and draft markers become warnings. Production refuses such entries.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const GATE_SCHEMA = 'hpa.publication_eligibility.v1';
export const LEDGER_SCHEMA = 'hpa.publication_ledger.v1';
export const LEDGER_FILE = 'content/yayin-defteri.json';
export const STAGING_LEDGER_FILE = 'content/yayin-defteri.staging.json';
const BASES = new Set(['LIVE_BASELINE', 'HUMAN_APPROVAL', 'STAGING_PREVIEW']);
const OK_STATUS = new Set(['approved', 'published', 'yayinda', 'yayında']);
const NAME_MARKER = /(?:^|[-_.])(draft|taslak|llm)(?=[-_.]|$)/i;
const BODY_MARKERS = [
  ['REVIEW_REQUIRED', /REVIEW_REQUIRED/],
  ['PUBLICATION_AUTHORIZED_FALSE', /publication_authorized\s*[:=]\s*(false|False|"false")/],
  ['YAYIN_YETKISI_YOK', /Yayın yetkisi\s*:\s*(False|false|yok|Yok)/],
  ['YAYINLANAMAZ', /yayınlanamaz/i],
  ['HOLD', /\bHOLD\b/],
];

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');

/** Same front-matter grammar as scripts/build-yazi.mjs. */
export function parseArticle(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/);
  if (!m) return null;
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
  }
  return { meta, body: m[2] };
}

function fail(code, detail) {
  const e = new Error(`${code}${detail ? ': ' + detail : ''}`);
  e.code = code;
  throw e;
}

export function validateLedger(ledger, { mode = 'production', origin = LEDGER_FILE } = {}) {
  if (!ledger || ledger.schema !== LEDGER_SCHEMA || !Array.isArray(ledger.entries)) fail('LEDGER_SCHEMA_INVALID', origin);
  const seen = new Set();
  for (const e of ledger.entries) {
    const where = `${origin}:${e?.slug}`;
    if (!e || !/^[a-z0-9-]+$/.test(e.slug || '')) fail('LEDGER_ENTRY_SLUG_INVALID', where);
    if (!e.source || e.source.includes('/') || !e.source.endsWith('.md')) fail('LEDGER_ENTRY_SOURCE_INVALID', where);
    if (!/^[0-9a-f]{64}$/.test(e.source_sha256 || '')) fail('LEDGER_ENTRY_HASH_INVALID', where);
    if (!BASES.has(e.basis)) fail('LEDGER_ENTRY_BASIS_INVALID', where);
    if (e.basis === 'STAGING_PREVIEW' && mode !== 'staging') fail('STAGING_ENTRY_IN_PRODUCTION', where);
    if (e.basis === 'HUMAN_APPROVAL' && (!e.approved_by || !e.approved_at)) fail('LEDGER_APPROVAL_INCOMPLETE', where);
    if (seen.has(e.slug)) fail('LEDGER_DUPLICATE_SLUG', where);
    seen.add(e.slug);
  }
  return ledger;
}

export function loadLedger(root = '.', { mode = process.env.HPA_PUBLICATION_MODE === 'staging' ? 'staging' : 'production' } = {}) {
  const read = (rel) => {
    const p = resolve(root, rel);
    if (!existsSync(p)) return null;
    try { return JSON.parse(readFileSync(p, 'utf8')); } catch { fail('LEDGER_JSON_INVALID', rel); }
  };
  const main = read(LEDGER_FILE);
  if (!main) fail('LEDGER_MISSING', LEDGER_FILE);
  validateLedger(main, { mode, origin: LEDGER_FILE });
  const entries = [...main.entries];
  if (mode === 'staging') {
    const extra = read(STAGING_LEDGER_FILE);
    if (extra) {
      validateLedger(extra, { mode, origin: STAGING_LEDGER_FILE });
      for (const e of extra.entries) {
        if (e.basis !== 'STAGING_PREVIEW') fail('STAGING_LEDGER_NON_PREVIEW_ENTRY', e.slug);
        if (entries.some((x) => x.slug === e.slug)) fail('LEDGER_DUPLICATE_SLUG', e.slug);
        entries.push(e);
      }
    }
  }
  return { mode, entries, bySlug: new Map(entries.map((e) => [e.slug, e])) };
}

/** Pure decision for one Markdown source. Never throws for content problems. */
export function evaluateArticle({ file, raw, meta, body, slug }, ledger) {
  const reasons = [];
  const warnings = [];
  if (file.startsWith('_')) reasons.push('UNDERSCORE_PREFIX');
  let parsed = meta ? { meta, body } : parseArticle(raw);
  if (!parsed) return { file, slug: null, publish: false, reasons: ['NO_FRONTMATTER'], warnings };
  slug = slug || parsed.meta.slug || file.replace(/\.md$/, '');
  if (!/^[a-z0-9-]+$/.test(slug)) reasons.push('SLUG_INVALID');
  const nameHit = file.match(NAME_MARKER) || slug.match(NAME_MARKER);
  const markers = [];
  if (nameHit) markers.push('NAME_MARKER:' + nameHit[1].toLowerCase());
  const m = parsed.meta;
  const status = (m.status || m.durum || '').trim();
  if (status && !OK_STATUS.has(status.toLowerCase())) markers.push('FRONTMATTER_STATUS:' + status);
  if (/^(true|yes|evet)$/i.test(m.draft || '')) markers.push('FRONTMATTER_DRAFT');
  if (/^false$/i.test(m.publication_authorized || '')) markers.push('FRONTMATTER_PUBLICATION_AUTHORIZED_FALSE');
  for (const [name, re] of BODY_MARKERS) if (re.test(parsed.body)) markers.push('BODY_MARKER:' + name);

  const digest = sha256(raw);
  const entry = ledger.bySlug.get(slug);
  if (!entry) reasons.push('NOT_IN_LEDGER');
  else {
    if (entry.source !== file) reasons.push('LEDGER_SOURCE_MISMATCH:' + entry.source);
    if (entry.source_sha256 !== digest) reasons.push('LEDGER_HASH_MISMATCH');
  }
  const preview = entry?.basis === 'STAGING_PREVIEW' && ledger.mode === 'staging';
  if (preview) warnings.push(...markers); else reasons.push(...markers);
  return { file, slug, sha256: digest, basis: entry?.basis ?? null, publish: reasons.length === 0, reasons, warnings };
}

/** Evaluates every *.md in content/yazilar. Throws on ledger violations. */
export function evaluateDirectory(root = '.', opts = {}) {
  const ledger = loadLedger(root, opts);
  const dir = resolve(root, 'content/yazilar');
  const decisions = readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    .map((file) => evaluateArticle({ file, raw: readFileSync(join(dir, file), 'utf8') }, ledger));
  return finalize(ledger, decisions);
}

/** Cross-checks decisions against the ledger: approved pages must be produced. */
export function finalize(ledger, decisions) {
  const violations = [];
  for (const e of ledger.entries) {
    const d = decisions.find((x) => x.file === e.source);
    if (!d) violations.push(`${e.slug}: SOURCE_MISSING (${e.source})`);
    else if (!d.publish && d.slug === e.slug) violations.push(`${e.slug}: ${d.reasons.join(',')}`);
    else if (d.slug !== e.slug) violations.push(`${e.slug}: SOURCE_SLUG_CHANGED (${e.source} -> ${d.slug})`);
  }
  const report = {
    schema: GATE_SCHEMA, mode: ledger.mode,
    published: decisions.filter((d) => d.publish).map((d) => d.slug),
    blocked: decisions.filter((d) => !d.publish).map(({ file, slug, reasons }) => ({ file, slug, reasons })),
    warnings: decisions.filter((d) => d.warnings.length).map(({ file, slug, warnings }) => ({ file, slug, warnings })),
    ledger_violations: violations,
  };
  if (violations.length) {
    const e = new Error('PUBLICATION_GATE_LEDGER_VIOLATION:\n  ' + violations.join('\n  '));
    e.code = 'PUBLICATION_GATE_LEDGER_VIOLATION';
    e.report = report;
    throw e;
  }
  return { ledger, decisions, report };
}

const JUNK_RE = /\.(?:bak|bozuk|tmp|orig|old)(?:\b|[._])/i;
const WORKING_RE = /\.(?:working|pre_)\b/i;

// Fail-closed allowlist for dist/assets/data.
// Only files matching these patterns may reach production dist.
// Everything else is blocked (default-deny).
const ALLOWED_ROOT_DATA = new Set([
  'articles.json', 'matches.json', 'public-metric-dictionary.json',
  'pass_network.json', 'pass_network_receivers.json',
  'shot_map.json',
  'sl_advanced.json', 'sl_rankings.json', 'sl_teams.json',
  'carriers_rising.json', 'marquee_texts.json',
  'players.json', 'radar_data.json', 'rankings.json',
  'sl_standouts.json', 'sl_team_rankings.json',
  'spotlight.json', 'standouts.json',
  'team_highlights.json', 'teams.json', 'xt_scores.json',
  'advanced_metrics.json', 'season_hub.json',
]);
// Per-directory file allowlists (fail-closed).
// Every directory must be listed with its exact allowed files.
// Unknown files within listed directories are blocked. Subdirectories
// use slash-separated keys (e.g. 'hub/fixtures').
const ALLOWED_DIR_FILES = {
  'hub': new Set([
    'bundesliga.json', 'champions-league.json', 'conference-league.json',
    'europa-league.json', 'la-liga.json', 'ligue-1.json',
    'premier-league.json', 'serie-a.json', 'super-lig.json',
  ]),
  'hub/fixtures': new Set([
    'bundesliga.json', 'champions-league.json', 'conference-league.json',
    'europa-league.json', 'la-liga.json', 'ligue-1.json',
    'premier-league.json', 'serie-a.json', 'super-lig.json',
  ]),
  'transfermarkt': new Set([
    'basaksehir.json', 'besiktas.json', 'fenerbahce.json',
    'galatasaray.json', 'trabzonspor.json',
  ]),
  'crystal-palace': new Set([
    'pitch_layers.svg', 'pitch_layers_meta.json', 'sixteen_layers.svg',
  ]),
  'lille-gs': new Set([
    'corridor.json', 'goal_chains.json', 'match_package.json',
    'real-passes-receivers.json', 'real-passes.json', 'rhythm.json',
    'shot_map.json', 'xg_flow.json', 'xt_grid.json', 'zone.json',
  ]),
  'gs-fener': new Set([
    'pass_network_v2.json',
  ]),
  'gs-stuttgart': new Set([
    'pass_network_v2.json', 'viz_manifest.json',
    'analysis.json', 'event_locations.json', 'gk_distribution.json',
    'lab1_olay.json', 'lab2_hucum.json', 'lab3_baski.json', 'lab4_profil.json',
    'match_data.json', 'match_data_phases.json', 'match_events.json',
    'pass_network.json', 'pass_network_v3.json', 'pass_sequences.json',
    'player_stats.json', 'player_zones.json', 'players.csv',
    'season_hub.json', 'shot_timeline.json', 'stars.json',
    'teams.csv', 'verified_metrics.json', 'xg_flow.json', 'xt_grid.json',
  ]),
};

function isBlockedFile(name) {
  return JUNK_RE.test(name) || WORKING_RE.test(name);
}

/** Third gate: dist/assets/data may only contain explicitly allowed data files. */
export function enforceDistAssets(root, distDir = 'dist') {
  const base = resolve(root, distDir, 'assets/data');
  const assetsDir = resolve(root, distDir, 'assets');
  const result = { allowed: [], blocked: [], blocked_dirs: [], junk_files: [] };

  // Clean .bak sibling directories at dist/assets/ level (data.bak_* etc.)
  if (existsSync(assetsDir)) {
    for (const entry of readdirSync(assetsDir, { withFileTypes: true })) {
      if (entry.isDirectory() && JUNK_RE.test(entry.name)) {
        rmSync(join(assetsDir, entry.name), { recursive: true, force: true });
        result.blocked_dirs.push('assets/' + entry.name);
      }
    }
  }

  if (!existsSync(base)) return result;

  for (const entry of readdirSync(base, { withFileTypes: true })) {
    const name = entry.name;
    const fullPath = join(base, name);

    if (entry.isDirectory()) {
      if (name.startsWith('.')) {
        rmSync(fullPath, { recursive: true, force: true });
        result.blocked_dirs.push(name);
        continue;
      }
      if (name in ALLOWED_DIR_FILES) {
        filterMatchDir(fullPath, name, result);
        continue;
      }
      rmSync(fullPath, { recursive: true, force: true });
      result.blocked_dirs.push(name);
      continue;
    }

    if (isBlockedFile(name)) {
      rmSync(fullPath);
      result.junk_files.push(name);
      continue;
    }
    if (ALLOWED_ROOT_DATA.has(name)) {
      result.allowed.push(name);
    } else {
      rmSync(fullPath);
      result.blocked.push(name);
    }
  }
  return result;
}

function filterMatchDir(dirPath, dirName, result) {
  const allowed = ALLOWED_DIR_FILES[dirName];
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    const full = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subKey = `${dirName}/${entry.name}`;
      if (subKey in ALLOWED_DIR_FILES) {
        filterMatchDir(full, subKey, result);
      } else {
        rmSync(full, { recursive: true, force: true });
        result.blocked_dirs.push(`${dirName}/${entry.name}`);
      }
      continue;
    }
    if (isBlockedFile(entry.name)) {
      rmSync(full);
      result.junk_files.push(`${dirName}/${entry.name}`);
    } else if (allowed.has(entry.name)) {
      result.allowed.push(`${dirName}/${entry.name}`);
    } else {
      rmSync(full);
      result.blocked.push(`${dirName}/${entry.name}`);
    }
  }
}

/** Fourth gate: viz manifests must not contradict their staging sources.
 *  FAIL-CLOSED: a manifest passes ONLY when every check succeeds.
 *  Any missing link, missing file, unreadable JSON, missing field,
 *  identity mismatch, or negative authorization blocks the manifest. */
export function enforceVizAuth(root, distDir = 'dist') {
  const base = resolve(root, distDir, 'assets/data');
  const result = { checked: [], blocked: [], passed: [] };
  if (!existsSync(base)) return result;

  const block = (file, reason, detail) => {
    rmSync(join(base, file), { force: true });
    result.blocked.push(detail ? { file, reason, detail } : { file, reason });
  };

  for (const dirEntry of readdirSync(base, { withFileTypes: true })) {
    if (!dirEntry.isDirectory()) continue;
    const relFile = `${dirEntry.name}/viz_manifest.json`;
    const manifestPath = join(base, dirEntry.name, 'viz_manifest.json');
    if (!existsSync(manifestPath)) continue;

    let manifest;
    try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch (e) {
      result.checked.push(relFile);
      block(relFile, 'VIZ_MANIFEST_UNREADABLE', String(e.message || e));
      continue;
    }

    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)
        || manifest.schema !== 'hpa.viz_publication_manifest.v1') {
      result.checked.push(relFile);
      block(relFile, 'VIZ_MANIFEST_SCHEMA_INVALID', `got ${manifest?.schema}`);
      continue;
    }

    result.checked.push(relFile);

    if (manifest.publication_authorized !== true) {
      block(relFile, 'VIZ_MANIFEST_NOT_AUTHORIZED');
      continue;
    }

    if (!manifest.mirrored_from) {
      block(relFile, 'VIZ_MANIFEST_NO_SOURCE_LINK');
      continue;
    }

    const stagingPath = resolve(root, manifest.mirrored_from);
    if (!existsSync(stagingPath)) {
      block(relFile, 'VIZ_MANIFEST_SOURCE_MISSING', manifest.mirrored_from);
      continue;
    }

    let staging;
    try { staging = JSON.parse(readFileSync(stagingPath, 'utf8')); } catch (e) {
      block(relFile, 'VIZ_MANIFEST_SOURCE_UNREADABLE', `${manifest.mirrored_from}: ${e.message || e}`);
      continue;
    }

    if (!staging || typeof staging !== 'object' || Array.isArray(staging)) {
      block(relFile, 'VIZ_MANIFEST_SOURCE_SCHEMA_INVALID', `${manifest.mirrored_from}: expected JSON object`);
      continue;
    }

    if (typeof manifest.match_key !== 'string' || !manifest.match_key
        || typeof staging.match_key !== 'string' || !staging.match_key) {
      block(relFile, 'VIZ_MANIFEST_IDENTITY_MISSING',
        `manifest match_key=${manifest.match_key} staging match_key=${staging.match_key}`);
      continue;
    }

    if (manifest.match_key !== staging.match_key) {
      block(relFile, 'VIZ_MANIFEST_IDENTITY_MISMATCH',
        `manifest match_key=${manifest.match_key} staging match_key=${staging.match_key}`);
      continue;
    }

    if (staging.publication_authorized !== true) {
      block(relFile, 'VIZ_MANIFEST_STAGING_CONTRADICTION',
        `manifest says true but ${manifest.mirrored_from} says ${staging.publication_authorized}`);
      continue;
    }

    result.passed.push(relFile);
  }
  return result;
}

/** Second gate: dist/yazi may only contain article pages that passed. */
export function enforceDist(root, allowedSlugs, distDir = 'dist') {
  const dir = resolve(root, distDir, 'yazi');
  const result = { removed: [], kept: [], non_html_untouched: [], junk_removed: [] };
  if (!existsSync(dir)) return result;
  const allowed = new Set(allowedSlugs);
  for (const name of readdirSync(dir).sort()) {
    if (JUNK_RE.test(name)) { rmSync(join(dir, name)); result.junk_removed.push(name); continue; }
    if (!name.endsWith('.html')) { result.non_html_untouched.push(name); continue; }
    const slug = name.slice(0, -5);
    if (allowed.has(slug)) result.kept.push(slug);
    else { rmSync(join(dir, name)); result.removed.push(name); }
  }
  return result;
}

export function writeReport(root, name, report) {
  const dir = resolve(root, 'staging/publication-gate');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), JSON.stringify(report, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = new Set(process.argv.slice(2));
  try {
    const { report } = evaluateDirectory('.');
    if (args.has('--enforce-dist')) {
      report.dist = enforceDist('.', report.published);
      for (const f of report.dist.removed) console.log('⛔ dist/yazi/' + f + ' kaldırıldı (yayın defterinde onaylı değil)');
      console.log(`✓ Yayın kapısı (dist/yazi): ${report.dist.kept.length} sayfa onaylı, ${report.dist.removed.length} sayfa ayıklandı`);

      report.dist_assets = enforceDistAssets('.');
      for (const f of report.dist_assets.blocked) console.log('⛔ dist/assets/data/' + f + ' kaldırıldı (beyaz listede değil)');
      for (const d of report.dist_assets.blocked_dirs) console.log('⛔ dist/assets/data/' + d + '/ kaldırıldı (izin dışı dizin)');
      for (const f of report.dist_assets.junk_files) console.log('⛔ dist/assets/data/' + f + ' kaldırıldı (junk/working dosya)');
      console.log(`✓ Yayın kapısı (dist/assets/data): ${report.dist_assets.allowed.length} dosya/dizin onaylı, ${report.dist_assets.blocked.length} dosya + ${report.dist_assets.blocked_dirs.length} dizin ayıklandı`);

      report.viz_auth = enforceVizAuth('.');
      for (const b of report.viz_auth.blocked) console.log(`⛔ dist/assets/data/${b.file} kaldırıldı (${b.reason})`);
      console.log(`✓ Görsel yayın yetkisi: ${report.viz_auth.checked.length} manifest kontrol, ${report.viz_auth.blocked.length} engel, ${report.viz_auth.passed.length} geçti`);

      writeReport('.', 'last-dist.json', report);
    } else {
      console.log(JSON.stringify(report, null, 2));
    }
  } catch (e) {
    console.error('✗ ' + e.message);
    process.exitCode = 1;
  }
}
