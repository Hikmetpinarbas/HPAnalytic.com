// v8 — evidence-first interaction explorer; no invented pass trajectory
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { sanitizePassNetwork } from './pass-network-contract.js';
import { selectDisplayEdges, planNodeLabels, initialScrollOffset } from './pass-network-layout.js';
import { attachSmartTooltip } from './visual-superpowers.js';
const mounted = new WeakMap();
let pnInstanceSeq = 0;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;', "'":'&#39;'}[ch]));

const C = { text:'#F4F2EC', muted:'rgba(244,242,236,0.4)', neon:'#B4FF39', orange:'#FF6B35', line:'rgba(180,255,57,0.12)', pitch:'rgba(20,24,28,0.5)' };
const PW = 105, PH = 68;
const flipY = y => PH - y;

export function initPassNetwork(root, opts = {}) {
  if (!root) return;
  mounted.get(root)?.destroy();
  root.replaceChildren();
  const pnScope = 'pn' + (++pnInstanceSeq);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  const state = { team: 'Galatasaray', data: null, subsActive: false, selectedKey: null, animId: null, flowTweens: [], tooltipControllers: [] };
  const isVerified = () => state.data?._presentation_evidence?.kind === 'VERIFIED_PASS_NETWORK';
  const tuning = { edgeMul: 0.6, minSupport: 5 };

  const wrap = document.createElement('div');
  wrap.dataset.pnScope = pnScope;
  wrap.style.cssText = 'font-family:"JetBrains Mono",monospace;';
  wrap.innerHTML = `
    <style>
      .pn-toggle { display:flex; justify-content:center; margin-bottom:16px; }
      .pn-toggle button { background:transparent; border:1px solid ${C.line}; color:${C.muted}; padding:10px 22px; font:inherit; font-size:12px; letter-spacing:0.08em; cursor:pointer; }
      .pn-toggle button:first-child { border-radius:2px 0 0 2px; border-right:none; }
      .pn-toggle button:last-child { border-radius:0 2px 2px 0; }
      .pn-toggle button.active:first-child { color:${C.orange}; border-color:${C.orange}; }
      .pn-toggle button.active:last-child { color:${C.neon}; border-color:${C.neon}; }
      .pn-actions { display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; }
      .pn-subs { background:rgba(255,107,53,0.15); color:${C.orange}; border:1px solid ${C.orange}; padding:9px 18px; font:inherit; font-size:11px; letter-spacing:0.12em; cursor:pointer; border-radius:2px; }
      .pn-subs.active { background:${C.orange}; color:#08090B; }
      .pn-count { font-size:11px; color:${C.muted}; }
      .pn-stage { position:relative; }
      .pn-scroll-hint { display:none !important; font-size:11px;color:rgba(244,242,236,.55);padding:10px 0; }

      .pn-hint { display:none !important; text-align:center; font-size:11px; color:${C.muted}; margin-top:8px; letter-spacing:0.05em; }
      .pn-hint strong { color:${C.text}; font-weight:500; }

      .pn-partners { margin-top:12px; min-height:60px; max-height:240px; overflow-y:auto; padding:12px 16px; background:rgba(20,24,28,0.6); border:1px solid ${C.line}; border-radius:4px; }
      .pn-partners h5 { margin:0 0 10px; font-size:10px; letter-spacing:0.15em; color:${C.neon}; text-transform:uppercase; font-weight:500; }
      .pn-partners .empty { font-family:'Newsreader',serif; font-style:italic; font-size:13px; color:${C.muted}; }
      .pn-partner-row { display:flex; align-items:center; gap:10px; padding:5px 0; font-size:12px; color:${C.text}; }
      .pn-partner-row .name { width:110px; }
      .pn-partner-row .bar { flex:1; height:4px; background:rgba(255,255,255,0.05); border-radius:2px; overflow:hidden; }
      .pn-partner-row .bar > div { height:100%; background:${C.neon}; border-radius:2px; transition:width 0.5s; }
      .pn-partner-row .num { width:50px; text-align:right; color:${C.text}; font-size:13px; font-weight:500; }

      @keyframes pn-mq { 0%{transform:translateX(0);} 100%{transform:translateX(-50%);} }
      .pn-mq { display:block; overflow:hidden; white-space:nowrap; padding:10px 0; border-top:1px dashed ${C.line}; border-bottom:1px dashed ${C.line}; margin-top:12px; }
      .pn-mq > div { display:inline-block; animation:pn-mq 23s linear infinite; color:rgba(244,242,236,0.78); font-family:'Newsreader',serif; font-style:italic; font-size:14px; }
      .pn-mq > div > span { padding:0 30px; }

      .pn-controls { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px; padding:10px 12px; background:rgba(20,24,28,0.6); border:1px solid ${C.line}; border-radius:4px; font-size:11px; }
      .pn-ctrl-row[hidden] { display:none!important; }

      /* Sinematik seçim: sönme, odak parlaması, akan pas çizgileri */
      .pn-node, .pn-label, .pn-edge { transition: all 0.4s ease-in-out; }
      .pn-node circle, .pn-node rect { transition: all 0.4s ease-in-out; }
      .pn-dim { opacity: 0.1; }
      .pn-edge.pn-hot { stroke: ${C.neon}; opacity: 0.95; filter: drop-shadow(0 0 0.6px ${C.neon}); }
      .pn-edge.pn-hot-in { stroke: ${C.orange}; opacity: 0.95; filter: drop-shadow(0 0 0.6px ${C.orange}); }
      .pn-node.pn-focus circle, .pn-node.pn-focus rect { fill: ${C.neon}; stroke: ${C.neon}; stroke-width: 0.6; filter: drop-shadow(0 0 0.8px ${C.neon}); }
      .pn-node.pn-target circle, .pn-node.pn-target rect { stroke: ${C.neon}; stroke-width: 0.55; }
      .pn-node.pn-source circle, .pn-node.pn-source rect { stroke: ${C.orange}; stroke-width: 0.55; }
      .pn-flow-path { stroke-dasharray: 1.2 2.4; animation: pn-flow-dash 2.3s linear infinite; }
      .pn-flow-out { stroke: ${C.neon}; filter: drop-shadow(0 0 0.5px ${C.neon}); }
      .pn-flow-in { stroke: ${C.orange}; filter: drop-shadow(0 0 0.5px ${C.orange}); }
      @keyframes pn-flow-dash { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -3.6; } }
      @media (prefers-reduced-motion: reduce) { .pn-flow-path { animation: none; } }
      .pn-node:focus {outline:none;}
      .pn-node:focus-visible circle, .pn-node:focus-visible rect {stroke-width:0.85;}
      @media (max-width:680px) {
        .pn-stage {overflow-x:hidden; max-width:100%;}
        .pn-stage .pn-svg {width:100%!important;min-width:0!important;max-width:100%!important;height:auto!important;}
        .pn-controls {gap:14px;}
        .pn-ctrl-row {min-width:100%;}
        .pn-toggle button {flex:1;min-width:120px;white-space:normal;}
      }
      .pn-ctrl-row { display:flex; align-items:center; gap:8px; flex:1; min-width:180px; }
      .pn-ctrl-row label { color:${C.muted}; letter-spacing:0.05em; min-width:90px; }
      .pn-ctrl-row input[type=range] { flex:1; accent-color:${C.neon}; height:3px; }
      .pn-ctrl-val { color:${C.text}; font-family:'JetBrains Mono',monospace; font-size:11px; min-width:46px; text-align:right; }
      .pn-ctrl-reset { background:transparent; color:${C.muted}; border:1px solid ${C.line}; padding:6px 14px; font:inherit; font-size:10px; letter-spacing:0.1em; cursor:pointer; border-radius:2px; }
      .pn-ctrl-reset:hover { color:${C.neon}; border-color:${C.neon}; }
      @media(max-width:680px) {
        .pn-stage {overflow-x:hidden; max-width:100%;}
        .pn-svg {width:100%!important;min-width:0!important;max-width:100%!important;height:auto!important;}
        .pn-actions {flex-wrap:wrap;gap:10px;}
        .pn-count {flex:1 1 140px; text-align:right; min-width:120px;}
        .pn-controls {flex-wrap:wrap;gap:12px;}
        .pn-ctrl-row {flex:1 0 100%;min-width:100%;}
        .pn-ctrl-reset {display:block;margin-left:auto;}
        .pn-scroll-hint {display:none;}
      }
    </style>
    <div class="pn-controls">
        <div class="pn-ctrl-row"><label>Bağlantı kalınlığı</label><input type="range" data-tune="edgeMul" min="0.2" max="1.5" step="0.1" value="0.6"><span class="pn-ctrl-val" data-val="edgeMul">0.6</span></div>
        <div class="pn-ctrl-row"><label>En az aday</label><input aria-label="Asgari olay eşleşme sayısı" type="range" data-tune="minSupport" min="1" max="10" step="1" value="5"><span class="pn-ctrl-val" data-val="minSupport">5</span></div>
        <button class="pn-ctrl-reset" type="button">SIFIRLA</button>
      </div>
      <div class="pn-evidence" role="status" aria-live="polite" style="display:none !important;">Kaynak kanıtı denetleniyor…</div>
    <div class="pn-toggle">
      <button data-team="Galatasaray" class="active">GALATASARAY</button>
      <button data-team="VfB Stuttgart">STUTTGART</button>
    </div>
    <div class="pn-actions">
      <button class="pn-subs" type="button">DEĞİŞENLER</button>
      <span class="pn-count">0 oyuncu</span>
    </div>
    <div class="pn-stage">
      <svg class="pn-svg" viewBox="-14 -14 ${PW+28} ${PH+28}" style="width:100%;height:auto;background:${C.pitch};border:1px solid ${C.line};"></svg>
    </div>
    <div class="pn-scroll-hint">Sahanın diğer bölümlerini görmek için yatay kaydırın.</div>
    <div class="pn-hint">Oyuncu seçin. Düğümler olay çıpalarından türetilmiş ve çakışmaya göre kaydırılmış görsel konumlardır; çizgiler top güzergâhı değildir.</div>
    <div class="pn-partners"><div class="empty">Oyuncu seçin</div></div>
    <div class="pn-mq"><div></div></div>
    <div class="pn-tooltip" role="tooltip"></div>
  `;
  root.appendChild(wrap);
  const sheet = wrap.querySelector('style');
  sheet.textContent = sheet.textContent.replace(/\.pn-/g, '[data-pn-scope="' + pnScope + '"] .pn-');
  const scopeSelector = '[data-pn-scope="' + pnScope + '"]';
  sheet.textContent = sheet.textContent.replaceAll(
    scopeSelector + ' .pn-stage ' + scopeSelector + ' .pn-svg',
    scopeSelector + ' .pn-stage .pn-svg'
  );
  if (reducedMotion) sheet.textContent += '\n[data-pn-scope="' + pnScope + '"] .pn-mq > div {animation:none!important;}';

    // --- Slider event listeners ---
    let _renderTimer = null;
    wrap.querySelectorAll('input[data-tune]').forEach(inp => {
      const key = inp.getAttribute('data-tune');
      const valEl = wrap.querySelector('[data-val="' + key + '"]');
      inp.addEventListener('input', () => {
        tuning[key] = parseFloat(inp.value);
        if (valEl) valEl.textContent = inp.value;
        if (key === 'edgeMul' || key === 'minSupport') {
          if (_renderTimer) clearTimeout(_renderTimer);
          _renderTimer = setTimeout(() => { try { render(); } catch(e){ console.warn('[pn] render fail', e); } }, 80);
        }
      });
    });
    const _resetBtn = wrap.querySelector('.pn-ctrl-reset');
    if (_resetBtn) _resetBtn.addEventListener('click', () => {
      tuning.edgeMul = 0.6; tuning.minSupport = 5;
      wrap.querySelectorAll('input[data-tune]').forEach(inp => {
        const k = inp.getAttribute('data-tune');
        inp.value = tuning[k];
        const v = wrap.querySelector('[data-val="' + k + '"]');
        if (v) v.textContent = tuning[k];
      });
      try { render(); } catch(e){ console.warn('[pn] render fail', e); }

    });

  const svg = d3.select(wrap.querySelector('.pn-svg'))
    .attr('role','group')
    .attr('aria-label','Doğrulama seviyeli olay ilişkileri ve oyuncu incelemesi');
  const partners = wrap.querySelector('.pn-partners');
  const mq = wrap.querySelector('.pn-mq > div');
  const subsBtn = wrap.querySelector('.pn-subs');
  const countEl = wrap.querySelector('.pn-count');
  const teamBtns = wrap.querySelectorAll('.pn-toggle button');

  function stopAnim() {
    if (state.animId !== null) { cancelAnimationFrame(state.animId); state.animId = null; }
    if (_renderTimer !== null) { clearTimeout(_renderTimer); _renderTimer = null; }
    state.flowTweens.forEach(t => { t.progress(0); t.kill(); });
    state.flowTweens = [];
  }

  function drawPitch() {
    svg.selectAll('*').remove();
    // Kubrick frame
    const frame = svg.append('g').attr('class','pn-frame').attr('fill','none')
      .attr('stroke','rgba(180,255,57,0.12)').attr('stroke-width',0.22);
    frame.append('rect').attr('x',-3).attr('y',-3).attr('width',PW+6).attr('height',PH+6);
    const g = svg.append('g').attr('class','pn-pitch').attr('fill','none')
      .attr('stroke','rgba(180,255,57,0.4)').attr('stroke-width',0.35);
    g.append('rect').attr('x',1).attr('y',1).attr('width',PW-2).attr('height',PH-2);
    g.append('line').attr('x1',PW/2).attr('y1',1).attr('x2',PW/2).attr('y2',PH-1);
    g.append('circle').attr('cx',PW/2).attr('cy',PH/2).attr('r',9.15);
    const pen = svg.append('g').attr('class','pn-pen').attr('fill','none')
      .attr('stroke','rgba(180,255,57,0.3)').attr('stroke-width',0.32);
    pen.append('rect').attr('x',1).attr('y',13.84).attr('width',16.5).attr('height',40.32);
    pen.append('rect').attr('x',PW-17.5).attr('y',13.84).attr('width',16.5).attr('height',40.32);
    pen.append('rect').attr('x',1).attr('y',24.84).attr('width',5.5).attr('height',18.32);
    pen.append('rect').attr('x',PW-6.5).attr('y',24.84).attr('width',5.5).attr('height',18.32);
    pen.append('circle').attr('cx',11.5).attr('cy',PH/2).attr('r',0.55).attr('fill','rgba(180,255,57,0.55)').attr('stroke','none');
    pen.append('circle').attr('cx',PW-11.5).attr('cy',PH/2).attr('r',0.55).attr('fill','rgba(180,255,57,0.55)').attr('stroke','none');
    const corner = svg.append('g').attr('class','pn-corner').attr('fill','none')
      .attr('stroke','rgba(180,255,57,0.22)').attr('stroke-width',0.28);
    corner.append('path').attr('d','M 1 2.5 A 1.5 1.5 0 0 1 2.5 1');
    corner.append('path').attr('d','M '+(PW-2.5)+' 1 A 1.5 1.5 0 0 1 '+(PW-1)+' 2.5');
    corner.append('path').attr('d','M '+(PW-1)+' '+(PH-2.5)+' A 1.5 1.5 0 0 1 '+(PW-2.5)+' '+(PH-1));
    corner.append('path').attr('d','M 2.5 '+(PH-1)+' A 1.5 1.5 0 0 1 1 '+(PH-2.5));
        // Zaman bari (ust)
    var _pnTz = svg.append('g').attr('class','pn-timebar');
    var _pnTs = [[0,15,'0-15'],[15,30,'15-30'],[30,45,'30-45+'],[45,60,'46-60'],[60,75,'60-75'],[75,90,'75-90+']];
    _pnTs.forEach(function(sl){
      var a = sl[0], b = sl[1], lab = sl[2];
      var x0 = 1 + (a/90)*(PW-2), x1 = 1 + (b/90)*(PW-2);
      _pnTz.append('line').attr('x1',x0).attr('y1',-9).attr('x2',x0).attr('y2',-4)
        .attr('stroke','rgba(180,255,57,0.5)').attr('stroke-width',0.3);
      _pnTz.append('text').attr('x',(x0+x1)/2).attr('y',-10)
        .attr('text-anchor','middle').attr('font-size',2.2)
        .attr('fill','rgba(180,255,57,0.5)').attr('font-family','JetBrains Mono,monospace')
        .attr('letter-spacing','0.08em').text(lab);
    });
    _pnTz.append('line').attr('x1',PW-1).attr('y1',-9).attr('x2',PW-1).attr('y2',-4)
      .attr('stroke','rgba(180,255,57,0.5)').attr('stroke-width',0.3);
    var _pnGrad = svg.append('defs').append('linearGradient')
      .attr('id','pn-timeflow').attr('x1','0').attr('x2','1').attr('y1','0').attr('y2','0');
    _pnGrad.append('stop').attr('offset','0').attr('stop-color','#B4FF39');
    _pnGrad.append('stop').attr('offset','0.6').attr('stop-color','#B4FF39');
    _pnGrad.append('stop').attr('offset','1').attr('stop-color','#FF6B35');
    var _pnFlow = _pnTz.append('line').attr('x1',1).attr('y1',-6.5).attr('x2',PW-1).attr('y2',-6.5)
      .attr('stroke','url(#pn-timeflow)').attr('stroke-width',0.6).attr('stroke-linecap','round')
      .attr('stroke-dasharray','3 4');
    _pnFlow.append('animate').attr('attributeName','stroke-dashoffset')
      .attr('from','0').attr('to','-21').attr('dur','1s').attr('repeatCount','indefinite');
    _pnTz.append('circle').attr('cy',-6.5).attr('r',1).attr('fill','#FF6B35').attr('opacity',0.9)
      .append('animate').attr('attributeName','cx').attr('from',1).attr('to',PW-1)
      .attr('dur','1.8s').attr('repeatCount','indefinite');
    // Koridor barlari
    var _pnLanes = [[0,22.67,'SOL'],[22.67,45.33,'MERKEZ'],[45.33,68,'SAG']];
    [-9,110].forEach(function(sideX){
      var lg = svg.append('g').attr('class','pn-lanebar');
      _pnLanes.forEach(function(L){
        var y0 = 1 + L[0], y1 = 1 + L[1], lab = L[2];
        lg.append('line').attr('x1',sideX).attr('y1',y0).attr('x2',sideX).attr('y2',y1)
          .attr('stroke','rgba(180,255,57,0.5)').attr('stroke-width',0.3);
        var tx = sideX + (sideX<0?-2:2);
        lg.append('text').attr('x',tx).attr('y',(y0+y1)/2)
          .attr('text-anchor','middle').attr('font-size',2)
          .attr('fill','rgba(180,255,57,0.5)').attr('font-family','JetBrains Mono,monospace')
          .attr('letter-spacing','0.1em')
          .attr('transform','rotate(-90 '+tx+' '+((y0+y1)/2)+')')
          .text(lab);
      });
    });
    // Bolge bari (alt)
    var _pnZones = [[0,35,'1. BOLGE'],[35,70,'2. BOLGE'],[70,105,'3. BOLGE']];
    var _pnZg = svg.append('g').attr('class','pn-zonebar');
    _pnZones.forEach(function(Z, i){
      var x0 = 1 + Z[0]*(PW-2)/105, x1 = 1 + Z[1]*(PW-2)/105;
      _pnZg.append('rect').attr('class','pn-zone-'+(i+1))
        .attr('x',x0).attr('y',70).attr('width',x1-x0).attr('height',4)
        .attr('fill','rgba(180,255,57,0.08)').attr('stroke','rgba(180,255,57,0.4)').attr('stroke-width',0.25);
      _pnZg.append('text').attr('class','pn-zone-label-'+(i+1))
        .attr('x',(x0+x1)/2).attr('y',73)
        .attr('text-anchor','middle').attr('font-size',2.4)
        .attr('fill','rgba(180,255,57,0.55)').attr('font-family','JetBrains Mono,monospace')
        .attr('letter-spacing','0.15em').text(Z[2]);
    });
    var _pnSpot = svg.append('g').attr('class','pn-zone-spot');
    _pnZones.forEach(function(Z, i){
      var x0 = 1 + Z[0]*(PW-2)/105, x1 = 1 + Z[1]*(PW-2)/105;
      _pnSpot.append('rect').attr('class','pn-spot-'+(i+1))
        .attr('x',x0).attr('y',1).attr('width',x1-x0).attr('height',PH-2)
        .attr('fill','rgba(180,255,57,0.04)').attr('opacity',0);
    });
    const goals = svg.append('g').attr('class','pn-goals').attr('fill','none')
      .attr('stroke','rgba(180,255,57,0.7)').attr('stroke-width',0.5);
    goals.append('line').attr('x1',0).attr('y1',PH/2-3.66).attr('x2',0).attr('y2',PH/2+3.66);
    goals.append('line').attr('x1',PW).attr('y1',PH/2-3.66).attr('x2',PW).attr('y2',PH/2+3.66);
  }


  function drawArrows() { /* Attack orientation not verified: no arrows. */ }

  function updateActiveBars() {
    if (!svg) return;
    var zone = null;
    var k = state.selectedKey;
    if (k && state.data && state.data.nodes[k]) {
      var x = state.data.nodes[k].x;
      zone = x < 35 ? 1 : x < 70 ? 2 : 3;
    }
    svg.selectAll('.pn-spot-1,.pn-spot-2,.pn-spot-3').attr('opacity',0);
    svg.selectAll('.pn-zone-1,.pn-zone-2,.pn-zone-3').attr('fill','rgba(180,255,57,0.08)');
    svg.selectAll('[class*="pn-zone-label-"]').attr('fill','rgba(180,255,57,0.55)').attr('font-weight','400');
    if (zone) {
      svg.select('.pn-spot-' + zone).attr('opacity',1);
      svg.select('.pn-zone-' + zone).attr('fill','rgba(180,255,57,0.35)');
      svg.select('.pn-zone-label-' + zone).attr('fill','#B4FF39').attr('font-weight','700');
    }
  }

  function getVisible() {
    if (!state.data) return [];
    const all = Object.entries(state.data.nodes).filter(([k,v]) => v.team === state.team);
    if (!state.subsActive) {
      return all.filter(([k,v]) => v.is_main === true);
    }
    return all.filter(([k,v]) => {
      if (v.is_main === true && !v.subbed_out_at) return true;
      if (v.is_main === false && v.came_on_at) return true;
      return false;
    });
  }


  function renderPartners(key) {
    if (!key) {
      partners.innerHTML = `<div class="empty">Oyuncu seçin</div>`;
      return;
    }
    const node = state.data.nodes[key];
    if (!node) { state.selectedKey=null; renderPartners(null); return; }
    const contrib = state.data.contributions?.[key];
    const zone = null; // provenance/semantic of player zones not verified
    const edges = state.data.edges.filter(e => (e.from === key || e.to === key) && e.weight >= tuning.minSupport);

    // Inferred successor events or verified recipients, never physical paths
    const outgoing = edges.filter(e => e.from === key)
      .map(e => ({ key: e.to, weight: e.weight, name: state.data.nodes[e.to]?.name.split(' ').pop() || '?' }))
      .sort((a,b) => b.weight - a.weight);
    // Inferred precursor events or verified senders
    const incoming = edges.filter(e => e.to === key)
      .map(e => ({ key: e.from, weight: e.weight, name: state.data.nodes[e.from]?.name.split(' ').pop() || '?' }))
      .sort((a,b) => b.weight - a.weight);

    const maxOut = outgoing[0]?.weight || 1;
    const maxIn = incoming[0]?.weight || 1;

    // Ofansif yaratım metrikleri
    const ob = contrib?.off_breakdown || {};
    const creationItems = [
      ['Key passes', 'Kilit pas'],
      ['Chances created', 'Şans yarattı'],
      ['xA (expected assists)', 'xA'],
      ['Passes into the penalty box', 'Ceza sahasına pas'],
      ['Progressive passes', 'İlerletici pas'],
      ['Assists', 'Asist'],
    ].filter(([k]) => ob[k]);
    const creationHtml = creationItems.length
      ? `<div style="margin-top:10px;padding-top:10px;border-top:1px dashed ${C.line};">
           <div style="font-size:10px;color:${C.muted};letter-spacing:0.1em;margin-bottom:6px;">SAĞLAYICI METRİKLERİ</div>
           ${creationItems.map(([k, lbl]) => `<div style="display:flex;justify-content:space-between;font-size:11px;padding:2px 0;"><span style="color:${C.muted};">${escapeHtml(lbl)}</span><span style="color:${C.neon};font-weight:500;">${escapeHtml(ob[k])}</span></div>`).join('')}
         </div>`
      : '';

    const zoneInfo = zone ? `<div style="font-size:10px;color:${C.muted};letter-spacing:0.05em;margin-bottom:8px;">${zone.total_passes} pas · alan ${(zone.max_x - zone.min_x).toFixed(0)}m × ${(zone.max_y - zone.min_y).toFixed(0)}m</div>` : '';

    let html = `<h5>${escapeHtml(node.name)}</h5>`;

    if (outgoing.length) {
      html += `<div style="font-size:10px;color:${C.neon};letter-spacing:0.1em;margin:6px 0 4px;">→ ${isVerified() ? 'DOĞRULANMIŞ HEDEF' : 'PAS VERDİKLERİ'}</div>`;
      html += outgoing.slice(0, 4).map(o => `
        <div class="pn-partner-row" data-target="${escapeHtml(o.key)}">
          <span class="name" style="color:${C.neon};">${escapeHtml(o.name)}</span>
          <div class="bar"><div style="width:${(o.weight/maxOut)*100}%;background:${C.neon};"></div></div>
          <span class="num">${o.weight}</span>
        </div>
      `).join('');
    }
    if (incoming.length) {
      html += `<div style="font-size:10px;color:${C.orange};letter-spacing:0.1em;margin:10px 0 4px;">← ${isVerified() ? 'DOĞRULANMIŞ KAYNAK' : 'PAS KAYNAKLARI'}</div>`;
      html += incoming.slice(0, 4).map(o => `
        <div class="pn-partner-row" data-target="${escapeHtml(o.key)}">
          <span class="name" style="color:${C.orange};">${escapeHtml(o.name)}</span>
          <div class="bar"><div style="width:${(o.weight/maxIn)*100}%;background:${C.orange};"></div></div>
          <span class="num">${o.weight}</span>
        </div>
      `).join('');
    }
    if (!outgoing.length && !incoming.length) {
      html += `<div class="empty">Görünür olay ilişkisi kaydı yok.</div>`;
    }
    html += creationHtml;
    partners.innerHTML = html;
    gsap.fromTo(partners, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: 'power2.out' });

    // Satır tıklayınca o oyuncuya geç
    partners.querySelectorAll('.pn-partner-row').forEach(row => {
      row.style.cursor = 'pointer';
      row.setAttribute('role','button'); row.setAttribute('tabindex','0');
      row.addEventListener('keydown', ev => { if (ev.key==='Enter' || ev.key===' ') { ev.preventDefault(); row.click(); } });
      row.addEventListener('click', () => {
        const target = row.getAttribute('data-target');
        if (target) state.selectedKey = target;
        applyFocus();
        animateFlows(state.selectedKey);
        renderPartners(state.selectedKey);
      });
    });
  }

  // Seçili oyuncunun pas bağlantıları: yön = path başlangıcından bitişine (from → to).
  // Dışa giden (seçili → aday alıcı) neon, içe gelen (gönderen → seçili) turuncu akar.
  function applyFocus() {
    const key = state.selectedKey;
    const on = key != null;
    const outSet = new Set(), inSet = new Set();
    if (on && state.data) state.data.edges.forEach(e => {
      if (e.from === key) outSet.add(e.to);
      if (e.to === key) inSet.add(e.from);
    });
    svg.selectAll('.pn-node').each(function () {
      const k = this.getAttribute('data-key');
      d3.select(this)
        .classed('pn-dim', on && k !== key)
        .classed('pn-focus', on && k === key)
        .classed('pn-target', on && outSet.has(k))
        .classed('pn-source', on && inSet.has(k));
    });
    svg.selectAll('.pn-label').each(function () {
      d3.select(this).classed('pn-dim', on && this.getAttribute('data-key') !== key);
    });
    svg.selectAll('path.pn-edge').each(function () {
      const f = this.getAttribute('data-from'), t = this.getAttribute('data-to');
      const isOut = on && f === key, isIn = on && t === key;
      d3.select(this)
        .classed('pn-dim', on && !isOut && !isIn)
        .classed('pn-hot', isOut)
        .classed('pn-hot-in', isIn);
    });
  }

  function animateFlows(key) {
    state.flowTweens.forEach(t => { t.progress(0); t.kill(); });
    state.flowTweens = [];
    const layer = svg.select('g.pn-flow');
    layer.selectAll('.pn-flow-path, [data-flow-dot]').remove();
    layer.selectAll('*').remove();
    if (!key) return;
    svg.selectAll('path.pn-edge').each(function () {
      const out = this.getAttribute('data-from') === key;
      const inc = this.getAttribute('data-to') === key;
      if (!out && !inc) return;
      const flowPath = layer.append('path')
        .attr('d', this.getAttribute('d'))
        .attr('class', 'pn-flow-path ' + (out ? 'pn-flow-out' : 'pn-flow-in'))
        .attr('fill', 'none')
        .attr('stroke-width', 0.35)
        .attr('stroke-linecap', 'round')
        .attr('pointer-events', 'none');
      const pathEl = flowPath.node();
      const color = out ? C.neon : C.orange;
      for (let ti = 0; ti <= 3; ti++) {
        const dot = layer.append('circle').attr('data-flow-dot','1')
          .attr('r', ti === 0 ? 0.8 : 0.5)
          .attr('fill', color)
          .attr('opacity', ti === 0 ? 0.9 : 0.35 - ti * 0.08)
          .attr('pointer-events', 'none')
          .node();
        const proxy = { t: 0 };
        state.flowTweens.push(gsap.to(proxy, {
          t: 1, duration: 1.3, repeat: -1, ease: 'none', delay: ti * 0.37,
          onUpdate() {
            try {
              const len = pathEl.getTotalLength();
              const pt = pathEl.getPointAtLength(len * proxy.t);
              dot.setAttribute('cx', pt.x);
              dot.setAttribute('cy', pt.y);
            } catch (e) { /* path removed */ }
          }
        }));
      }
    });
    svg.selectAll('.pn-node').each(function () {
      if (this.getAttribute('data-key') !== key) return;
      const circle = this.querySelector('circle');
      if (!circle) return;
      const baseR = parseFloat(circle.getAttribute('r'));
      state.flowTweens.push(gsap.fromTo(circle,
        { attr: { r: baseR } },
        { attr: { r: baseR + 0.5 }, duration: 3.1, yoyo: true, repeat: -1, ease: 'sine.inOut' }
      ));
    });
  }

  function attachNodeTooltips() {
    state.tooltipControllers.forEach(c => c?.destroy());
    state.tooltipControllers = [];
    const tip = wrap.querySelector('.pn-tooltip');
    if (!tip) return;
    tip.style.cssText = 'position:fixed;pointer-events:none;background:rgba(13,16,20,0.95);border:1px solid rgba(180,255,57,0.3);padding:6px 10px;border-radius:3px;font-size:11px;font-family:"JetBrains Mono",monospace;color:#F4F2EC;display:none;z-index:1000;white-space:nowrap;';
    svg.selectAll('.pn-node').each(function() {
      const nodeEl = this;
      const key = nodeEl.getAttribute('data-key');
      const data = state.data?.nodes?.[key];
      if (!data) return;
      const ctrl = attachSmartTooltip(nodeEl, tip, { placement: 'top', distance: 10 });
      if (!ctrl) return;
      const teamColor = /galatasaray/i.test(data.team || '') ? C.orange : C.neon;
      const show = () => {
        tip.innerHTML = '<span style="color:' + teamColor + ';font-weight:600">' + escapeHtml(data.name) + '</span>' +
                        '<span style="color:rgba(244,242,236,0.5);margin-left:8px">' + (data.passes ?? '?') + ' pas</span>';
        tip.style.display = 'block';
      };
      const hide = () => { tip.style.display = 'none'; };
      nodeEl.addEventListener('mouseenter', show);
      nodeEl.addEventListener('focus', show);
      nodeEl.addEventListener('mouseleave', hide);
      nodeEl.addEventListener('blur', hide);
      state.tooltipControllers.push({
        destroy: () => {
          nodeEl.removeEventListener('mouseenter', show);
          nodeEl.removeEventListener('focus', show);
          nodeEl.removeEventListener('mouseleave', hide);
          nodeEl.removeEventListener('blur', hide);
          ctrl.destroy();
        }
      });
    });
  }

  function render() {
    try {
      stopAnim();
      requestAnimationFrame(() => { try { attachNodeTooltips(); } catch(_) {} });
      svg.selectAll('g.pn-edges, g.pn-nodes, g.pn-labels, g.pn-flow').remove();
      const accent = state.team === teamBtns[0]?.dataset.team ? C.orange : C.neon;
      let visible = getVisible();
      if (!visible.length) { countEl.textContent = '0 oyuncu'; return; }

      visible = visible.map(([k, n]) => {
        let nx = n.x;
        // Eğer takım Stuttgart ise ve oyuncu kaleci ise, X koordinatını aynala (sağ kaleye geçir)
        // No special GK mirror; orientation is unverified in current source.
        return [k, { ...n, x: nx, y: flipY(n.y) }];
      });
      const keys = new Set(visible.map(([k]) => k));
      const edges = selectDisplayEdges(state.data.edges, keys, tuning.minSupport);

      const _topEdge = edges.slice().sort((a,b) => (b.weight||0) - (a.weight||0))[0];
      if (_topEdge) {
        const _fs = (state.data.nodes[_topEdge.from]?.name || '?').split(' ').pop();
        const _ts = (state.data.nodes[_topEdge.to]?.name || '?').split(' ').pop();
        countEl.textContent = `${_topEdge.weight} tekrar · ${_fs} → ${_ts} · takımın en belirgin pas imzası`;
      } else {
        countEl.textContent = '';
      }
      drawArrows(state.team);

      const maxP = Math.max(...visible.map(([_,n]) => n.passes), 1);
      const maxW = Math.max(...edges.map(e => e.weight || 0), 1);

      // Force collide
      const forceNodes = visible.map(([k, n]) => ({ key: k, x: n.x, y: n.y, baseX:n.x, baseY:n.y, r: 1.5 + Math.sqrt(n.passes/maxP)*2.5 }));
      const sim = d3.forceSimulation(forceNodes)
        .force('collide', d3.forceCollide().radius(d => d.r + 1.0).strength(0.8).iterations(5))
        .force('x', d3.forceX(d => d.baseX).strength(0.18))
        .force('y', d3.forceY(d => d.baseY).strength(0.18))
        .stop();
      for (let k = 0; k < 100; k++) sim.tick();
      const newPos = Object.fromEntries(forceNodes.map(d => [d.key, { x: d.x, y: d.y }]));
      visible = visible.map(([k, n]) => [k, { ...n, x: newPos[k].x, y: newPos[k].y }]);
      const nodeMap = Object.fromEntries(visible);

      // Edges
      const eG = svg.append('g').attr('class','pn-edges');
      // Katman sırası (alttan üste): saha → pas çizgileri → akış → düğümler → etiketler
      svg.append('g').attr('class','pn-flow');
      edges.forEach((e, i) => {
        const s = nodeMap[e.from], d = nodeMap[e.to];
        if (!s || !d) return;
        const mx = (s.x+d.x)/2, my = (s.y+d.y)/2;
        const dx = d.x-s.x, dy = d.y-s.y;
        const len = Math.sqrt(dx*dx+dy*dy)||1;
        const off = Math.min(len*0.12, 5);
        const cx = mx + (-dy/len)*off, cy = my + (dx/len)*off;
        // Seçili oyuncu varsa yön renklendir
        let strokeColor = accent;
        if (state.selectedKey) {
          if (e.from === state.selectedKey) strokeColor = C.neon;
          else if (e.to === state.selectedKey) strokeColor = C.orange;
        }
        const p = eG.append('path')
          .attr('d', `M ${s.x} ${s.y} Q ${cx} ${cy} ${d.x} ${d.y}`)
          .attr('fill','none').attr('stroke',strokeColor)
          .attr('stroke-width', 0.08 + ((e.weight||0)/maxW)*tuning.edgeMul)
          .attr('opacity', 0.15 + ((e.weight||0)/maxW)*0.55)
          .attr('class','pn-edge')
          .attr('data-from', e.from).attr('data-to', e.to)
          .attr('stroke-linecap','round')
          .attr('stroke-dasharray', isVerified() ? null : '0.7 0.5');
        const sample = e.candidate_observation_samples?.[0];
        const supportSource = sample
          ? ' · örnek ham gözlemler: ' + sample.pass_raw_id + ' / ' + sample.next_raw_id
          : ' · ham kayıt bağlantısı bu eski pakette bulunmuyor';
        p.append('title').text(
          (isVerified() ? 'Doğrulanmış alıcı bağlantısı' : 'Tahmini olay ardıllığı; pas alıcısı bilinmiyor')
          + ' · ' + e.weight + ' kayıt adayı' + supportSource
        );
      });

      // Nodes
      const nG = svg.append('g').attr('class','pn-nodes');
      const lG = svg.append('g').attr('class','pn-labels');
      const labelPositions = planNodeLabels(visible.map(([id,n]) => ({
        id, x:n.x, y:n.y, r:1.5 + Math.sqrt(n.passes/maxP)*2.5,
        name:n.name.split(' ').pop()
      })), {width:PW,height:PH});
      const labelById = new Map(labelPositions.map(label=>[label.id,label]));

      visible.forEach(([key, node], i) => {
        const r = 1.5 + Math.sqrt(node.passes/maxP)*2.5;
        const isSelected = state.selectedKey === key;
        const g = nG.append('g').attr('class','pn-node').attr('data-key', key)
          .attr('role','button').attr('tabindex',0)
          .attr('aria-label', node.name + ': olay ilişkilerini incele').style('cursor','pointer');

        // Seçim durumunda renk kodlaması
        let nodeFill = '#0A0C10', nodeStroke = accent, nodeStrokeW = 0.35, glowFilter = null;
        if (isSelected) {
          nodeFill = C.neon; nodeStroke = C.neon; nodeStrokeW = 0.6;
          glowFilter = 'url(#'+pnScope+'-glow)';
        } else if (state.selectedKey) {
          // Komşu mu? Pas verdiği mi, aldığı mı?
          const isTarget = state.data.edges.some(e => e.from === state.selectedKey && e.to === key);
          const isSource = state.data.edges.some(e => e.to === state.selectedKey && e.from === key);
          if (isTarget) { nodeStroke = C.neon; nodeStrokeW = 0.55; }       // bu oyuncu pas alıyor
          else if (isSource) { nodeStroke = C.orange; nodeStrokeW = 0.55; } // bu oyuncu pas veriyor
        }

        if (node.is_gk) {
          g.append('rect').attr('x', node.x - r*0.7).attr('y', node.y - r*0.7)
            .attr('width', r*1.4).attr('height', r*1.4)
            .attr('fill', nodeFill).attr('stroke', nodeStroke)
            .attr('stroke-width', nodeStrokeW).attr('stroke-dasharray','0.8 0.4')
            .attr('filter', glowFilter);
        } else {
          g.append('circle').attr('cx',node.x).attr('cy',node.y).attr('r',r)
            .attr('fill', nodeFill).attr('stroke', nodeStroke)
            .attr('stroke-width', nodeStrokeW)
            .attr('filter', glowFilter);
        }

        // Etiketler ayrı, en üst katmanda; düğüm çemberlerinin üstüne asla binmez
        const label = labelById.get(key);
        const t = lG.append('text').attr('class','pn-label').attr('data-key', key)
          .attr('x',label.x).attr('y',label.y)
          .attr('text-anchor',label.anchor).attr('fill', node.is_gk ? C.orange : C.text)
          .attr('font-size', 2.2).attr('font-family', 'JetBrains Mono')
          .attr('stroke', '#08090B').attr('stroke-width', 0.6)
          .attr('paint-order', 'stroke')
          .attr('font-weight', isSelected ? 600 : 400)
          .style('cursor','pointer')
          .text(node.name.split(' ').pop());

        // Tıklama — kalıcı seçim
        g.on('keydown', ev => { if (ev.key==='Enter' || ev.key===' ') { ev.preventDefault(); g.dispatch('click'); } });
        const pick = (ev) => {
          ev.stopPropagation();
          state.selectedKey = state.selectedKey === key ? null : key;
          applyFocus();
          animateFlows(state.selectedKey);
          renderPartners(state.selectedKey);
        };
        g.on('click', pick);
        t.on('click', pick);
      });

      // Boş alana tıklayınca seçimi temizle
      svg.on('click', () => {
        if (state.selectedKey) {
          state.selectedKey = null;
          applyFocus();
          animateFlows(null);
          renderPartners(null);
        }
      });

      // Önceki seçim varsa sınıfları ve akışı yeniden uygula
      applyFocus();
      if (state.selectedKey) {
        animateFlows(state.selectedKey);
        renderPartners(state.selectedKey);
      }

      // Marquee: somut pas sayıları
      let txt;
      if (state.selectedKey) {
        // Oyuncu seçiliyse onun hikayesi
        const key = state.selectedKey;
        const node = state.data.nodes[key];
        const outE = edges.filter(e => e.from === key).sort((a,b) => b.weight - a.weight);
        const inE = edges.filter(e => e.to === key).sort((a,b) => b.weight - a.weight);
        const contrib = state.data.contributions?.[key];
        const ob = contrib?.off_breakdown || {};
        const created = Object.entries(ob).filter(([k,v]) => v > 0).map(([k,v]) => `${k}: ${v}`).join(' · ') || 'yaratım verisi yok';
        const outTxt = outE.slice(0,3).map(e => `${state.data.nodes[e.to]?.name.split(' ').pop()} (${e.weight})`).join(', ') || '—';
        const inTxt = inE.slice(0,3).map(e => `${state.data.nodes[e.from]?.name.split(' ').pop()} (${e.weight})`).join(', ') || '—';
        txt = `${escapeHtml(node.name)} · ${node.passes} pas etiketi   ✦   → Pas verdikleri: ${outTxt}   ✦   ← Pas kaynakları: ${inTxt}   ✦   SAĞLAYICI METRİKLERİ: ${created}`;
      } else {
        const topEdges = edges.slice().sort((a,b) => (b.weight||0) - (a.weight||0)).slice(0, 5);
        const topText = topEdges.map(e => {
          const s = state.data.nodes[e.from]?.name.split(' ').pop();
          const d = state.data.nodes[e.to]?.name.split(' ').pop();
          return `${s} — ${d} (${e.weight} ${isVerified() ? 'doğrulanmış bağlantı' : 'aday eşleşme'})`;
        }).join('   ✦   ');
        const totalPasses = visible.reduce((s,[_,n]) => s + (n.passes||0), 0);
        txt = `${state.team} · ${totalPasses} pas etiketi   ✦   En belirgin imza: ${topText}`;
      }
      if (state.data.meta?.ticker_lines?.length) {
        const _tl = state.data.meta.ticker_lines.filter(l => l.team === state.team);
        if (_tl.length) {
          txt = `${state.team}   ✦   ${_tl.map(l => l.text).join('   ✦   ')}`;
        }
      }
      updateActiveBars();
      mq.replaceChildren();
      for (let j=0;j<2;j++) { const span=document.createElement('span'); span.textContent=txt; mq.appendChild(span); }

    } catch (err) {
      console.error('PN error:', err);
    }
  }

  teamBtns.forEach(btn => btn.addEventListener('click', () => {
    teamBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.team = btn.dataset.team;
    state.subsActive = false;
    state.selectedKey = null;
    subsBtn.classList.remove('active');
    subsBtn.textContent = 'DEĞİŞENLER';
    renderPartners(null);
    render();
  }));

  subsBtn.addEventListener('click', () => {
    state.subsActive = !state.subsActive;
    state.selectedKey = null;
    subsBtn.classList.toggle('active', state.subsActive);
    subsBtn.textContent = state.subsActive ? '11' : 'DEĞİŞENLER';

    renderPartners(null);
    render();
  });

  const controller = new AbortController();
  const ready = fetch(opts.dataUrl || '/assets/data/pass_network_receivers.json', { signal: controller.signal })
    .then(r => { if (!r.ok) throw new Error('HTTP '+r.status); return r.json(); })
    .then(data => {
      state.data = sanitizePassNetwork(data);
      wrap.querySelector('.pn-evidence').textContent = state.data._presentation_evidence.disclosure;
      const teams = [...new Set(Object.values(state.data.nodes).map(n=>n.team))];
      if (teams.length !== 2) throw new Error('İki takım bulunamadı');
      const preferred = teams.includes(opts.initialTeam) ? opts.initialTeam
        : teams.includes('Galatasaray') ? 'Galatasaray' : teams[0];
      const displayTeams = [preferred, ...teams.filter(t=>t!==preferred)];
      teamBtns.forEach((b,i)=>{ b.dataset.team=displayTeams[i]; b.textContent=displayTeams[i].toLocaleUpperCase('tr-TR'); b.classList.toggle('active',i===0); });
      state.team = displayTeams[0];
      drawPitch();
      render();
      if (window.matchMedia?.('(max-width:680px)')?.matches) {
        requestAnimationFrame(() => {
          if (controller.signal.aborted) return;
          const stage=wrap.querySelector('.pn-stage');
          stage.scrollLeft=initialScrollOffset(stage.scrollWidth,stage.clientWidth);
        });
      }
    })
    .catch(err => {
      if (err.name === 'AbortError') return;
      wrap.querySelector('.pn-evidence').textContent = 'İlişki verisi kullanılamıyor: '+err.message;
      countEl.textContent = 'Veri hatası';
      stopAnim();
      console.error('PN data:',err);
    });
  const instance = {ready, destroy() { controller.abort(); stopAnim(); wrap.remove(); if (mounted.get(root)===instance) mounted.delete(root); }};
  mounted.set(root,instance);
  return instance;
}
