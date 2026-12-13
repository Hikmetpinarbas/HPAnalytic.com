import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_STATES, resolveStatusView } from '../status-system/status-system.js';

test('durum sözleşmesi yalnızca dört duruma izin verir', () => {
  assert.deepEqual([...STATUS_STATES].sort(), ['error', 'hold', 'loading', 'ready']);
});

test('geçersiz payload güvenli biçimde loadinge düşer', () => {
  const view = resolveStatusView({ state: 'mystery' });
  assert.equal(view.state, 'loading');
  assert.equal(view.cls, 'hpa-status--loading');
  assert.equal(view.ariaLive, 'off');
});

test('hold durumu askıda etiketi ve proxy rengini kullanır', () => {
  const view = resolveStatusView({ state: 'hold', detail: 'pipeline HOLD' });
  assert.equal(view.label, 'Askıda');
  assert.equal(view.cls, 'hpa-status--hold');
  assert.equal(view.role, 'status');
  assert.equal(view.detail, 'pipeline HOLD');
});

test('error durumu alert rolü ve yeniden deneme taşır', () => {
  const retry = () => {};
  const view = resolveStatusView({ state: 'error', retry, detail: '500' });
  assert.equal(view.role, 'alert');
  assert.equal(view.retry, retry);
  assert.equal(view.label, 'Yüklenemedi');
});

test('ready durumu boş etiket taşır (panel içeriği görünür kalır)', () => {
  const view = resolveStatusView({ state: 'ready' });
  assert.equal(view.label, '');
  assert.equal(view.cls, 'hpa-status--ready');
});

test('string payload kısayolu çalışır', () => {
  assert.equal(resolveStatusView('hold').state, 'hold');
  assert.equal(resolveStatusView(null).state, 'loading');
});
