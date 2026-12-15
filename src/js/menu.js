// Mega Menü
document.querySelectorAll('[data-mega]').forEach(item => {
  const btn = item.querySelector('.nav-btn');
  if (!btn) return;
  let timer;
  item.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    document.querySelectorAll('[data-mega]').forEach(i => { if (i !== item) i.classList.remove('is-open'); });
    item.classList.add('is-open');
  });
  item.addEventListener('mouseleave', () => {
    timer = setTimeout(() => item.classList.remove('is-open'), 160);
  });
  btn.addEventListener('click', (e) => { e.preventDefault(); item.classList.toggle('is-open'); });
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-mega]')) document.querySelectorAll('[data-mega]').forEach(i => i.classList.remove('is-open'));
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
  if (href === '#lab') a.dataset.i18n = 'nav_data';
  else if (href === '#journal') a.dataset.i18n = 'nav_gunluk';
  else if (href === '/hakkinda') a.dataset.i18n = 'nav_hak';
});
document.querySelectorAll('.hero-meta > span').forEach(el => {
  const t = el.textContent.trim();
  if (t.startsWith('Pas ağları') || t.startsWith('Pass networks')) el.dataset.i18n = 'hero_meta';
  else if (el.classList.contains('hero-scroll')) el.dataset.i18n = 'hero_kaydir';
});
applyI18n(currentLang);

// ═══ MOBİL MENÜ (masthead:index eventini dinler) ═══
(function initMobileDrawer() {
  function createDrawer() {
    const existing = document.querySelector('.mobile-drawer');
    if (existing) return existing;
    const drawer = document.createElement('div');
    drawer.className = 'mobile-drawer';drawer.id='hpa-mobile-drawer';drawer.setAttribute('aria-hidden','true');drawer.inert=true;
    drawer.innerHTML = `
      <div class="md-header">
        <span class="md-brand">HP<span class="a">A</span>NAL<span class="logo-y">Y</span>TIC</span>
        <button class="md-close" aria-label="Kapat">×</button>
      </div>
      <nav class="md-nav" aria-label="Site menüsü">
        <a href="/#yazilar">Yazılar</a>
        <a href="/yazi/super-lig-turk-futbolunun-veri-devrimi.html">Ligler</a>
        <a href="/yazi/avrupa-sampiyonlar-liginde-taktiksel-evrim.html">Avrupa</a>
        
        <a href="/lab/">Data Lab / Visual Lab</a>
        <a href="/lab/arsiv.html">Hazine Odası</a>
        <a href="/lab/veri-sozlugu.html">Veri Sözlüğü</a>
        <a href="/lab/manifesto.html">Manifesto</a>
      </nav>
      <div class="md-footer">
      </div>
    `;
    document.body.appendChild(drawer);
    drawer.querySelector('.md-close').addEventListener('click', closeDrawer);
    drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', closeDrawer));
    try { if (typeof applyI18n === 'function' && typeof currentLang !== 'undefined') applyI18n(currentLang); } catch(e) {}
    return drawer;
  }
  function openDrawer() {
    const d = createDrawer();
    d.classList.add('open');d.inert=false;d.setAttribute('aria-hidden','false');d.querySelector('.md-close').focus();
    document.body.style.overflow = 'hidden';
    document.body.classList.add('menu-open');
  }
  function closeDrawer() {
    const d = document.querySelector('.mobile-drawer');
    if (!d || !d.classList.contains('open')) return;d.classList.remove('open');d.inert=true;d.setAttribute('aria-hidden','true');
    document.body.style.overflow = '';
    document.body.classList.remove('menu-open');document.dispatchEvent(new CustomEvent('drawer:closed'));document.getElementById('index-btn')?.focus();
  }
  const mobileBurger = document.getElementById('mobile-burger');
  if (mobileBurger) {
    mobileBurger.addEventListener('click', () => {
      const drawer = document.querySelector('.mobile-drawer');
      if (drawer && drawer.classList.contains('open')) closeDrawer();
      else openDrawer();
    });
  }

  document.addEventListener('masthead:index', (e) => {
    if (e.detail && e.detail.open) openDrawer();
    else closeDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer();
  });
})();
