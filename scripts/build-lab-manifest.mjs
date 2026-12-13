import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Grafik kataloğu manifesti: kayıtlar sabit sayılara değil, gerçek veri
// manifestlerinden üretilir. Kaynak dosya yoksa veya pipeline HOLD diyorsa
// kayıt 'hold' durumunda listelenir; hiçbir sayı uydurulmaz.

const DATA_DIR = resolve('public/assets/data');
const OUT = resolve(DATA_DIR, 'lab_manifest.json');

function readJSON(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function source(file, note) {
  const full = resolve(DATA_DIR, file);
  return { file: `/assets/data/${file}`, exists: existsSync(full), note: note || '' };
}

function entry(id, { label, sources, count, unit, pipeline }) {
  const missing = sources.filter(s => !s.exists);
  const hold = missing.length > 0 || (pipeline && pipeline.hold);
  return {
    id,
    label,
    status: hold ? 'hold' : 'ready',
    hold_reason: pipeline && pipeline.hold
      ? pipeline.reason
      : (missing.length ? `kaynak dosya yok: ${missing.map(s => s.file).join(', ')}` : null),
    count: hold ? null : count,
    unit: hold ? null : unit,
    sources,
    pipeline: pipeline || null,
  };
}

function buildEntry(id, label, file, readFn) {
  const src = source(file);
  if (!src.exists) return entry(id, { label, sources: [src] });
  try {
    const { count, unit, pipeline } = readFn(readJSON(resolve(DATA_DIR, file)));
    return entry(id, { label, sources: [src], count, unit, pipeline });
  } catch (err) {
    return entry(id, { label, sources: [src], pipeline: { hold: true, reason: `kaynak okunamadı: ${err.message}` } });
  }
}

const shotmap = buildEntry('sut', 'Şut haritası', 'shot_map.json', (d) => {
  const shots = Array.isArray(d) ? d.length : 0;
  const teams = new Set((Array.isArray(d) ? d : []).map(s => s.team).filter(Boolean));
  return {
    count: shots,
    unit: 'şut',
    pipeline: shots === 0 ? { hold: true, reason: 'şut kaydı boş' } : null,
    extra: { teams: [...teams].sort() },
  };
});

const passnet = buildEntry('pas', 'Pas ağı', 'pass_network.json', (d) => {
  const nodes = Array.isArray(d.nodes) ? d.nodes.filter(n => n.is_main).length : 0;
  const links = Array.isArray(d.links) ? d.links.length : 0;
  return {
    count: links,
    unit: 'pas bağlantısı',
    pipeline: (nodes === 0 || links === 0) ? { hold: true, reason: 'pas ağı düğüm veya bağlantı içermiyor' } : null,
    extra: { main_players: nodes },
  };
});

const lig = buildEntry('lig', 'Lig', 'sl_rankings.json', (d) => {
  const metrics = Object.keys(d || {}).length;
  return {
    count: metrics,
    unit: 'metrik',
    pipeline: metrics === 0 ? { hold: true, reason: 'lig sıralaması boş' } : null,
  };
});

const oyuncular = buildEntry('oyuncular', 'Oyuncular', 'sl_advanced.json', (d) => {
  const rows = Array.isArray(d) ? d.length : 0;
  const teams = new Set((Array.isArray(d) ? d : []).map(r => r.team).filter(Boolean));
  return {
    count: rows,
    unit: 'oyuncu',
    pipeline: rows === 0 ? { hold: true, reason: 'oyuncu tablosu boş' } : null,
    extra: { teams: teams.size },
  };
});

const kars = buildEntry('kars', 'Karşılaştırma', 'sl_advanced.json', (d) => {
  const rows = Array.isArray(d) ? d.length : 0;
  return {
    count: rows,
    unit: 'aday oyuncu',
    pipeline: rows < 2 ? { hold: true, reason: 'karşılaştırma için en az iki oyuncu gerekli' } : null,
  };
});

const saha = buildEntry('saha', 'Saha katmanları', 'crystal-palace/pitch_layers_meta.json', (d) => {
  const v = d.pipeline_validation || {};
  const layers = Array.isArray(d.layers_available) ? d.layers_available.length : 0;
  const hold = v.release === 'HOLD' || v.publication_approved === false;
  return {
    count: layers,
    unit: 'saha katmanı',
    pipeline: hold
      ? { hold: true, reason: `pipeline kararı: ${v.release || 'HOLD'} (publication_approved=false)` }
      : null,
    extra: { validation_source: v.source || null },
  };
});

const manifest = {
  schema: 'hpa.lab_manifest.v1',
  generatedFrom: 'public/assets/data gerçek veri dosyaları',
  entries: [shotmap, passnet, lig, oyuncular, kars, saha],
};

writeFileSync(OUT, JSON.stringify(manifest, null, 2) + '\n');
const holds = manifest.entries.filter(e => e.status === 'hold').map(e => e.id);
console.log(`OK lab_manifest.json · ${manifest.entries.length} kayıt${holds.length ? ' · HOLD: ' + holds.join(', ') : ''}`);
