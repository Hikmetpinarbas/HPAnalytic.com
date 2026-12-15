import { initPassNetwork } from './viz/pass-network.js';
// HPA: data bridge — esnek JSON sindirici
function normalizePassData(raw) {
  if (!raw) return null;
  let nodes = raw.nodes || raw.node_list || [];
  let links = raw.links || raw.edges || raw.link_list || [];
  nodes = nodes.map((n, i) => ({
    id: n.id ?? n.player_id ?? i,
    name: n.name ?? n.player_name ?? '',
    x: Number(n.x ?? n.avg_x ?? 50),
    y: Number(n.y ?? n.avg_y ?? 34),
    team: n.team ?? 'home',
    is_main: n.is_main !== undefined ? !!n.is_main : true
  }));
  links = links.map(l => ({
    source: l.source ?? l.from ?? l.src,
    target: l.target ?? l.to ?? l.tgt,
    weight: Number(l.weight ?? l.value ?? l.count ?? 1)
  })).filter(l => l.source != null && l.target != null);
  return { nodes, links };
}

// HPA: static fallback — JSON bozuksa saha yine çizilsin
function drawStaticPitch(el) {
  const W = 800, H = 500, PAD = 40;
  const s = Math.min((W - 2*PAD) / 105, (H - 2*PAD) / 68);
  const pw = 105*s, ph = 68*s;
  const ox = (W - pw) / 2, oy = (H - ph) / 2;
  const hx = ox + pw/2, hy = oy + ph/2;
  const paW = 16.5*s, paH = 40.32*s, gaW = 5.5*s, gaH = 18.32*s;
  const lc = 'rgba(180,255,57,0.20)';
  el.innerHTML = '<svg viewBox="0 0 800 500" style="width:100%;height:100%">'
    + '<g stroke="' + lc + '" stroke-width="1" fill="none">'
    + '<rect x="'+ox+'" y="'+oy+'" width="'+pw+'" height="'+ph+'"/>'
    + '<line x1="'+hx+'" y1="'+oy+'" x2="'+hx+'" y2="'+(oy+ph)+'"/>'
    + '<circle cx="'+hx+'" cy="'+hy+'" r="'+(9.15*s)+'"/>'
    + '<rect x="'+ox+'" y="'+(hy-paH/2)+'" width="'+paW+'" height="'+paH+'"/>'
    + '<rect x="'+(ox+pw-paW)+'" y="'+(hy-paH/2)+'" width="'+paW+'" height="'+paH+'"/>'
    + '<rect x="'+ox+'" y="'+(hy-gaH/2)+'" width="'+gaW+'" height="'+gaH+'"/>'
    + '<rect x="'+(ox+pw-gaW)+'" y="'+(hy-gaH/2)+'" width="'+gaW+'" height="'+gaH+'"/>'
    + '</g>'
    + '<g fill="#B4FF39">'
    + '<circle cx="'+(ox+pw*0.2)+'" cy="'+hy+'" r="3" opacity="0.9"/>'
    + '<circle cx="'+(ox+pw*0.8)+'" cy="'+hy+'" r="3" opacity="0.9"/>'
    + '<circle cx="'+(ox+pw*0.5)+'" cy="'+hy+'" r="2" fill="#FF6B35"/>'
    + '</g>'
    + '</svg>';
}

async function getJSON(p) {
  try { const r = await fetch(p); return r.ok ? r.json() : null; } catch { return null; }
}

function drawTeaser(data, el) {
  if (!data || !data.nodes || !data.links) {
    el.innerHTML = '<div class="mech-loading">Veri yok</div>';
    return;
  }
  const nodes = data.nodes.filter(n => n.is_main);
  const nodeIds = new Set(nodes.map(n => n.id));
  const links = data.links.filter(l => nodeIds.has(l.source) && nodeIds.has(l.target));

  // ═══ SAHA: üniform ölçek, doğru 105×68 oranı, ortalı ═══
  const W = 800, H = 500, PAD = 40;
  const scale = Math.min((W - 2 * PAD) / 105, (H - 2 * PAD) / 68);
  const pitchW = 105 * scale;
  const pitchH = 68 * scale;
  const offsetX = (W - pitchW) / 2;
  const offsetY = (H - pitchH) / 2;
  const px = x => offsetX + x * scale;
  const py = y => offsetY + y * scale;

  const nodeById = Object.fromEntries(nodes.map(n => [n.id, n]));

  // Saha geometrisi (gerçek ölçüler)
  const lc = 'rgba(180,255,57,0.20)';
  const halfX = px(52.5), halfY = py(34);
  const paW = 16.5 * scale, paH = 40.32 * scale, paY = halfY - paH / 2;
  const gaW = 5.5 * scale, gaH = 18.32 * scale, gaY = halfY - gaH / 2;
  const ccR = 9.15 * scale;
  const spot = 11 * scale;

  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="mech-svg">
    <style>
      .mech-fade-1 { opacity: 0; animation: mechFade 1.1s ease-out 0s forwards; }
      .mech-fade-2 { opacity: 0; animation: mechFade 1.4s ease-out 0.35s forwards; }
      .mech-fade-3 { opacity: 0; animation: mechFade 0.8s ease-out 0.9s forwards; }
      @keyframes mechFade { to { opacity: 1; } }
      .mech-node { transition: opacity 0.25s; cursor: pointer; }
      .mech-link { transition: opacity 0.25s; }
    </style>
    <g class="mech-fade-1" stroke="${lc}" stroke-width="1" fill="none">
      <rect x="${offsetX}" y="${offsetY}" width="${pitchW}" height="${pitchH}"/>
      <line x1="${halfX}" y1="${offsetY}" x2="${halfX}" y2="${offsetY + pitchH}"/>
      <circle cx="${halfX}" cy="${halfY}" r="${ccR}"/>
      <rect x="${offsetX}" y="${paY}" width="${paW}" height="${paH}"/>
      <rect x="${offsetX + pitchW - paW}" y="${paY}" width="${paW}" height="${paH}"/>
      <rect x="${offsetX}" y="${gaY}" width="${gaW}" height="${gaH}"/>
      <rect x="${offsetX + pitchW - gaW}" y="${gaY}" width="${gaW}" height="${gaH}"/>
    </g>
    <g fill="${lc}">
      <circle cx="${halfX}" cy="${halfY}" r="2"/>
      <circle cx="${offsetX + spot}" cy="${halfY}" r="1.5"/>
      <circle cx="${offsetX + pitchW - spot}" cy="${halfY}" r="1.5"/>
    </g>`;

  const maxW = Math.max(...links.map(l => l.weight || l.value || 1), 1);
  svg += `<g class="mech-fade-2">`;
  for (const l of links) {
    const a = nodeById[l.source], b = nodeById[l.target];
    if (!a || !b) continue;
    const w = (l.weight || l.value || 1) / maxW;
    const col = a.team === 'GS' ? `rgba(255,107,53,${0.15 + w * 0.5})` : `rgba(180,255,57,${0.15 + w * 0.5})`;
    svg += `<line class="mech-link" data-src="${a.id}" data-tgt="${b.id}" x1="${px(a.x)}" y1="${py(a.y)}" x2="${px(b.x)}" y2="${py(b.y)}" stroke="${col}" stroke-width="${0.5 + w * 1.5}"/>`;
  }
  svg += `</g>`;

  const passes = {};
  for (const l of links) {
    passes[l.source] = (passes[l.source] || 0) + (l.weight || l.value || 1);
    passes[l.target] = (passes[l.target] || 0) + (l.weight || l.value || 1);
  }
  const maxPass = Math.max(...Object.values(passes), 1);

  svg += `<g class="mech-fade-3">`;
  for (const n of nodes) {
    const r = 4 + (passes[n.id] || 0) / maxPass * 8;
    const col = n.team === 'GS' ? '#FF6B35' : '#B4FF39';
    svg += `<circle class="mech-node" data-id="${n.id}" cx="${px(n.x)}" cy="${py(n.y)}" r="${r}" fill="${col}" opacity="0.95"/>`;
  }
  svg += `</g>`;

  svg += '<circle id="mech-ball" cx="0" cy="0" r="10" fill="#F8F6F0" opacity="0" stroke="#B4FF39" stroke-width="1.5" style="filter: drop-shadow(0 0 6px #B4FF39); pointer-events: none;"/>';
  svg += '</svg>';
  el.innerHTML = svg;

  // Hover: node → bağlı linkler parlar, diğerleri söner
  const svgEl = el.querySelector('.mech-svg');
  if (svgEl) {
    const nodeEls = svgEl.querySelectorAll('.mech-node');
    const linkEls = svgEl.querySelectorAll('.mech-link');
    nodeEls.forEach(nodeEl => {
      nodeEl.addEventListener('pointerenter', () => {
        const id = nodeEl.getAttribute('data-id');
        const neighbors = new Set([id]);
        linkEls.forEach(l => {
          const s = l.getAttribute('data-src'), t = l.getAttribute('data-tgt');
          if (s === id || t === id) { l.style.opacity = '1'; neighbors.add(s); neighbors.add(t); }
          else l.style.opacity = '0.06';
        });
        nodeEls.forEach(n => { n.style.opacity = neighbors.has(n.getAttribute('data-id')) ? '1' : '0.15'; });
      });
      // HPA: mobile tap — parmakla basınca izolasyon
      nodeEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const id = nodeEl.getAttribute('data-id');
        const neighbors = new Set([id]);
        linkEls.forEach(l => {
          const s = l.getAttribute('data-src'), t = l.getAttribute('data-tgt');
          if (s === id || t === id) { l.style.opacity = '1'; neighbors.add(s); neighbors.add(t); }
          else l.style.opacity = '0.06';
        });
        nodeEls.forEach(n => { n.style.opacity = neighbors.has(n.getAttribute('data-id')) ? '1' : '0.15'; });
        // 2.5s sonra otomatik sıfırla
        setTimeout(() => {
          linkEls.forEach(l => l.style.opacity = '');
          nodeEls.forEach(n => n.style.opacity = '');
        }, 2500);
      });

      nodeEl.addEventListener('pointerleave', () => {
        linkEls.forEach(l => l.style.opacity = '');
        nodeEls.forEach(n => n.style.opacity = '');
      });
    });

    // HPA: ball anim — SAF JS (requestAnimationFrame, kütüphane yok)
    (function animateBall() {
      const ball = svgEl.querySelector('#mech-ball');
      if (!ball || !links.length || !nodes.length) return;

      const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));
      const weighted = [];
      for (const l of links) {
        const w = Math.max(1, Math.min(5, l.weight || 1));
        for (let i = 0; i < w; i++) weighted.push(l);
      }
      let currentId = nodes[0]?.id;
      const first = nodeMap[currentId];
      if (!first) return;

      // Topu hemen görünür yap, başlangıç pozisyonuna yerleştir
      ball.setAttribute('cx', px(first.x));
      ball.setAttribute('cy', py(first.y));
      ball.setAttribute('opacity', '1');

      let animating = false;

      function step() {
        if (animating) return;
        const startNode = nodeMap[currentId];
        if (!startNode) return;

        const outgoing = weighted.filter(l => l.source === currentId);
        const pool = outgoing.length ? outgoing : weighted;
        const edge = pool[Math.floor(Math.random() * pool.length)];
        const target = nodeMap[edge.target] || nodeMap[edge.source];
        if (!target) { setTimeout(step, 800); return; }

        const x1 = px(startNode.x), y1 = py(startNode.y);
        const x2 = px(target.x), y2 = py(target.y);
        const dur = 1000 + Math.random() * 600;
        const t0 = performance.now();
        animating = true;

        function frame(now) {
          const t = Math.min((now - t0) / dur, 1);
          // easeInOutQuad
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          ball.setAttribute('cx', x1 + (x2 - x1) * e);
          ball.setAttribute('cy', y1 + (y2 - y1) * e);
          if (t < 1) {
            requestAnimationFrame(frame);
          } else {
            currentId = target.id;
            animating = false;
            setTimeout(step, 250 + Math.random() * 350);
          }
        }
        requestAnimationFrame(frame);
      }
      setTimeout(step, 500);
    })();
  }
}

async function init() {
  const el = document.getElementById('mech-teaser');
  if (!el || el.dataset.ready === '1') return;
  el.dataset.ready = '1';
  try {
    const packet = await getJSON('/assets/data/gs-stuttgart/pass_network_v2.json');
    const nodes = packet?.nodes;
    const teams = new Set(Object.values(nodes || {}).map(n => n?.team).filter(Boolean));
    const verified = packet?.meta?.receiver_verified === true;
    if (!verified || teams.size !== 2) {
      el.innerHTML = '<div class="mech-loading" role="status" style="padding:34px 22px;color:#F4F2EC;font-family:system-ui"><strong style="color:#B4FF39">Pas ağı: doğrulama bekleniyor</strong><p style="color:#8A8A93;line-height:1.7">İki takımlı, alıcısı doğrulanmış pas ilişkileri mevcut olmadığı için bağlantılar çizilmiyor.</p></div>';
      return;
    }
    await initPassNetwork(el, { dataUrl: '/assets/data/gs-stuttgart/pass_network_v2.json' }).ready;
  } catch (e) {
    console.warn('HPA: Zengin pass network hata, fallback:', e);
    try {
      const raw = await getJSON('/assets/data/pass_network.json');
      const n = normalizePassData(raw);
      if (n && n.nodes && n.nodes.length) drawTeaser(n, el);
      else drawStaticPitch(el);
    } catch (e2) { drawStaticPitch(el); }
  }
}

(function boot() {
  const go = () => init();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else setTimeout(go, 300);
  if (import.meta && import.meta.hot) import.meta.hot.accept(() => go());
})();
