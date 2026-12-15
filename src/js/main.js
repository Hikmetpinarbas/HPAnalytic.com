import SplitType from 'split-type';
import { destroyMatrixHero, initMatrixHero } from './matrix-hero.js';
import { initTacticalShowcase } from "./tactical-showcase.js";
import './live-marquee.js';
import './menu.js';
import './week-story.js';
import './mechanism.js';
import './explore.js';
import './dl-teaser.js';
import './lig.js';
import './oyuncular.js';
import './kars.js';
import { initJersey } from './jersey.js';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initPalette, initSectionIndicator, initScrollProgress } from './palette.js';
import { ease, duration, staggerProfiles } from './motion-tokens.js';
import { initMasthead } from './masthead.js';
import './hub-standings.js';
import './hub-europe.js';
import './hub-formations.js';
import './hub-spotlight.js';
import './hub-marketvalue.js';
import './core/hpa-cathedral-orchestrator.js';

gsap.registerPlugin(ScrollTrigger);

async function runPreloader() {
  const pre = document.getElementById('preloader');
  if (!pre) return;
  return new Promise(resolve => {
    const tl = gsap.timeline({ onComplete: () => { pre.style.display='none'; resolve(); } });
    pre.querySelectorAll('.pre-pitch path, .pre-pitch rect, .pre-pitch line, .pre-pitch circle').forEach(el => {
      const len = el.getTotalLength ? el.getTotalLength() : 200;
      el.style.strokeDasharray = len; el.style.strokeDashoffset = len;
      tl.to(el, { strokeDashoffset: 0, duration: 0.6, ease: ease.draw }, 0);
    });
    tl.to('.pre-letter', { y: 0, opacity: 1, duration: 0.5, stagger: staggerProfiles.fast.each, ease: ease.cinematic }, 0.15);
    const counter = pre.querySelector('.pre-count');
    const obj = { v: 0 };
    tl.to(obj, { v: 100, duration: 1.0, ease: ease.draw, onUpdate: () => { if (counter) counter.textContent = Math.round(obj.v) + '%'; } }, 0.1);
    tl.to(pre, { opacity: 0, duration: 0.4, ease: ease.exit }, '+=0.1');
  });
}

await runPreloader();

const lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, smoothTouch: false });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(time => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

initMasthead();

const dot = document.getElementById('cursor-dot');
const ring = document.getElementById('cursor-ring');
if (window.matchMedia('(hover:hover)').matches && dot && ring) {
  let mx = innerWidth/2, my = innerHeight/2, rx = mx, ry = my;
  addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
  const tick = () => {
    rx += (mx-rx)*0.15; ry += (my-ry)*0.15;
    dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
    ring.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
    requestAnimationFrame(tick);
  };
  tick();
  document.querySelectorAll('a, button, .carousel-card').forEach(el => {
    el.addEventListener('mouseenter', () => ring.classList.add('on-hover'));
    el.addEventListener('mouseleave', () => ring.classList.remove('on-hover'));
  });
  document.querySelectorAll('[data-cursor]').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.dataset.cursor = el.dataset.cursor);
    el.addEventListener('mouseleave', () => document.body.dataset.cursor = '');
  });
}

const heroTl = gsap.timeline({ defaults: { ease: ease.cinematic } });
heroTl.from('.logo, .status, .nav a', { y: -20, opacity: 0, duration: duration.reveal, stagger: staggerProfiles.fast.each }, 0.1);
heroTl.from('.hero-kicker', { y: 20, opacity: 0, duration: duration.reveal }, 0.2);
heroTl.to('.hero h1 .word', { y: 0, duration: duration.cinematic, stagger: staggerProfiles.slow.each }, 0.3);
heroTl.to('.hero-lede', { opacity: 1, y: 0, duration: duration.reveal }, 0.9);
heroTl.to('.hero-meta', { opacity: 1, duration: duration.reveal }, 1.1);

gsap.utils.toArray('.section, .glossary-group, .carousel-card').forEach(el => {
  gsap.from(el, { scrollTrigger: { trigger: el, start: 'top 88%' }, y: 30, opacity: 0, duration: duration.reveal, ease: ease.editorial });
});

// ═══ SİNEMATİK MİKRO-ETKİLEŞİMLER ═══

// Nav hover — neon glow pulse
if (window.matchMedia('(hover:hover)').matches) {
  document.querySelectorAll('.nav-link, .nav-btn, .lab-tab, .cmd-btn, .type-chip, .filter-btn, .pl-pill, .pl-chip').forEach(el => {
    el.addEventListener('mouseenter', () => {
      gsap.to(el, { scale: 1.04, duration: duration.ui, ease: ease.data, overwrite: true });
    });
    el.addEventListener('mouseleave', () => {
      gsap.to(el, { scale: 1, duration: duration.ui, ease: ease.ui, overwrite: true });
    });
  });

  // Card hover — sinematik kaldırma
  document.querySelectorAll('.art-card, .article-card, .carousel-card, .featured-card').forEach(el => {
    el.addEventListener('mouseenter', () => {
      gsap.to(el, { y: -3, duration: duration.ui, ease: ease.editorial, overwrite: true });
    });
    el.addEventListener('mouseleave', () => {
      gsap.to(el, { y: 0, duration: duration.ui, ease: ease.editorial, overwrite: true });
    });
  });
}

// Viz konteynerleri — saha inşası gibi sinematik giriş
gsap.utils.toArray('[data-viz], [data-visual-body]').forEach(el => {
  ScrollTrigger.create({
    trigger: el,
    start: 'top 85%',
    once: true,
    onEnter: () => {
      gsap.fromTo(el,
        { opacity: 0, y: 30, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: duration.cinematic, ease: ease.cinematic }
      );
      el.classList.add('viz-active');
      const svgPaths = el.querySelectorAll('svg path, svg line, svg polyline');
      if (svgPaths.length && svgPaths.length < 200) {
        svgPaths.forEach(p => {
          const len = p.getTotalLength ? p.getTotalLength() : 200;
          if (len > 0 && len < 5000) {
            gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
            gsap.to(p, { strokeDashoffset: 0, duration: duration.cinematic, ease: ease.draw, delay: 0.2 });
          }
        });
      }
    },
  });
});

document.querySelectorAll('.filter-group').forEach(group => {
  const ind = group.querySelector('.filter-indicator');
  const btns = group.querySelectorAll('.filter-btn');
  if (!ind || !btns.length) return;
  const update = (btn, animate = true) => {
    const gr = group.getBoundingClientRect(), br = btn.getBoundingClientRect();
    const opts = { x: br.left - gr.left, width: br.width, duration: animate ? duration.ui : 0, ease: ease.cinematic };
    if (animate) gsap.to(ind, opts); else gsap.set(ind, opts);
  };
  const active = group.querySelector('.filter-btn.active') || btns[0];
  requestAnimationFrame(() => { ind.style.opacity = '1'; update(active, false); });
  btns.forEach(btn => btn.addEventListener('click', () => {
    btns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); update(btn);
  }));
  window.addEventListener('resize', () => update(group.querySelector('.filter-btn.active') || btns[0], false));
});

document.querySelectorAll('.carousel').forEach(c => {
  let down = false, sx = 0, ss = 0, moved = 0;
  c.addEventListener('pointerdown', e => {
    if (e.target.closest('a, button')) return;
    down = true; moved = 0; sx = e.clientX; ss = c.scrollLeft; c.style.cursor = 'grabbing';
  });
  c.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; moved = Math.abs(dx); c.scrollLeft = ss - dx * 1.2; });
  const end = () => { down = false; c.style.cursor = 'grab'; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', end);
  c.addEventListener('click', e => { if (moved > 6) e.preventDefault(); }, true);
});

const journalData = [
  { tag: 'Mekanizma · 22.10.2026', title: 'Beşiktaş 2–2 Palace: Skoru ceza sahası önündeki <em>son 15 metre</em> belirledi.', meta: '70 hücum · 4 şut · 2 gol', badge: '🟢 Doğrulanmış', cls: '' },
  { tag: 'Mekanizma · 24.10.2026', title: 'Lille 2–4 Galatasaray: Farklı gol yolları, sürdürülebilir <em>davranış</em>.', meta: '4 gol · 3 farklı yol', badge: '🟢 Doğrulanmış', cls: 'is-orange' },
  { tag: 'Analiz · 20.10.2026', title: 'Fenerbahçe 2–2 Slavia: Rakip yanıtı, ilk planın değerini nasıl değiştirdi?', meta: 'Adaptation · Karşı kanıt', badge: '🟡 Proxy', cls: '' },
  { tag: 'Manifesto · 19.10.2026', title: 'Tracking aramayın: On-ball veri düşündüğünüzden <em>fazlasını</em> anlatır.', meta: 'Claim ceiling · Karar değeri', badge: '🟢 Doğrulanmış', cls: 'is-orange' },
  { tag: 'Hipotez · 18.10.2026', title: 'Yüksek hat, düşük risk: modern presin anatomisi — <em>test edilecek</em> çerçeve.', meta: 'Yanlışsam ne görmeliyim?', badge: '🔴 Hipotez', cls: '' },
];
const carousel = document.getElementById('journal-carousel');
if (carousel) {
  carousel.innerHTML = journalData.map(d => `
    <article class="carousel-card ${d.cls}">
      <span class="tag">${d.tag}</span>
      <h3>${d.title}</h3>
      <div class="meta"><span>${d.meta}</span><span class="badge ${d.cls ? 'proxy' : ''}">${d.badge}</span></div>
    </article>
  `).join('');
}

const clock = document.getElementById('footer-clock');
if (clock) {
  const tick = () => { clock.textContent = new Date().toLocaleString('tr-TR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }); };
  tick(); setInterval(tick, 60000);
}

initPalette();
initSectionIndicator();
initScrollProgress();

// ScrollTrigger.create({
//   trigger: '#radar-container',
//   start: 'top 90%',
//   once: true,
// });
// 
// ScrollTrigger.create({
//   trigger: '#passnet-container',
//   start: 'top 90%',
//   once: true,
//   onEnter: () => initPassNet('passnet-container', 'passnet-filters'),
// });

console.log('✓ HP//Analytic v2.0 — 3 GRAFİK HAZIR');

document.querySelectorAll('.lab-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.lab-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.lab-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    const t = document.getElementById(tab.dataset.target);
    if (t) t.classList.add('active');
  });
});

// Resmi lig tabloları


// Efsane formalar


// Hero saha + pas sekansı

// === Güvenli boot: HMR sonrası da çalışır ===
function bootAll() {
  initTacticalShowcase();
  initMatrixHero();
  if(document.getElementById('jersey-deck')?.dataset.ready!=='1') initJersey('jersey-deck');
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAll);
} else {
  bootAll();
}
if (import.meta && import.meta.hot) {
  import.meta.hot.accept(() => { bootAll(); });
  import.meta.hot.dispose(() => { destroyMatrixHero(); });
}




// HPAnalytic — interaktif görseller


// ═══ PREMIUM INIT (SplitType) ═══
document.addEventListener('DOMContentLoaded', () => {
    const heroTitle = document.querySelector('.matrix-hero-title');
    if (heroTitle && typeof gsap !== 'undefined' && typeof SplitType !== 'undefined') {
        const split = new SplitType(heroTitle, { types: 'words,chars' });
        gsap.from(split.chars, { y: 50, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.03, delay: 0.2 });
    }
});
// ═══ PREMIUM INIT SONU ═══



// ═══ HPA: bar chart anim (The Pudding ilhamı) ═══
document.addEventListener('DOMContentLoaded', () => {
  const bars = document.querySelectorAll('.dl-bar');
  if (!bars.length) return;

  bars.forEach(bar => {
    bar.style.transformOrigin = 'bottom';
    bar.addEventListener('mouseenter', () => { bar.style.filter = 'brightness(1.35)'; });
    bar.addEventListener('mouseleave', () => { bar.style.filter = ''; });
  });

  const animateBars = () => {
    bars.forEach((bar, i) => {
      const targetH = (bar.dataset.h || '50') + '%';
      setTimeout(() => { bar.style.height = targetH; }, i * 110);
    });
  };

  const chart = document.querySelector('.dl-bar-chart');
  if (!chart) return;

  // HPA fix: setTimeout fallback + esnek trigger (mobil garantili)
  let done = false;
  const runOnce = () => { if (!done) { done = true; animateBars(); } };
  setTimeout(runOnce, 500);
  if (typeof ScrollTrigger !== 'undefined') {
    ScrollTrigger.create({ trigger: chart, start: 'top 95%', once: true, onEnter: runOnce });
  }
  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { runOnce(); io.disconnect(); } });
    }, { threshold: 0.15 });
    io.observe(chart);
  }
});

// ═══ HPA: son analizler carousel okları ═══
document.addEventListener('DOMContentLoaded', () => {
  const wrapper = document.querySelector('.son-analizler-wrapper');
  if (!wrapper) return;
  const scroll = wrapper.querySelector('.son-analizler-scroll');
  const prev = wrapper.querySelector('.carousel-prev');
  const next = wrapper.querySelector('.carousel-next');
  if (!scroll || !prev || !next) return;

  const step = 336;
  prev.addEventListener('click', () => scroll.scrollBy({ left: -step, behavior: 'smooth' }));
  next.addEventListener('click', () => scroll.scrollBy({ left: step, behavior: 'smooth' }));

  [prev, next].forEach(btn => {
    btn.addEventListener('mouseenter', () => {
      btn.style.background = 'rgba(180,255,57,0.15)';
      btn.style.borderColor = '#B4FF39';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background = 'rgba(10,10,12,0.9)';
      btn.style.borderColor = 'rgba(180,255,57,0.3)';
    });
  });
});

// ═══ HPA: scroll-fade + sayaç ═══
document.addEventListener('DOMContentLoaded', () => {
  if (typeof gsap === 'undefined') return;
  const ST = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger : null;

  // Sayaç: 325 / 163 / 18
  document.querySelectorAll('span').forEach(span => {
    const t = span.textContent.trim();
    if (t === '325' || t === '163' || t === '18') {
      const n = parseInt(t, 10);
      const proxy = { v: 0 };
      const play = () => gsap.to(proxy, {
        v: n, duration: 1.6, ease: 'power2.out',
        onUpdate: () => { span.textContent = Math.floor(proxy.v); },
        onComplete: () => { span.textContent = n; }
      });
      span.textContent = '0';
      if (ST) ST.create({ trigger: span, start: 'top 90%', once: true, onEnter: play });
      else setTimeout(play, 400);
    }
  });

  // Bölüm fade-in
  document.querySelectorAll('main > section').forEach(section => {
    const h2 = section.querySelector('h2');
    if (!h2) return;
    const blocks = section.querySelectorAll(':scope > div, :scope > p');
    const play = () => {
      if (!h2.dataset.hpaSplit) gsap.from(h2, { y: 40, opacity: 0, duration: 1.0, ease: 'power3.out' });
      if (blocks.length) gsap.from(blocks, { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.15 });
    };
    if (ST) ST.create({ trigger: section, start: 'top 82%', once: true, onEnter: play });
    else setTimeout(play, 600);
  });
});

// ═══ HPA: section-hpa-in (kicker + underline trigger) ═══
document.addEventListener('DOMContentLoaded', () => {
  const sections = document.querySelectorAll('main > section');
  if (!sections.length) return;

  const trigger = (s) => s.classList.add('hpa-in');

  if (typeof ScrollTrigger !== 'undefined') {
    sections.forEach(s => {
      ScrollTrigger.create({
        trigger: s, start: 'top 78%', once: true,
        onEnter: () => trigger(s)
      });
    });
  } else if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { trigger(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.15 });
    sections.forEach(s => io.observe(s));
  } else {
    sections.forEach(trigger);
  }
});

// ═══ HPA: award-finish (progress + h2 word reveal + hero parallax) ═══
document.addEventListener('DOMContentLoaded', () => {
  // 1) Scroll progress bar
  if (!document.getElementById('hpa-progress')) {
    const pb = document.createElement('div');
    pb.id = 'hpa-progress';
    document.body.appendChild(pb);
    let ticking = false;
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const p = h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0;
      pb.style.width = p + '%';
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // 2) H2 word reveal
  if (typeof SplitType !== 'undefined' && typeof gsap !== 'undefined') {
    document.querySelectorAll('main > section h2').forEach((h2, idx) => {
      if (h2.dataset.hpaSplit) return;
      h2.dataset.hpaSplit = '1';
      let split;
      try { split = new SplitType(h2, { types: 'words' }); }
      catch (e) { return; }
      if (!split.words || !split.words.length) return;
      gsap.set(split.words, { yPercent: 105, opacity: 0, display: 'inline-block' });
      const play = () => gsap.to(split.words, {
        yPercent: 0, opacity: 1, duration: 0.95,
        ease: 'power3.out', stagger: 0.055
      });
      if (typeof ScrollTrigger !== 'undefined') {
        ScrollTrigger.create({ trigger: h2, start: 'top 82%', once: true, onEnter: play });
      } else {
        setTimeout(play, 400 + idx * 120);
      }
    });
  }

  // 3) Hero canvas parallax + meta fade
  if (typeof ScrollTrigger !== 'undefined') {
    const hero = document.querySelector('.hero-diary');
    if (hero) {
      const canvas = document.getElementById('matrix-canvas');
      const meta = hero.querySelector('.hero-meta');
      ScrollTrigger.create({
        trigger: hero, start: 'top top', end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          if (canvas) canvas.style.transform = 'translateY(' + (p * 60) + 'px)';
          if (meta) meta.style.opacity = Math.max(0, 1 - p * 1.6);
        }
      });
    }
  }
});

// ═══ HPA: section-numbers (Matrix scramble watermark) ═══
document.addEventListener('DOMContentLoaded', () => {
  const skip = ['hero-diary', 'jersey-section', 'hpa-logline'];
  const sections = Array.from(document.querySelectorAll('main > section'))
    .filter(s => !skip.some(k => s.classList.contains(k)));

  sections.forEach((s, i) => {
    s.classList.add('hpa-num-host');
    const kicker = s.querySelector(':scope > span[style*="uppercase"], :scope > div > span[style*="uppercase"]');
    if (kicker) kicker.classList.add('hpa-kicker');
    const span = document.createElement('span');
    span.className = 'hpa-num';
    span.textContent = '00';
    s.insertBefore(span, s.firstChild);

    const target = String(i + 1).padStart(2, '0');
    const chars = '01#*<>/';
    let running = false;

    const scramble = () => {
      if (running) return;
      running = true;
      let frame = 0;
      const total = 22;
      const iv = setInterval(() => {
        frame++;
        if (frame >= total) {
          clearInterval(iv);
          span.textContent = target;
          span.classList.add('hpa-num-final');
          return;
        }
        span.textContent = target.split('').map(() =>
          chars[Math.floor(Math.random() * chars.length)]
        ).join('');
      }, 38);
    };

    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.create({ trigger: s, start: 'top 72%', once: true, onEnter: scramble });
    } else if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(e => { if (e.isIntersecting) { scramble(); io.disconnect(); } });
      }, { threshold: 0.15 });
      io.observe(s);
    } else {
      setTimeout(scramble, 600 + i * 200);
    }
  });
});

// ═══ HPA: text-scramble on arrow links ═══
document.addEventListener('DOMContentLoaded', () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/#*';
  document.querySelectorAll('a').forEach(a => {
    if (a.dataset.hpaScramble) return;
    const original = a.textContent;
    if (!original || (!original.includes('→') && !original.includes('←'))) return;
    a.dataset.hpaScramble = '1';
    let raf = null;
    const reset = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      a.textContent = original;
    };
    a.addEventListener('mouseenter', () => {
      let frame = 0;
      const total = 20;
      if (raf) cancelAnimationFrame(raf);
      const run = () => {
        frame++;
        if (frame >= total) { a.textContent = original; raf = null; return; }
        const p = frame / total;
        a.textContent = original.split('').map((c, i) => {
          if (c === '→' || c === '←' || c === ' ') return c;
          if (i / original.length < p) return c;
          return chars[Math.floor(Math.random() * chars.length)];
        }).join('');
        raf = requestAnimationFrame(run);
      };
      run();
    });
    a.addEventListener('mouseleave', reset);
    a.addEventListener('blur', reset);
  });
});

// ═══ HPA: magnetic carousel arrows ═══
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.carousel-arrow').forEach(btn => {
    if (btn.dataset.hpaMag) return;
    btn.dataset.hpaMag = '1';
    btn.addEventListener('mousemove', (e) => {
      const r = btn.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.35;
      const y = (e.clientY - r.top - r.height / 2) * 0.35;
      btn.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
    });
  });
});

// ═══ HPA: trailer-cut — bölüm ilk girişte ince flash ═══
document.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes hpaTrailerFlash {
      0% { opacity: 0.4; }
      40% { opacity: 0.08; }
      100% { opacity: 0; }
    }
    .hpa-flash {
      position: absolute;
      inset: 0;
      background: radial-gradient(ellipse at top, #B4FF39, transparent 70%);
      pointer-events: none;
      opacity: 0;
      z-index: 5;
    }
    .hpa-flash.play {
      animation: hpaTrailerFlash 0.9s ease-out forwards;
    }
  `;
  document.head.appendChild(style);

  const sections = document.querySelectorAll('main > section');
  sections.forEach(s => {
    const flash = document.createElement('div');
    flash.className = 'hpa-flash';
    s.appendChild(flash);
    const play = () => {
      flash.classList.add('play');
      setTimeout(() => { flash.classList.remove('play'); flash.remove(); }, 1000);
    };
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.create({ trigger: s, start: 'top 70%', once: true, onEnter: play });
    } else if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } });
      }, { threshold: 0.15 });
      io.observe(s);
    }
  });
});

// ═══ HPA: bar-force — kesin çalışan bar animasyon ═══
document.addEventListener('DOMContentLoaded', () => {
  const bars = document.querySelectorAll('.dl-bar');
  if (!bars.length) return;

  bars.forEach((bar, i) => {
    const targetH = (bar.dataset.h || '50') + '%';
    bar.style.setProperty('--hpa-target', targetH);
    bar.style.height = '0';
  });

  const play = () => {
    bars.forEach((bar, i) => {
      setTimeout(() => {
        bar.classList.add('hpa-bar-in');
        bar.style.height = bar.style.getPropertyValue('--hpa-target');
      }, i * 110);
    });
  };

  const chart = document.querySelector('.dl-bar-chart');
  let done = false;
  const once = () => { if (done) return; done = true; play(); };
  setTimeout(once, 400);
  if (typeof IntersectionObserver !== 'undefined' && chart) {
    const io = new IntersectionObserver((es) => {
      es.forEach(e => { if (e.isIntersecting) { once(); io.disconnect(); } });
    }, { threshold: 0.1 });
    io.observe(chart);
  }
});

// ═══ HPA: global expose (mechanism.js top animasyonu için) ═══
if (typeof gsap !== 'undefined') window.gsap = gsap;
if (typeof ScrollTrigger !== 'undefined') window.ScrollTrigger = ScrollTrigger;
if (typeof SplitType !== 'undefined') window.SplitType = SplitType;

// ═══ HPA: hub-interactive — counter + parallax + idle ═══
document.addEventListener('DOMContentLoaded', () => {
  const tiles = document.querySelectorAll('.hpa-hub-tile');
  if (!tiles.length) return;

  // ─ Counter (IO + scroll + timeout, 3x güvence) ─
  const playCounter = (tile) => {
    const counter = tile.querySelector('.hpa-counter');
    if (!counter || counter.dataset.done === '1') return;
    const target = parseInt(counter.dataset.target, 10);
    if (isNaN(target)) return;
    counter.dataset.done = '1';
    const t0 = performance.now(), dur = 1400;
    const frame = (now) => {
      const t = Math.min((now - t0) / dur, 1);
      const e = 1 - Math.pow(1 - t, 3);
      counter.textContent = Math.floor(e * target);
      if (t < 1) requestAnimationFrame(frame);
      else counter.textContent = target;
    };
    requestAnimationFrame(frame);
  };

  const checkVisible = () => {
    tiles.forEach(tile => {
      const r = tile.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.top < vh * 0.85 && r.bottom > 0) playCounter(tile);
    });
  };

  checkVisible();
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => { checkVisible(); ticking = false; });
    }
  }, { passive: true });
  setTimeout(() => tiles.forEach(playCounter), 3000);

  // ─ Mouse parallax (sadece hover'lı cihazlarda) ─
  if (window.matchMedia('(hover: hover)').matches) {
    tiles.forEach(tile => {
      const arrow = tile.querySelector('.hpa-hub-arrow');
      const title = tile.querySelector('.hpa-hub-title');
      tile.addEventListener('mousemove', (e) => {
        const r = tile.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 14;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 14;
        if (arrow) arrow.style.transform = 'translate(' + (4 + x) + 'px, ' + (-4 + y) + 'px)';
        if (title) title.style.transform = 'translate(' + (x * 0.3) + 'px, ' + (y * 0.3) + 'px)';
      });
      tile.addEventListener('mouseleave', () => {
        if (arrow) arrow.style.transform = '';
        if (title) title.style.transform = '';
      });
    });
  }
});

// ═══ HPA: dl-reveal — Data Lab serisi scroll reveal ═══
document.addEventListener('DOMContentLoaded', () => {
  const cards = document.querySelectorAll('.hpa-dl-card');
  if (!cards.length) return;
  cards.forEach(c => { c.style.opacity = '0'; c.style.transform = 'translateY(24px)'; });
  const reveal = () => {
    cards.forEach((c, i) => {
      setTimeout(() => {
        c.style.transition = 'opacity 0.7s cubic-bezier(0.22,1,0.36,1), transform 0.7s cubic-bezier(0.22,1,0.36,1)';
        c.style.opacity = '1'; c.style.transform = 'translateY(0)';
      }, i * 120);
    });
  };
  const check = () => {
    const first = cards[0]; if (!first) return;
    const r = first.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.85 && r.bottom > 0) {
      reveal(); window.removeEventListener('scroll', handler);
    }
  };
  const handler = () => check();
  window.addEventListener('scroll', handler, { passive: true });
  check();
  setTimeout(() => { if (cards[0].style.opacity !== '1') reveal(); }, 3500);
});

// ═══ GÖRSEL ADIM: logline-scramble + hub-stagger ═══
document.addEventListener('DOMContentLoaded', () => {
  // ─ Logline matrix scramble ─
  const logline = document.querySelector('.hpa-logline-title');
  if (logline && !logline.dataset.scramble) {
    logline.dataset.scramble = '1';
    const originalHTML = logline.innerHTML;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/#*%$@';
    let done = false;
    const play = () => {
      if (done) return; done = true;
      logline.classList.add('scramble-active');
      let frame = 0;
      const total = 32;
      const iv = setInterval(() => {
        frame++;
        if (frame >= total) {
          clearInterval(iv);
          logline.innerHTML = originalHTML;
          logline.classList.remove('scramble-active');
          logline.classList.add('scramble-done');
          return;
        }
        const p = frame / total;
        logline.innerHTML = originalHTML.split('').map((c, i) => {
          if (c === '<' || c === '>' || c === '/' || c === ' ') return c;
          // Keep HTML tags intact (naive: only scramble outside tags)
          return c;
        }).join('');
        // Simpler: only scramble text content via textContent manipulation
        const txt = logline.textContent;
        logline.textContent = txt.split('').map((c, i) => {
          if (c === ' ' || c === '\n') return c;
          return i / txt.length < p ? c : chars[Math.floor(Math.random() * chars.length)];
        }).join('');
      }, 45);
    };
    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) { play(); io.disconnect(); } });
      }, { threshold: 0.4 });
      io.observe(logline);
    } else setTimeout(play, 800);
  }

  // ─ Hub tile stagger reveal ─
  const tiles = document.querySelectorAll('.hpa-hub-tile');
  if (tiles.length) {
    tiles.forEach(t => t.classList.add('hpa-reveal-ready'));
    let revealed = false;
    const reveal = () => {
      if (revealed) return; revealed = true;
      tiles.forEach((t, i) => {
        setTimeout(() => t.classList.add('hpa-reveal-in'), i * 100);
      });
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) { reveal(); io.disconnect(); } });
      }, { threshold: 0.2 });
      io.observe(tiles[0]);
    } else reveal();
    setTimeout(() => { if (!revealed) reveal(); }, 3000);
  }
});

// ═══ GAMIFICATION: cards (tilt + ripple + europa/relegation) ═══
document.addEventListener('DOMContentLoaded', () => {
  // 1) 3D tilt + ripple tüm interaktif kartlara
  const cards = document.querySelectorAll('.hpa-st-panel, .hpa-eu-panel, .hpa-mv-card, .hpa-hub-tile');
  const hoverable = window.matchMedia('(hover: hover)').matches;

  cards.forEach(card => {
    // 3D tilt
    if (hoverable) {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 6;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 6;
        card.style.transform = `perspective(900px) rotateY(${x}deg) rotateX(${-y}deg) translateY(-3px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    }
    // Ripple on click
    card.addEventListener('click', (e) => {
      const r = card.getBoundingClientRect();
      const size = Math.max(r.width, r.height);
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const ripple = document.createElement('span');
      ripple.className = 'hpa-ripple';
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (x - size/2) + 'px';
      ripple.style.top = (y - size/2) + 'px';
      card.appendChild(ripple);
      setTimeout(() => ripple.remove(), 700);
    });
  });

  // 2) Standings'e Avrupa/düşme hattı sınıfı ekle
  document.querySelectorAll('.hpa-st-rows').forEach(container => {
    const rows = container.querySelectorAll('.hpa-st-row');
    const total = rows.length;
    rows.forEach((row, i) => {
      const rank = i + 1;
      if (rank <= 4) row.classList.add('is-europe');
      else if (rank > total - 3) row.classList.add('is-relegation');
    });
  });
});

// ═══ MODAL + MARQUEE ═══
function initEditorialTicker() {
  // ─ Editorial marquee ─
  const track = document.getElementById('hpa-emarquee-track');
  if (track && !track.dataset.init) {
    track.dataset.init = '1';
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let visible=true;
    function sync(){track.style.animationPlayState=visible&&!document.hidden&&!motion.matches?'running':'paused';}
    function render(rows){track.replaceChildren();for(let repeat=0;repeat<2;repeat++)for(const row of rows){const a=document.createElement('a');a.className='hpa-emarquee-item';a.href='/yazi/'+row.slug+'.html';a.textContent=row.title;if(repeat){a.setAttribute('aria-hidden','true');a.tabIndex=-1;}track.append(a);}const w=track.scrollWidth/2;track.style.animation=motion.matches?'none':`hpaEditorialScroll ${Math.max(40,w/50)}s linear infinite`;sync();}
    fetch('/assets/data/articles.json').then(r=>{if(!r.ok)throw Error('article index');return r.json()}).then(rows=>render(rows.filter(r=>/^[a-z0-9-]+$/.test(r.slug)&&typeof r.title==='string'))).catch(()=>{track.textContent='HPAnalytic · Futbol ve spor araştırmaları';});
    if(typeof IntersectionObserver!=='undefined'){new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(track.parentElement);}
    document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);

  }

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initEditorialTicker,{once:true});else initEditorialTicker();

// ═══ JUMPNAV ACTIVE ═══
document.addEventListener('DOMContentLoaded', () => {
  const nav = document.getElementById('hpa-jumpnav');
  if (!nav) return;
  const links = Array.from(nav.querySelectorAll('.hpa-jump-link'));
  const sections = links.map(l => document.querySelector(l.getAttribute('href'))).filter(Boolean);
  const update = () => {
    const y = window.scrollY + window.innerHeight * 0.3;
    let activeIdx = -1;
    sections.forEach((s, i) => {
      const rect = s.getBoundingClientRect();
      const absTop = rect.top + window.scrollY;
      if (absTop <= y) activeIdx = i;
    });
    links.forEach((l, i) => l.classList.toggle('active', i === activeIdx));
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
});


/* ═══ SCROLL UI + MAGNETIC ═══ */
(function initScrollUI() {
  const bar = document.getElementById("scroll-progress");
  const header = document.querySelector(".site-header");
  if (!bar) return;
  const update = () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const p = h > 0 ? (window.scrollY / h) * 100 : 0;
    bar.style.width = p + "%";
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 40);
  };
  window.addEventListener("scroll", update, { passive: true });
  update();
})();

(function initMagnetic() {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll("[data-magnetic]").forEach(btn => {
    btn.addEventListener("mousemove", (e) => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      btn.style.transform = 'translate(' + (x * 0.3) + 'px, ' + (y * 0.3) + 'px)';
      btn.classList.add("magnetic-active");
    });
    btn.addEventListener("mouseleave", () => {
      btn.style.transform = "";
      btn.classList.remove("magnetic-active");
    });
  });
})();
