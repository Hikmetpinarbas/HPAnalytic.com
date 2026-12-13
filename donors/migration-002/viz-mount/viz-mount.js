import { mountStatus, clearStatus } from '../status-system/status-system.js';

// Mount adaptörü: yeni arayüz ile eski grafik motorları arasındaki minimum sözleşme.
// - Her mount noktası bir kez init edilir (idempotent).
// - Motorların hesaplama mantığı değiştirilmez; yalnızca UI durumları sarılır.
// - Hata durumunda panel eski içeriğini korur ve yeniden deneme sunar.

export function mountViz({ containerId, init, loadingLabel, holdWhen }) {
  const container = document.getElementById(containerId);
  if (!container) return Promise.resolve(false);

  if (container.dataset.vizMounted === 'true') return Promise.resolve(true);
  if (container.dataset.vizPending === 'true') return Promise.resolve(false);
  container.dataset.vizPending = 'true';

  mountStatus(container, { state: 'loading', label: loadingLabel });

  return Promise.resolve()
    .then(() => init(container))
    .then((result) => {
      container.dataset.vizMounted = 'true';
      container.dataset.vizPending = 'false';
      const hold = typeof holdWhen === 'function' ? holdWhen(result, container) : false;
      if (hold) {
        mountStatus(container, { state: 'hold', label: 'Bu bölüm için doğrulanmış veri henüz yayında değil' });
      } else {
        clearStatus(container);
      }
      return true;
    })
    .catch((err) => {
      container.dataset.vizPending = 'false';
      mountStatus(container, {
        state: 'error',
        label: 'Grafik yüklenemedi',
        detail: err && err.message ? String(err.message) : 'Bilinmeyen hata',
        retry: () => {
          container.dataset.vizMounted = 'false';
          mountViz({ containerId, init, loadingLabel, holdWhen });
        },
      });
      return false;
    });
}

export function isMounted(containerId) {
  const el = document.getElementById(containerId);
  return !!(el && el.dataset.vizMounted === 'true');
}
