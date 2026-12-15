// HPA: Formation Gallery — publication_authorized=false; review_required=true
// Kanıt sınırı: Diziliş koordinatları şablon/örnek görünüm içindir; doğrulanmamış xG veya olasılık üretmez.
let catalogApi, sceneApi;
(function() {
  const POS = {
    '4-3-3': {
      dengeli:  [[138,45],[110,18],[118,36],[118,54],[110,72],[80,22],[86,45],[80,68],[38,20],[30,45],[38,70]],
      ofansif:  [[138,45],[102,18],[110,36],[110,54],[102,72],[68,22],[74,45],[68,68],[26,19],[20,45],[26,71]],
      defansif: [[138,45],[116,18],[124,36],[124,54],[116,72],[90,22],[96,45],[90,68],[54,22],[46,45],[54,68]]
    },
    '4-2-3-1': {
      dengeli:  [[138,45],[110,18],[118,36],[118,54],[110,72],[86,31],[86,59],[60,19],[60,45],[60,71],[28,45]],
      ofansif:  [[138,45],[102,18],[110,36],[110,54],[102,72],[74,31],[74,59],[48,19],[48,45],[48,71],[18,45]],
      defansif: [[138,45],[116,18],[124,36],[124,54],[116,72],[96,31],[96,59],[70,21],[70,45],[70,69],[38,45]]
    },
    '4-4-2': {
      dengeli:  [[138,45],[114,16],[118,35],[118,55],[114,74],[78,14],[84,35],[84,55],[78,76],[36,34],[36,56]],
      ofansif:  [[138,45],[104,16],[108,35],[108,55],[104,74],[64,13],[70,35],[70,55],[64,77],[22,34],[22,56]],
      defansif: [[138,45],[120,17],[124,36],[124,54],[120,73],[96,15],[100,36],[100,54],[96,75],[54,35],[54,55]]
    },
    '3-5-2': {
      dengeli:  [[138,45],[108,19],[108,45],[108,71],[76,14],[84,28],[84,45],[84,62],[76,76],[34,33],[34,57]],
      ofansif:  [[138,45],[98,19],[98,45],[98,71],[64,14],[72,28],[72,45],[72,62],[64,76],[22,33],[22,57]],
      defansif: [[138,45],[114,19],[114,45],[114,71],[86,14],[94,28],[94,45],[94,62],[86,76],[48,33],[48,57]]
    }
  };

  const DATA = {
    '4-3-3': {
      dengeli:  { team:'Barcelona', season:'2010–11', coach:'Guardiola', stat:'UCL + La Liga', xi:['Valdés','Alves','Piqué','Puyol','Abidal','Busquets','Xavi','Iniesta','Pedro','Messi','Villa'] },
      ofansif:  { team:'Ajax', season:'1971–73', coach:'Kovacs', stat:'Avrupa Kupası x3', xi:['Stuy','Suurbier','Blankenburg','Hulshoff','Krol','Neeskens','Haan','Cruyff','Swart','Rep','Keizer'] },
      defansif: { team:'Chelsea', season:'2004–05', coach:'Mourinho', stat:'PL · 15 gol yedi', xi:['Čech','Ferreira','Terry','Carvalho','Gallas','Makélélé','Lampard','Tiago','Cole','Drogba','Duff'] }
    },
    '4-2-3-1': {
      dengeli:  { team:'Bayern', season:'2019–20', coach:'Flick', stat:'Treble · 6 kupa', xi:['Neuer','Pavard','Boateng','Alaba','Davies','Kimmich','Goretzka','Gnabry','Müller','Coman','Lewandowski'] },
      ofansif:  { team:'Real Madrid', season:'2016–17', coach:'Zidane', stat:'La Liga + UCL', xi:['Navas','Carvajal','Ramos','Varane','Marcelo','Casemiro','Modrić','Kroos','Bale','Benzema','Ronaldo'] },
      defansif: { team:'Atlético', season:'2013–14', coach:'Simeone', stat:'La Liga · 26 gol yedi', xi:['Courtois','Juanfran','Miranda','Godín','Luis','Gabi','Tiago','Koke','Turan','Costa','Villa'] }
    },
    '4-4-2': {
      dengeli:  { team:'Man United', season:'1998–99', coach:'Ferguson', stat:'Treble', xi:['Schmeichel','Neville','Stam','Johnsen','Irwin','Beckham','Keane','Scholes','Giggs','Yorke','Cole'] },
      ofansif:  { team:'Milan', season:'1988–89', coach:'Sacchi', stat:'Avrupa Kupası', xi:['Galli','Tassotti','Baresi','Costacurta','Maldini','Ancelotti','Rijkaard','Donadoni','Gullit','Basten','Massaro'] },
      defansif: { team:'Leicester', season:'2015–16', coach:'Ranieri', stat:'PL · 5000/1 şampiyon', xi:['Schmeichel','Simpson','Morgan','Huth','Fuchs','Mahrez','Drinkwater','Kanté','Albrighton','Vardy','Okazaki'] }
    },
    '3-5-2': {
      dengeli:  { team:'Inter', season:'2020–21', coach:'Conte', stat:'Serie A · 91 puan', xi:['Handanović','Škriniar','Vrij','Bastoni','Hakimi','Barella','Brozović','Eriksen','Perišić','Martínez','Lukaku'] },
      ofansif:  { team:'Atalanta', season:'2019–20', coach:'Gasperini', stat:'Serie A 3. · 98 gol', xi:['Gollini','Toloi','Palomino','Djimsiti','Hateboer','Roon','Freuler','Gosens','Iličić','Zapata','Gómez'] },
      defansif: { team:'Juventus', season:'2015–16', coach:'Allegri', stat:'Serie A · 5 yıl', xi:['Buffon','Barzagli','Bonucci','Chiellini','Lichtsteiner','Marchisio','Pirlo','Pogba','Evra','Tévez','Morata'] }
    }
  };

  catalogApi = () => Object.entries(DATA).flatMap(([family, variants]) => Object.entries(variants).map(([variant, d]) => ({id: family + ':' + variant, family, team:d.team, coach:d.coach, season:d.season})));
  sceneApi = (id, phase) => {
    const entry = catalogApi().find(t => t.id === id);
    if (!entry || !Object.hasOwn(POS[entry.family], phase)) throw new RangeError('Unknown selection');
    const d = DATA[entry.family][id.split(':')[1]];
    return {...entry, xi:[...d.xi], positions:POS[entry.family][phase].map(p=>[...p]), phase, evidence:'CONCEPTUAL_TEMPLATE'};
  };
  const STYLES = ['dengeli', 'ofansif', 'defansif'];
  const LABEL = { dengeli: 'Referans şekil', ofansif: 'Genişleme modeli', defansif: 'Daralma modeli' };
  const CYCLE_MS = 4500;
  const ANIM_MS = 1200;

  function prefersReducedMotion() {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function shortName(full) {
    const parts = String(full || '').trim().split(/\s+/);
    const name = parts.length === 1 ? parts[0] : parts[parts.length - 1];
    if (name.length > 9) return `${name.slice(0, 8)}.`;
    return name;
  }

  function buildPitch() {
    return `<svg viewBox="0 0 150 90" preserveAspectRatio="xMidYMid meet" class="hpa-formgal-svg">
      <rect x="0" y="0" width="150" height="90" fill="none" stroke="rgba(248,246,240,0.1)" stroke-width="0.4"/>
      <line x1="75" y1="0" x2="75" y2="90" stroke="rgba(248,246,240,0.08)" stroke-width="0.35"/>
      <circle cx="75" cy="45" r="12" fill="none" stroke="rgba(248,246,240,0.08)" stroke-width="0.35"/>
      <circle cx="75" cy="45" r="1" fill="rgba(248,246,240,0.4)"/>
      <rect x="0" y="20" width="22" height="50" fill="none" stroke="rgba(248,246,240,0.08)" stroke-width="0.35"/>
      <rect x="128" y="20" width="22" height="50" fill="none" stroke="rgba(248,246,240,0.08)" stroke-width="0.35"/>
      <rect x="0" y="34" width="7" height="22" fill="none" stroke="rgba(248,246,240,0.08)" stroke-width="0.35"/>
      <rect x="143" y="34" width="7" height="22" fill="none" stroke="rgba(248,246,240,0.08)" stroke-width="0.35"/>
      <g class="hpa-fg-players"></g>
    </svg>`;
  }

  function buildCard(name) {
    return `<div class="hpa-formgal-card" data-name="${name}">
      <div class="hpa-formgal-head">
        <h3 class="hpa-formgal-name">${name}</h3>
        <span class="hpa-formgal-style" data-role="style">Referans şekil</span>
      </div>
      <label style="display:block;font-size:.85rem;margin:.5rem 0">Takım örneği <select data-role="team" style="display:block;width:100%;min-height:44px;background:#101720;color:#F4F2EC;border:1px solid #657066;font:inherit">${Object.entries(DATA[name]).map(([key,d])=>`<option value="${key}">${d.coach} · ${d.team}</option>`).join('')}</select></label>
      <label style="display:block;font-size:.85rem;margin:.5rem 0">Kavramsal şekil <select data-role="phase" style="display:block;width:100%;min-height:44px;background:#101720;color:#F4F2EC;border:1px solid #657066;font:inherit">${STYLES.map(key=>`<option value="${key}">${LABEL[key]}</option>`).join('')}</select></label>
      <p style="font-size:.8rem;line-height:1.4;color:inherit">Sentetik koordinatlar · Tarihsel kadro ve diziliş doğrulaması bekliyor.</p>
      <div class="hpa-formgal-pitch" data-role="pitch">${buildPitch()}</div>
      <div class="hpa-formgal-caption" data-role="caption"></div>
      <div class="hpa-formgal-progress"><div class="hpa-formgal-progress-fill" data-role="progress"></div></div>
    </div>`;
  }

  function renderPlayers(card, name, style, animate, cardState) {
    const g = card.querySelector('.hpa-fg-players');
    const data = DATA[name]?.[card.dataset.variant || 'dengeli'];
    const positions = POS[name]?.[style];
    if (!g || !data || !positions) return;

    if (cardState && cardState.rafId != null) {
      window.cancelAnimationFrame(cardState.rafId);
      cardState.rafId = null;
    }

    if (g.children.length === 0) {
      data.xi.forEach((player, i) => {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('r', '3');
        c.setAttribute('class', 'hpa-fg-player');
        c.setAttribute('cx', String(positions[i][0]));
        c.setAttribute('cy', String(positions[i][1]));
        g.appendChild(c);

        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('font-size', '2.4');
        t.setAttribute('font-family', 'JetBrains Mono, monospace');
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('class', 'hpa-fg-name');
        t.setAttribute('x', String(positions[i][0]));
        t.setAttribute('y', String(positions[i][1] + 6.5));
        t.textContent = shortName(player);
        g.appendChild(t);
      });
      return;
    }

    const circles = Array.from(g.querySelectorAll('.hpa-fg-player'));
    const texts = Array.from(g.querySelectorAll('.hpa-fg-name'));
    const starts = circles.map((c) => [
      parseFloat(c.getAttribute('cx')) || 0,
      parseFloat(c.getAttribute('cy')) || 0,
    ]);

    if (!animate || prefersReducedMotion()) {
      circles.forEach((c, i) => {
        c.setAttribute('cx', String(positions[i][0]));
        c.setAttribute('cy', String(positions[i][1]));
      });
      texts.forEach((t, i) => {
        t.setAttribute('x', String(positions[i][0]));
        t.setAttribute('y', String(positions[i][1] + 6.5));
        t.textContent = shortName(data.xi[i]);
      });
      return;
    }

    const t0 = performance.now();
    function frame(now) {
      if (!cardState || cardState.destroyed) return;
      const p = Math.min((now - t0) / ANIM_MS, 1);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      circles.forEach((c, i) => {
        c.setAttribute('cx', String(starts[i][0] + (positions[i][0] - starts[i][0]) * e));
        c.setAttribute('cy', String(starts[i][1] + (positions[i][1] - starts[i][1]) * e));
      });
      texts.forEach((t, i) => {
        t.setAttribute('x', String(starts[i][0] + (positions[i][0] - starts[i][0]) * e));
        t.setAttribute('y', String(starts[i][1] + (positions[i][1] - starts[i][1]) * e + 6.5));
      });
      if (p < 1) {
        cardState.rafId = window.requestAnimationFrame(frame);
      } else {
        cardState.rafId = null;
        texts.forEach((t, i) => {
          t.textContent = shortName(data.xi[i]);
        });
      }
    }
    cardState.rafId = window.requestAnimationFrame(frame);
  }

  function updateCaption(card, name, style) {
    const data = DATA[name]?.[card.dataset.variant || 'dengeli'];
    const cap = card.querySelector('[data-role="caption"]');
    if (!cap || !data) return;
    cap.innerHTML = `<div class="hpa-formgal-cap-team"><strong>${data.team}</strong><span class="hpa-formgal-cap-season">${data.season}</span></div><div class="hpa-formgal-cap-detail"><span class="hpa-formgal-cap-coach">${data.coach}</span><span class="hpa-formgal-cap-stat">Kavramsal örnek</span></div>`;
    if (!prefersReducedMotion()) {
      cap.style.animation = 'none';
      void cap.offsetWidth;
      cap.style.animation = 'hpaCaptionFade 0.5s ease-out';
    }
  }

  function mount(rootDoc = typeof document !== 'undefined' ? document : null) {
    if (!rootDoc || typeof rootDoc.getElementById !== 'function') {
      return { pause() {}, resume() {}, destroy() {} };
    }

    const track = rootDoc.getElementById('hpa-formgal-track');
    if (!track) {
      return { pause() {}, resume() {}, destroy() {} };
    }

    if (track.__hpa_formations_instance__) {
      return track.__hpa_formations_instance__;
    }

    track.innerHTML = Object.keys(POS).map(buildCard).join('');
    const cards = Array.from(track.querySelectorAll('.hpa-formgal-card'));
    const cardStates = new Map();
    const listeners = [];
    let paused = false;
    let destroyed = false;

    function clearCardTimers(st) {
      if (st.startTimeout != null) {
        window.clearTimeout(st.startTimeout);
        st.startTimeout = null;
      }
      if (st.timer != null) {
        window.clearInterval(st.timer);
        st.timer = null;
      }
      if (st.rafId != null) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
    }

    function applyStyle(card, style, animate) {
      const name = card.dataset.name;
      const st = cardStates.get(name);
      if (!st || st.destroyed) return;
      st.style = style;
      renderPlayers(card, name, style, animate, st);
      updateCaption(card, name, style);
      const styleBadge = card.querySelector('[data-role="style"]');
      if (styleBadge) styleBadge.textContent = LABEL[style];
      card.setAttribute('data-style', style);
      card.classList.toggle('is-ofansif', style === 'ofansif');
      card.classList.toggle('is-defansif', style === 'defansif');
    }

    function startCycle(card) {
      const name = card.dataset.name;
      const st = cardStates.get(name);
      if (!st || st.destroyed || paused) return;
      if (st.timer != null) {
        window.clearInterval(st.timer);
        st.timer = null;
      }

      const tick = () => {
        if (st.destroyed || paused) return;
        const currentStyle = STYLES[st.idx % STYLES.length];
        applyStyle(card, currentStyle, true);
        const p = card.querySelector('[data-role="progress"]');
        if (p && !prefersReducedMotion()) {
          p.style.transition = 'none';
          p.style.width = '0%';
          void p.offsetWidth;
          p.style.transition = `width ${CYCLE_MS}ms linear`;
          p.style.width = '100%';
        }
        st.idx = (st.idx + 1) % STYLES.length;
      };

      tick();
      if (!prefersReducedMotion()) {
        st.timer = window.setInterval(tick, CYCLE_MS);
      }
    }

    cards.forEach((card, idx) => {
      const name = card.dataset.name;
      const st = { style: 'dengeli', idx: 0, timer: null, startTimeout: null, rafId: null, destroyed: false };
      cardStates.set(name, st);
      applyStyle(card, 'dengeli', false);

      const team = card.querySelector('[data-role="team"]');
      const phase = card.querySelector('[data-role="phase"]');
      const onTeam = () => { card.dataset.variant = team.value; applyStyle(card, phase.value, false); };
      const onPhase = () => { applyStyle(card, phase.value, !paused); };
      team.addEventListener('change', onTeam);
      phase.addEventListener('change', onPhase);
      listeners.push({el:team,type:'change',fn:onTeam},{el:phase,type:'change',fn:onPhase});

      const onClick = (e) => {
        const c = e.target.closest('.hpa-fg-player');
        if (c && !prefersReducedMotion()) {
          c.classList.remove('hpa-fg-pulse');
          void c.offsetWidth;
          c.classList.add('hpa-fg-pulse');
        }
      };
      card.addEventListener('click', onClick);
      listeners.push({ el: card, type: 'click', fn: onClick });
    });

    const scrollEl = rootDoc.getElementById('hpa-formgal-scroll');
    const prevBtn = rootDoc.getElementById('hpa-formgal-prev');
    const nextBtn = rootDoc.getElementById('hpa-formgal-next');

    const scrollNext = (dir) => {
      if (!scrollEl) return;
      const firstCard = scrollEl.querySelector('.hpa-formgal-card');
      const step = firstCard ? firstCard.offsetWidth + 16 : 400;
      scrollEl.scrollBy({ left: dir * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    };

    if (prevBtn) {
      const onPrev = () => scrollNext(-1);
      prevBtn.addEventListener('click', onPrev);
      listeners.push({ el: prevBtn, type: 'click', fn: onPrev });
    }
    if (nextBtn) {
      const onNext = () => scrollNext(1);
      nextBtn.addEventListener('click', onNext);
      listeners.push({ el: nextBtn, type: 'click', fn: onNext });
    }

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.target === track) {
              if (!entry.isIntersecting && !paused) {
                cards.forEach((c) => {
                  const st = cardStates.get(c.dataset.name);
                  if (st) clearCardTimers(st);
                });
              } else if (entry.isIntersecting && !paused && !destroyed) {
                cards.forEach((c) => {
                  const st = cardStates.get(c.dataset.name);
                  if (st && st.timer == null) applyStyle(c, st.style, false);
                });
              }
            }
          }
        },
        { threshold: 0.1 }
      );
      io.observe(track);
    }

    const instance = {
      pause() {
        if (destroyed || paused) return;
        paused = true;
        cardStates.forEach((st) => clearCardTimers(st));
      },
      resume() {
        if (destroyed || !paused) return;
        paused = false;
        cards.forEach((c) => { const st=cardStates.get(c.dataset.name); if(st) applyStyle(c,st.style,false); });
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        paused = true;
        io?.disconnect();
        io = null;
        listeners.forEach(({ el, type, fn }) => {
          try { el.removeEventListener(type, fn); } catch (_) {}
        });
        listeners.length = 0;
        cardStates.forEach((st) => {
          st.destroyed = true;
          clearCardTimers(st);
        });
        cardStates.clear();
        track.innerHTML = '';
        delete track.__hpa_formations_instance__;
      },
    };

    track.__hpa_formations_instance__ = instance;
    return instance;
  }

  const defaultCtrl = mount(typeof document !== 'undefined' ? document : null);
  if (typeof window !== 'undefined') {
    window.__HPA_FORMATIONS__ = {
      mount,
      pause: () => defaultCtrl.pause(),
      resume: () => defaultCtrl.resume(),
      destroy: () => defaultCtrl.destroy(),
    };
  }
})();

// ── Actor Contract adapter ──
const FORMATIONS_ACTOR_ID = 'formations';

function attachFormationsActor(director) {
  if (!director || typeof director.register !== 'function') return null;
  const root = typeof document !== 'undefined'
    ? document.querySelector('[data-hub-formations], .hub-formations, .hpa-formgal')
    : null;
  if (!root) return null;
  director.register(FORMATIONS_ACTOR_ID, {
    el: root,
    async mount(ctx) {
      root.dataset.sceneActor = FORMATIONS_ACTOR_ID;
      root.style.setProperty('--pitch-aspect', String(ctx.pitch.aspectRatio)); // 105/68
      root.style.setProperty('--pitch-scale', 'equal');
    },
    async enter(mode, ctx) {
      root.dataset.sceneState = mode;
      root.classList.toggle('formations--static', !!ctx.reducedMotion);
    },
    async suspend() {
      root.dataset.sceneState = 'resting';
    },
  });
  return root;
}

export { attachFormationsActor, FORMATIONS_ACTOR_ID };

export const formationCatalog = () => catalogApi();
export const formationScene = (id, phase) => sceneApi(id, phase);
