// HPA: Spotlight — gerçek Transfermarkt verisinden Top 5
(function() {
  const TEAMS = {
    'galatasaray': 'Galatasaray', 'fenerbahce': 'Fenerbahçe',
    'besiktas': 'Beşiktaş', 'trabzonspor': 'Trabzonspor',
    'basaksehir': 'Başakşehir'
  };
  let spotlights = [], current = 0, timer = null;
  const HOLD_MS = 5500;

  async function loadTeam(slug) {
    try {
      const r = await fetch(`/assets/data/transfermarkt/${slug}.json`, { cache: 'no-cache' });
      if (!r.ok) return [];
      const d = await r.json();
      return (d.players || []).filter(p => p.market_value).map(p => ({
        ...p, team: TEAMS[slug], slug
      }));
    } catch (e) { return []; }
  }

  async function loadAll() {
    const lists = await Promise.all(Object.keys(TEAMS).map(loadTeam));
    const all = lists.flat().sort((a,b) => (b.market_value||0) - (a.market_value||0)).slice(0, 5);
    return all;
  }

  function render(all) {
    const stage = document.getElementById('hpa-sp-stage');
    const dots = document.getElementById('hpa-sp-dots');
    if (!stage) return;
    if (!all.length) {
      stage.innerHTML = '<div class="hpa-sp-loading">Veri yok</div>';
      return;
    }
    spotlights = all;
    stage.innerHTML = all.map((p, i) => {
      const accent = i % 2 === 0 ? '#B4FF39' : '#FF6B35';
      return `<div class="hpa-sp-card${i===0?' active':''}" style="--sp-accent: ${accent}" data-i="${i}">
        <div class="hpa-sp-comp">TRANSFERMARKT</div>
        <div class="hpa-sp-num">${String(i+1).padStart(2,'0')} / ${String(all.length).padStart(2,'0')}</div>
        <h3 class="hpa-sp-name">${p.name}</h3>
        <div class="hpa-sp-team">${p.team} · Süper Lig</div>
        <div class="hpa-sp-stat">${p.market_value_str || '—'}</div>
        <div class="hpa-sp-metric">Piyasa Değeri · ${new Date().getFullYear()}</div>
        <p class="hpa-sp-note">${p.team} kadrosunun en değerli ismi. Transfermarkt verisi.</p>
      </div>`;
    }).join('');
    if (dots) {
      dots.innerHTML = all.map((_, i) =>
        `<button class="hpa-sp-dot${i===0?' active':''}" data-i="${i}" aria-label="Slayt ${i+1}"></button>`
      ).join('');
      dots.querySelectorAll('.hpa-sp-dot').forEach(b => {
        b.addEventListener('click', () => go(parseInt(b.dataset.i, 10)));
      });
    }
    // 3D tilt for each card
    stage.querySelectorAll('.hpa-sp-card').forEach(card => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `translateX(0) perspective(1200px) rotateY(${x*4}deg) rotateX(${-y*4}deg)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
    startAuto();
  }

  function go(idx) {
    const cards = document.querySelectorAll('.hpa-sp-card');
    const dots = document.querySelectorAll('.hpa-sp-dot');
    if (!cards.length) return;
    cards.forEach((c, i) => c.classList.toggle('active', i === idx));
    dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    current = idx;
    restartAuto();
  }
  function next() { go((current + 1) % spotlights.length); }
  function startAuto() { stopAuto(); timer = setInterval(next, HOLD_MS); }
  function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }
  function restartAuto() { startAuto(); }

  async function run() {
    const stage = document.getElementById('hpa-sp-stage');
    if (!stage) return;
    const all = await loadAll();
    render(all);
    stage.addEventListener('mouseenter', stopAuto);
    stage.addEventListener('mouseleave', startAuto);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
