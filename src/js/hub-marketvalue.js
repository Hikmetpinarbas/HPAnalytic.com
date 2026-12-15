(function() {
  const TEAMS = [
    { slug: 'galatasaray', name: 'Galatasaray', short: 'GS' },
    { slug: 'fenerbahce',  name: 'Fenerbahçe',  short: 'FB' },
    { slug: 'besiktas',    name: 'Beşiktaş',    short: 'BJK' },
    { slug: 'trabzonspor', name: 'Trabzonspor', short: 'TS' },
    { slug: 'basaksehir',  name: 'Başakşehir',  short: 'İBFK' },
  ];

  async function load(slug) {
    try {
      const r = await fetch(`/assets/data/transfermarkt/${slug}.json`, { cache: 'no-cache' });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  function card(meta, data) {
    const players = (data.players || []).slice(0, 5);
    const rows = players.map((p, i) => `
      <div class="hpa-mv-row">
        <span class="hpa-mv-rank">${i+1}</span>
        <span class="hpa-mv-name">${p.name || '-'}</span>
        <span class="hpa-mv-value">${p.market_value_str || '—'}</span>
      </div>
    `).join('');
    const total = (data.players || []).reduce((s, p) => s + (p.market_value || 0), 0);
    const totalStr = total >= 1e9 ? `€${(total/1e9).toFixed(1)}B` :
                     total >= 1e6 ? `€${(total/1e6).toFixed(0)}M` :
                     `€${(total/1e3).toFixed(0)}K`;
    return `
      <a href="/takim.html#${meta.slug}" class="hpa-mv-card">
        <div class="hpa-mv-head">
          <span class="hpa-mv-team">${meta.name}</span>
          <span class="hpa-mv-total">${totalStr}</span>
        </div>
        <div class="hpa-mv-rows">${rows}</div>
        <span class="hpa-mv-meta">${data.players?.length || 0} oyuncu</span>
      </a>
    `;
  }

  async function run() {
    const grid = document.getElementById('hpa-mv-grid');
    if (!grid) return;
    const datas = await Promise.all(TEAMS.map(t => load(t.slug)));
    const html = datas.map((d, i) => d ? card(TEAMS[i], d) : '').join('');
    grid.innerHTML = html || '<div class="hpa-st-loading">Veri yok</div>';

    const cards = grid.querySelectorAll('.hpa-mv-card');
    cards.forEach(c => { c.style.opacity = '0'; c.style.transform = 'translateY(20px)'; });
    const reveal = () => cards.forEach((c, i) => setTimeout(() => {
      c.style.transition = 'opacity 0.7s cubic-bezier(0.22,1,0.36,1), transform 0.7s cubic-bezier(0.22,1,0.36,1)';
      c.style.opacity = '1'; c.style.transform = 'translateY(0)';
    }, i * 90));
    const first = grid.querySelector('.hpa-mv-card');
    if (first) {
      const r = first.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.9 && r.bottom > 0) reveal();
      else {
        const h = () => { const rr = first.getBoundingClientRect(); if (rr.top < window.innerHeight * 0.9) { reveal(); window.removeEventListener('scroll', h); } };
        window.addEventListener('scroll', h, { passive: true });
        setTimeout(() => { if (first.style.opacity !== '1') reveal(); }, 3500);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
