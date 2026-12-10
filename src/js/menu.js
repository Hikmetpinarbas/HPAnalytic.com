// Mega Menü
document.querySelectorAll('[data-mega]').forEach(item => {
  const btn = item.querySelector('.nav-btn');
  if (!btn) return;
  let timer;
  const setOpen = open => {
    item.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  };
  setOpen(false);
  item.addEventListener('mouseenter', () => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    clearTimeout(timer);
    document.querySelectorAll('[data-mega].is-open').forEach(other => {
      if (other === item) return;
      other.classList.remove('is-open');
      other.querySelector('.nav-btn')?.setAttribute('aria-expanded', 'false');
    });
    setOpen(true);
  });
  item.addEventListener('mouseleave', () => {
    timer = setTimeout(() => { if (!item.contains(document.activeElement)) setOpen(false); }, 160);
  });
  btn.addEventListener('click', event => { event.preventDefault(); setOpen(!item.classList.contains('is-open')); });
  item.addEventListener('focusout', event => {
    if (!item.contains(event.relatedTarget)) setOpen(false);
  });
  item.addEventListener('keydown', event => {
    if (event.key === 'Escape' && item.classList.contains('is-open')) {
      setOpen(false);
      btn.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!item.contains(event.target)) setOpen(false);
  });
});

// ── Tema ──
function setTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.style.colorScheme = t;
  try { localStorage.setItem('hpa-theme', t); } catch(e) {}
}
function currentTheme() { return document.documentElement.getAttribute('data-theme') || 'dark'; }
function toggleTheme() { setTheme(currentTheme() === 'dark' ? 'light' : 'dark'); }
const themeBtn = document.getElementById('theme-toggle');
if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

// ── Dil ──
const I18N = {
  tr: { nav_analiz:'Analiz', nav_data:'Data Lab', nav_gunluk:'Günlük', nav_hak:'Hakkımda',
        hero_meta:'Pas ağları · xG haritaları · Mekanizma raporları', hero_kaydir:'Kaydır', md_tema:'Tema Değiştir' },
  en: { nav_analiz:'Analysis', nav_data:'Data Lab', nav_gunluk:'Journal', nav_hak:'About',
        hero_meta:'Pass networks · xG maps · Mechanism reports', hero_kaydir:'Scroll', md_tema:'Toggle Theme' }
};
function applyI18n(lang) {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    const val = I18N[lang]?.[key];
    if (val) {
      const svg = el.querySelector('svg');
      if (svg && el.childNodes.length > 0) {
        el.childNodes[0].textContent = val + ' ';
      } else {
        el.textContent = val;
      }
    }
  });
  const cur = document.querySelector('.lang-current');
  const oth = document.querySelector('.lang-other');
  if (cur && oth) {
    cur.textContent = lang.toUpperCase();
    oth.textContent = lang === 'tr' ? 'EN' : 'TR';
  }
}
let currentLang = 'tr';
try { currentLang = localStorage.getItem('hpa-lang') || 'tr'; } catch(e) {}
applyI18n(currentLang);
const langBtn = document.getElementById('lang-toggle');
if (langBtn) langBtn.addEventListener('click', () => {
  currentLang = currentLang === 'tr' ? 'en' : 'tr';
  try { localStorage.setItem('hpa-lang', currentLang); } catch(e) {}
  applyI18n(currentLang);
});

// ── i18n tag'leme ──
document.querySelectorAll('.nav-main .nav-btn').forEach(b => b.dataset.i18n = 'nav_analiz');
document.querySelectorAll('.nav-main .nav-link').forEach(a => {
  const href = a.getAttribute('href');
  if (href === '/lab.html') a.dataset.i18n = 'nav_data';
  else if (href === '#journal') a.dataset.i18n = 'nav_gunluk';
  else if (href === '/hakkinda') a.dataset.i18n = 'nav_hak';
});
document.querySelectorAll('.hero-meta > span').forEach(el => {
  const t = el.textContent.trim();
  if (t.startsWith('Pas ağları') || t.startsWith('Pass networks')) el.dataset.i18n = 'hero_meta';
  else if (el.classList.contains('hero-scroll')) el.dataset.i18n = 'hero_kaydir';
});
applyI18n(currentLang);

// Both page templates use the existing drawer styles and one modal menu.
const trigger = document.querySelector('#index-btn, #mobile-burger');
if (trigger && !document.getElementById('site-menu')) {
  const drawer = document.createElement('dialog');
  drawer.id = 'site-menu';
  drawer.className = 'mobile-drawer site-menu';
  drawer.setAttribute('aria-labelledby', 'site-menu-label');
  drawer.innerHTML = `
    <div class="md-header">
      <h2 class="md-brand" id="site-menu-label">Menü</h2>
      <form method="dialog">
        <button type="submit" class="md-close" aria-label="Menüyü kapat" autofocus>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </form>
    </div>
    <nav class="md-nav" aria-label="Site gezinmesi">
      <a href="/">Ana Sayfa</a>
      <details>
        <summary>Yazılar</summary>
        <a href="/#explore-latest">Son Yazılar</a>
        <a href="/#series">Seriler</a>
        <a href="/#women">Kadınlar</a>
      </details>
      <details>
        <summary>Veri ve belgeler</summary>
        <a href="/lab.html">Data Lab</a>
        <a href="/lab/dokumanlar.html">Hazine Odası</a>
      </details>
    </nav>
    <div class="md-footer"><button type="button" class="md-theme" data-i18n="md_tema">Tema Değiştir</button></div>`;
  document.body.append(drawer);
  trigger.setAttribute('aria-controls', drawer.id);
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');

  drawer.querySelectorAll('a').forEach(link => {
    if (!link.hash && new URL(link.href).pathname === location.pathname) link.setAttribute('aria-current', 'page');
  });
  trigger.addEventListener('click', () => {
    if (drawer.open) return;
    drawer.showModal();
    trigger.setAttribute('aria-expanded', 'true');
  });
  drawer.addEventListener('close', () => {
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  });
  drawer.addEventListener('click', event => {
    if (event.target.closest('a')) drawer.close();
    else if (event.target === drawer) {
      const rect = drawer.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) drawer.close();
    }
  });
  drawer.querySelector('.md-theme').addEventListener('click', toggleTheme);
  applyI18n(currentLang);
}
