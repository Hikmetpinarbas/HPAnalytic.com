// HPA: hub-europe — 3 UEFA kupası, Türk takımları vurgulu
(function() {
  const CUPS = [
    { slug: 'champions-league', short: 'CL', name: 'Şampiyonlar Ligi', accent: 'green' },
    { slug: 'europa-league',    short: 'EL', name: 'Europa League',     accent: 'orange' },
    { slug: 'conference-league',short: 'UCL', name: 'Conference League', accent: 'green' },
  ];
  const TR_TEAMS = [
    'amed', 'amed sfk', 'istanbul başakşehir', 'gaziantep', 'konyaspor',
    'galatasaray', 'fenerbah', 'beşiktaş', 'besiktas',
    'trabzonspor', 'başakşehir', 'basaksehir',
    'samsunspor', 'konyaspor', 'antalyaspor',
    'kasımpaşa', 'kasimpasa', 'göztepe', 'goztepe',
    'kayserispor', 'rizespor'
  ];

  function isTr(name) {
    const l = (name || '').toLowerCase();
    return TR_TEAMS.some(t => l.includes(t));
  }

  async function load(slug) {
    try {
      const r = await fetch(`/assets/data/hub/${slug}.json`, { cache: 'no-cache' });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  function seasonLabel(y) {
    const s = String(y || 2024).slice(2);
    return `'${s}/${String(Number(s) + 1).padStart(2, '0')}`;
  }

  function panel(cup, data) {
    const table = data.table || [];
    const trTeams = table.filter(r => isTr(r.team));
    const top = table.slice(0, 4);
    // Birleşim: Türkler her zaman görünsün + ilk 4
    const seen = new Set();
    const combined = [];
    trTeams.forEach(r => { if (!seen.has(r.team)) { combined.push({ ...r, isTr: true }); seen.add(r.team); } });
    top.forEach(r => { if (!seen.has(r.team)) { combined.push({ ...r, isTr: false }); seen.add(r.team); } });

    const rowsHtml = combined.map(r => `
      <div class="hpa-eu-row${r.isTr ? ' is-tr' : ''}">
        <span class="hpa-eu-rank">${r.rank || '-'}</span>
        <span class="hpa-eu-team">${r.team || '-'}</span>
        <span class="hpa-eu-points">${r.points ?? '-'}</span>
      </div>
    `).join('');

    const trCount = trTeams.length;

    return `
      <a href="/avrupa.html#${cup.slug}" class="hpa-eu-panel" data-accent="${cup.accent}">
        <div class="hpa-eu-head">
          <span class="hpa-eu-short">${cup.short}</span>
          <span class="hpa-eu-season">${seasonLabel(data.meta?.season)}</span>
        </div>
        <h3 class="hpa-eu-name">${cup.name}</h3>
        <div class="hpa-eu-rows">${rowsHtml}</div>
        <span class="hpa-eu-cta">Fikstürü gör <span class="hpa-eu-arrow">→</span></span>
      </a>
    `;
  }

  async function run() {
    const grid = document.getElementById('hpa-europe-grid');
    if (!grid) return;
    const datas = await Promise.all(CUPS.map(c => load(c.slug)));
    const html = datas.map((d, i) => d ? panel(CUPS[i], d) : '').join('');
    grid.innerHTML = html || '<div class="hpa-eu-loading">Veri yüklenemedi</div>';

    const panels = grid.querySelectorAll('.hpa-eu-panel');
    panels.forEach(p => { p.style.opacity = '0'; p.style.transform = 'translateY(20px)'; });
    const reveal = () => {
      panels.forEach((p, i) => {
        setTimeout(() => {
          p.style.transition = 'opacity 0.7s cubic-bezier(0.22,1,0.36,1), transform 0.7s cubic-bezier(0.22,1,0.36,1)';
          p.style.opacity = '1';
          p.style.transform = 'translateY(0)';
        }, i * 100);
      });
    };
    const first = grid.querySelector('.hpa-eu-panel');
    if (first) {
      const r = first.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.9 && r.bottom > 0) reveal();
      else {
        const handler = () => {
          const rr = first.getBoundingClientRect();
          if (rr.top < window.innerHeight * 0.9 && rr.bottom > 0) {
            reveal();
            window.removeEventListener('scroll', handler);
          }
        };
        window.addEventListener('scroll', handler, { passive: true });
        setTimeout(() => { if (first.style.opacity !== '1') reveal(); }, 4000);
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
