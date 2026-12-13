import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

execFileSync(process.execPath, ['scripts/build-lab-manifest.mjs'], { cwd: process.cwd() });

const manifest = JSON.parse(readFileSync('public/assets/data/lab_manifest.json', 'utf8'));
const data = (p) => JSON.parse(readFileSync(`public/assets/data/${p}`, 'utf8'));

test('manifest şeması hpa.lab_manifest.v1', () => {
  assert.equal(manifest.schema, 'hpa.lab_manifest.v1');
  assert.equal(manifest.entries.length, 6);
});

test('kayıtlar sabit sayıya değil gerçek veriye bağlı', () => {
  const shots = data('shot_map.json');
  const players = data('sl_advanced.json');
  const byId = Object.fromEntries(manifest.entries.map(e => [e.id, e]));
  assert.equal(byId.sut.count, shots.length, 'şut sayısı shot_map.json uzunluğu olmalı');
  assert.equal(byId.oyuncular.count, players.length, 'oyuncu sayısı sl_advanced.json uzunluğu olmalı');
  assert.equal(byId.pas.count, data('pass_network.json').links.length);
});

test('pipeline HOLD kararı manifestte korunur', () => {
  const saha = manifest.entries.find(e => e.id === 'saha');
  const meta = data('crystal-palace/pitch_layers_meta.json');
  const v = meta.pipeline_validation || {};
  const pipelineHold = v.release === 'HOLD' || v.publication_approved === false;
  assert.equal(pipelineHold, true, 'kaynak pipeline HOLD demeli (mevcut gerçeklik)');
  assert.equal(saha.status, 'hold');
  assert.equal(saha.count, null, 'HOLD kayıt sayı göstermez');
  assert.match(saha.hold_reason, /HOLD/);
});

test('HOLD olmayan her kaydın kaynak dosyası mevcut', () => {
  for (const e of manifest.entries) {
    for (const s of e.sources) {
      if (e.status === 'ready') assert.equal(s.exists, true, `${e.id} kaynağı eksik: ${s.file}`);
    }
  }
});
