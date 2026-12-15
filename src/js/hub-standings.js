// HPA: hub-standings — Top 5 lig canlı standings
(function() {
  const LEAGUES = [
    { slug: 'premier-league', country: 'ENG', name: 'Premier League' },
    { slug: 'la-liga',        country: 'ESP', name: 'La Liga' },
    { slug: 'serie-a',        country: 'ITA', name: 'Serie A' },
    { slug: 'bundesliga',     country: 'GER', name: 'Bundesliga' },
    { slug: 'ligue-1',        country: 'FRA', name: 'Ligue 1' },
  ];
  const TR_NAMES = [
    'galatasaray','fenerbah','fenerbahçe','beşiktaş','besiktas',
    'trabzonspor','başakşehir','basaksehir','samsunspor',
    'konyaspor','antalyaspor','kasımpaşa','kasimpasa',
    'kayserispor','rizespor','göztepe','goztepe','eyüpspor',
    'eyupspor','hatayspor','bodrum','kocaelispor','gaziantep',
    'adana demir','sivasspor','alanyaspor'
  ];

  function isTr(name) {
    const l = (name || '').toLowerCase();
    return TR_NAMES.some(t => l.includes(t));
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

  function panel(meta, data) {
    const rows = (data.table || []).slice(0, 3);
    const rowsHtml = rows.map(r => `
      <div class="hpa-st-row">
        <span class="hpa-st-rank">${r.rank || '-'}</span>
        <span class="hpa-st-team${isTr(r.team) ? ' is-tr' : ''}">${r.team || '-'}</span>
        <span class="hpa-st-points">${r.points ?? '-'}</span>
      </div>
    `).join('');
    return `
      <a href="/lig.html#${meta.slug}" class="hpa-st-panel" aria-label="${meta.name} puan durumu">
        <div class="hpa-st-head">
          <span class="hpa-st-country">${meta.country}</span>
          <span class="hpa-st-season">${seasonLabel(data.meta?.season)}</span>
        </div>
        <h3 class="hpa-st-name">${meta.name}</h3>
        <div class="hpa-st-rows">${rowsHtml || '<div class="hpa-st-loading">Veri yok</div>'}</div>
        <span class="hpa-st-cta">Tümünü gör <span class="hpa-st-arrow">→</span></span>
      </a>
    `;
  }

  async function run() {
    const grid = document.getElementById('hpa-standings-grid');
    if (!grid) return;
    const datas = await Promise.all(LEAGUES.map(l => load(l.slug)));
    const html = datas.map((d, i) => d ? panel(LEAGUES[i], d) : '').join('');
    grid.innerHTML = html || '<div class="hpa-st-loading">Veri yüklenemedi</div>';

    // Scroll reveal: panel sırayla fade + slide
    const panels = grid.querySelectorAll('.hpa-st-panel');
    panels.forEach((p, i) => {
      p.style.opacity = '0';
      p.style.transform = 'translateY(20px)';
    });
    const reveal = () => {
      panels.forEach((p, i) => {
        setTimeout(() => {
          p.style.transition = 'opacity 0.7s cubic-bezier(0.22,1,0.36,1), transform 0.7s cubic-bezier(0.22,1,0.36,1)';
          p.style.opacity = '1';
          p.style.transform = 'translateY(0)';
        }, i * 90);
      });
    };
    const first = grid.querySelector('.hpa-st-panel');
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
