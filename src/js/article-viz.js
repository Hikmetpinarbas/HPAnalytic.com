import { gsap } from 'gsap';
import { ease, duration, getArticleConfig, getStagger } from './motion-tokens.js';
import { initPassNetwork } from './viz/pass-network.js';
import { initTacticalMap } from './viz/tactical-map.js';
import { initGKDistribution } from './viz/gk-distribution.js';
import { initXgTimeline } from './viz/xg-timeline.js';
import { initPitchLayersView } from './viz/pitch-layers-view.js';

const HP_COLORS = {
  primary: '#B4FF39',
  accent:  '#FF6B35',
};

const VIZ_REGISTRY = {
  'pass-network':    initPassNetwork,
  'derbi-pass-network': (root) => initPassNetwork(root, {
    dataUrl: '/assets/data/gs-fener/pass_network_v2.json',
    initialTeam: 'Galatasaray',
  }),
  'tactical-map':    initTacticalMap,
  'gk-distribution': initGKDistribution,
  'xg-timeline':     initXgTimeline,
  'pitch-layers':    initPitchLayersView,
};

const articleType = document.body.dataset.articleType || 'default';
const articleConfig = getArticleConfig(articleType);
const articleStagger = getStagger(articleConfig.stagger);

function runArticleEntrance() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const revealEase = ease[articleConfig.revealEase] || ease.editorial;
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const heroTop = hero.querySelector('.hero-top');
  const heroH1 = hero.querySelector('h1');
  const heroLede = hero.querySelector('.lede');
  const toc = document.querySelector('.toc');
  const related = document.querySelector('.related');

  const heroEls = [heroTop, heroH1, heroLede].filter(Boolean);
  if (heroEls.length === 0 && !toc && !related) return;

  gsap.set(heroEls, { autoAlpha: 0, y: 16 });
  if (toc) gsap.set(toc, { autoAlpha: 0, x: -8 });

  const tl = gsap.timeline({ delay: 0.08 });

  heroEls.forEach((el, i) => {
    tl.to(el, {
      autoAlpha: 1, y: 0,
      duration: duration.reveal * 0.85,
      ease: revealEase,
    }, i * articleStagger.each * 3);
  });

  if (toc) {
    tl.to(toc, {
      autoAlpha: 1, x: 0,
      duration: duration.reveal * 0.6,
      ease: ease.structural,
    }, `-=${duration.reveal * 0.25}`);
  }

  // Reading-first: do NOT hide or stagger-reveal article body text blocks.
  // Related section: subtle, optional fade-in without hiding content for no-JS/readability.
  if (related) {
    gsap.set(related, { autoAlpha: 0, y: 12 });
    const relIO = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      gsap.to(related, {
        autoAlpha: 1, y: 0,
        duration: duration.reveal * 0.7,
        ease: revealEase,
      });
      relIO.disconnect();
    }, { threshold: 0.08 });
    relIO.observe(related);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  runArticleEntrance();

  const targets = document.querySelectorAll('[data-visual-body]');
  const maxLayers = articleConfig.maxConcurrentLayers;
  let activeLayers = 0;

  // Do not spam console in production article pages; keep minimal signal.
  if (targets.length > 0) {
    console.log(`✓ article visuals: type=${articleType}, maxLayers=${maxLayers}`);
  }

  targets.forEach((el, i) => {
    const type = el.dataset.visualBody;
    const renderer = VIZ_REGISTRY[type];
    el.classList.add('viz-loading');

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        if (activeLayers >= maxLayers) return;
        observer.disconnect();
        activeLayers++;

        try {
          el.classList.remove('viz-loading');
          el.classList.add('viz-active');
          el.innerHTML = '';

          if (renderer) {
            renderer(el);
            gsap.fromTo(el,
              { opacity: 0, y: 12 },
              { opacity: 1, y: 0, duration: Math.min(articleConfig.preloaderDuration * 0.35, 0.5), ease: ease[articleConfig.revealEase] || ease.cinematic, delay: Math.min(i * articleStagger.each, 0.3) }
            );
          } else {
            el.innerHTML = '<div class="viz-placeholder"><div class="vp-label">Grafik Mevcut Değil</div><div class="vp-note">Bu görsel için veri henüz hazır değil.</div></div>';
            activeLayers--;
          }
        } catch (err) {
          console.error('Viz Hatası:', type, err);
          el.innerHTML = `<div style="color:${HP_COLORS.accent};font-size:12px;">Görsel yüklenemedi.</div>`;
          activeLayers--;
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
  });
});
