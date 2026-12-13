// HPAnalytic ortak asenkron durum sistemi.
// Ürün sözleşmesi: her grafik mount noktası ve katalog yüklemesi
// yalnızca dört durumdan birinde olabilir: loading, ready, error, hold.
// HOLD: veri bilinçli olarak yayınlanmadı / doğrulanmadı — hata değildir.

export const STATUS_STATES = ['loading', 'ready', 'error', 'hold'];

export const STATUS_LABELS = {
  loading: 'Yükleniyor',
  ready: '',
  error: 'Yüklenemedi',
  hold: 'Askıda',
};

const STATE_CLASS = {
  loading: 'hpa-status--loading',
  ready: 'hpa-status--ready',
  error: 'hpa-status--error',
  hold: 'hpa-status--hold',
};

// Saf sözleşme: DOM'a dokunmadan payload → görünüm kararını üretir.
export function resolveStatusView(payload) {
  const p = payload && typeof payload === 'object' ? payload : { state: payload };
  const state = STATUS_STATES.includes(p.state) ? p.state : 'loading';
  const retry = typeof p.retry === 'function' ? p.retry : null;
  return {
    state,
    cls: STATE_CLASS[state],
    role: state === 'error' ? 'alert' : 'status',
    ariaLive: state === 'loading' ? 'off' : 'polite',
    label: p.label || STATUS_LABELS[state],
    detail: p.detail || null,
    retry,
  };
}

function normalize(payload) {
  if (typeof payload === 'string') return { state: payload };
  return payload || {};
}

export function renderStatus(host, payload) {
  if (!host) return null;
  const view = resolveStatusView(normalize(payload));
  const box = document.createElement('div');
  box.className = `hpa-status ${view.cls}`;
  box.dataset.state = view.state;
  box.setAttribute('role', view.role);
  box.setAttribute('aria-live', view.ariaLive);

  if (view.state === 'ready') {
    host.querySelectorAll('.hpa-status').forEach(el => el.remove());
    return null;
  }

  const icon = document.createElement('span');
  icon.className = 'hpa-status-icon';
  icon.setAttribute('aria-hidden', 'true');
  box.appendChild(icon);

  const text = document.createElement('span');
  text.className = 'hpa-status-text';
  text.textContent = view.label;
  box.appendChild(text);

  if (view.detail) {
    const d = document.createElement('span');
    d.className = 'hpa-status-detail';
    d.textContent = view.detail;
    box.appendChild(d);
  }

  if (view.retry) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hpa-status-retry';
    btn.textContent = 'Yeniden dene';
    btn.addEventListener('click', () => { box.remove(); view.retry(); });
    box.appendChild(btn);
  }

  host.querySelectorAll('.hpa-status').forEach(el => el.remove());
  host.appendChild(box);
  return box;
}

export function mountStatus(host, payload) {
  return renderStatus(host, payload);
}

export function clearStatus(host) {
  if (!host) return;
  host.querySelectorAll('.hpa-status').forEach(el => el.remove());
}
