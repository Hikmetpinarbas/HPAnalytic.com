import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal DOM saplama: viz-mount'ın idempotency ve durum davranışını
// tarayıcı olmadan doğrular.
function fakeHost(id) {
  const host = {
    id,
    dataset: {},
    children: [],
    appended: [],
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
    removeAttribute() {},
    addEventListener() {},
    querySelectorAll() { return []; },
    appendChild(child) { host.appended.push(child); },
  };
  return host;
}

const hosts = new Map();
globalThis.document = {
  getElementById(id) { return hosts.get(id) || null; },
  createElement(tag) {
    return {
      tagName: tag,
      children: [],
      dataset: {},
      style: {},
      textContent: '',
      className: '',
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute() {},
      removeAttribute() {},
      addEventListener() {},
      querySelectorAll() { return []; },
      appendChild(c) { this.children.push(c); },
      remove() {},
    };
  },
};

const { mountViz, isMounted } = await import('../viz-mount/viz-mount.js');

test('mountViz yalnızca bir kez init eder (idempotent)', async () => {
  hosts.set('m1', fakeHost('m1'));
  let inits = 0;
  const p1 = mountViz({ containerId: 'm1', init: () => { inits++; } });
  const p2 = mountViz({ containerId: 'm1', init: () => { inits++; } });
  await Promise.all([p1, p2]);
  assert.equal(inits, 1);
  assert.equal(isMounted('m1'), true);
});

test('mountViz olmayan konteynerde sessizce false döner', async () => {
  const r = await mountViz({ containerId: 'yok', init: () => {} });
  assert.equal(r, false);
});

test('hata durumunda retry sunulur ve mount tekrar denenebilir', async () => {
  hosts.set('m2', fakeHost('m2'));
  let attempt = 0;
  const first = await mountViz({
    containerId: 'm2',
    init: () => { attempt++; if (attempt === 1) throw new Error('ağ hatası'); },
  });
  assert.equal(first, false);
  const status = hosts.get('m2').appended.at(-1);
  assert.ok(status, 'hata kutusu eklenmiş olmalı');
  const retryBtn = status.children.find(c => c.className === 'hpa-status-retry');
  assert.ok(retryBtn, 'retry düğmesi olmalı');
  assert.equal(isMounted('m2'), false);
  const second = await mountViz({ containerId: 'm2', init: () => {} });
  assert.equal(second, true);
  assert.equal(isMounted('m2'), true);
});

test('holdWhen true dönerse panel HOLD durumuna geçer', async () => {
  hosts.set('m3', fakeHost('m3'));
  await mountViz({ containerId: 'm3', init: () => 'veri', holdWhen: () => true });
  const status = hosts.get('m3').appended.at(-1);
  assert.equal(status.className.includes('hpa-status--hold'), true);
  assert.equal(isMounted('m3'), true);
});
