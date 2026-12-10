import { gsap } from 'gsap';

function fuzzy(q, t) {
  q = q.toLowerCase(); t = t.toLowerCase();
  if (!q) return true;
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) if (t[i] === q[qi]) qi++;
  return qi === q.length;
}

export function initPalette() {
  const overlay = document.getElementById('cmd-overlay');
  const input   = document.getElementById('cmd-input');
  const list    = document.getElementById('cmd-list');
  const count   = document.getElementById('cmd-count');
  const openBtn = document.getElementById('cmd-open');
  if (!(overlay instanceof HTMLDialogElement) || !input || !list || !count) return;

  const entries = [
    ...[...document.querySelectorAll('#explore-latest .explore-card')].map(card => ({
      label: card.querySelector('.ec-title')?.textContent.trim() || card.textContent.trim(),
      url: card.getAttribute('href'),
      hint: 'Yazı',
    })),
    { label: 'Son Yazılar', url: '#explore-latest', hint: 'Bölüm' },
    { label: 'Seriler', url: '#series', hint: 'Bölüm' },
    { label: 'Kadınlar', url: '#women', hint: 'Bölüm' },
    { label: 'Data Lab', url: '/lab.html', hint: 'Sayfa' },
    { label: 'Hazine Odası', url: '/lab/dokumanlar.html', hint: 'Sayfa' },
  ];
  let active = 0;

  function render() {
    const items = entries.filter(item => fuzzy(input.value.trim(), item.label + ' ' + item.hint));
    active = 0;
    list.replaceChildren(...items.map((item, i) => {
      const link = document.createElement('a');
      link.className = i === 0 ? 'cmd-item active' : 'cmd-item';
      link.href = item.url;
      const label = document.createElement('span');
      label.className = 'cn';
      label.textContent = item.label;
      const hint = document.createElement('span');
      hint.className = 'ch';
      hint.textContent = item.hint;
      link.append(label, hint);
      link.addEventListener('click', () => overlay.close());
      link.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') highlight(i);
      });
      return link;
    }));
    if (!items.length) list.textContent = 'Sonuç yok';
    count.textContent = items.length + ' sonuç';
  }

  function highlight(i) {
    active = i;
    for (const [index, link] of Array.from(list.children).entries()) {
      link.classList.toggle('active', index === active);
    }
  }

  function open() {
    if (document.querySelector('dialog[open]')) return;
    input.value = '';
    render();
    overlay.showModal();
    openBtn?.setAttribute('aria-expanded', 'true');
  }

  openBtn?.addEventListener('click', open);
  overlay.addEventListener('close', () => {
    openBtn?.setAttribute('aria-expanded', 'false');
    openBtn?.focus({ preventScroll: true });
  });
  overlay.addEventListener('click', event => { if (event.target === overlay) overlay.close(); });
  overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      overlay.close();
    }
  });
  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    const size = list.children.length;
    if (!size) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      list.children[active].click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      highlight((active + (event.key === 'ArrowDown' ? 1 : -1) + size) % size);
      list.children[active].scrollIntoView({ block: 'nearest' });
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (overlay.open) overlay.close();
      else open();
    }
  });
}

export function initSectionIndicator() {
  const indicator = document.getElementById('section-indicator');
  if (!indicator) return;
  const links = indicator.querySelectorAll('a');
  const sections = [...links].map(a => document.getElementById(a.dataset.sec)).filter(Boolean);

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        links.forEach(l => l.classList.toggle('on', l.dataset.sec === e.target.id));
      }
    });
  }, { threshold: 0.4, rootMargin: '-20% 0px -20% 0px' });

  sections.forEach(s => obs.observe(s));
  links.forEach(l => l.addEventListener('click', (e) => {
    e.preventDefault();
    const el = document.getElementById(l.dataset.sec);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }));
}

export function initScrollProgress() {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;
  let rafId = null;
  window.addEventListener('scroll', () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const p = h > 0 ? (window.scrollY / h) * 100 : 0;
      bar.style.width = p + '%';
      rafId = null;
    });
  }, { passive: true });
}
