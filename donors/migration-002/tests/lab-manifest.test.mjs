import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

execFileSync(process.execPath, ['donors/migration-002/dynamic-manifest/build-lab-manifest.mjs'], { cwd: process.cwd() });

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

test('pipeline HOLD kararı manifestte korunur (manifest kaynağıyla aynı kararı verir)', () => {
  const meta = data('crystal-palace/pitch_layers_meta.json');
  const v = meta.pipeline_validation || {};
  const sourceHold = v.release === 'HOLD' || v.publication_approved === false;
  const saha = manifest.entries.find(e => e.id === 'saha');
  assert.equal(saha.status === 'hold', sourceHold, 'manifest kararı kaynak pipeline_validation ile aynı olmalı');
  if (saha.status === 'hold') {
    assert.equal(saha.count, null, 'HOLD kayıt sayı göstermez');
    assert.ok(saha.hold_reason, 'HOLD kayıt gerekçe gösterir');
  }
});

test('HOLD olmayan her kaydın kaynak dosyası mevcut', () => {
  for (const e of manifest.entries) {
    for (const s of e.sources) {
      if (e.status === 'ready') assert.equal(s.exists, true, `${e.id} kaynağı eksik: ${s.file}`);
    }
  }
});

test('HOLD kayıtlarda sayı üretilmez (uydurma yok)', () => {
  for (const e of manifest.entries) {
    if (e.status === 'hold') {
      assert.equal(e.count, null, `${e.id} HOLD durumunda count null olmalı`);
      assert.equal(e.unit, null, `${e.id} HOLD durumunda unit null olmalı`);
    }
  }
});
