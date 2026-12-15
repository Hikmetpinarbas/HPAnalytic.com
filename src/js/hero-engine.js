import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * HPAnalytic Hero Engine — publication_authorized=false; review_required=true
 */
export function initHeroEngine(rootEl) {
  if (!rootEl || typeof window === 'undefined') {
    return { destroy() {} };
  }

  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const layers = Array.from(rootEl.querySelectorAll('[data-hero-layer]'));
  const chapterBadge = rootEl.querySelector('[data-hero-chapter]');
  let rafId = null;
  let scrollTriggerInst = null;

  const applyParallax = () => {
    rafId = null;
    if (reduced) {
      layers.forEach((l) => gsap.set(l, { x: 0, y: 0, clearProps: 'transform' }));
      return;
    }
    const rect = rootEl.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height || 1)));
    layers.forEach((layer, idx) => {
      const depth = Number(layer.getAttribute('data-depth') ?? (idx + 1) * 0.12);
      const offsetY = progress * 48 * depth;
      layer.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
    });
    if (chapterBadge) {
      chapterBadge.textContent = progress > 0.45 ? 'CHAPTER 02 · EVIDENCE' : 'CHAPTER 01 · SIGNATURE';
    }
  };

  const onScroll = () => {
    if (reduced) return;
    if (rafId == null) {
      rafId = window.requestAnimationFrame(applyParallax);
    }
  };

  if (!reduced) {
    applyParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    scrollTriggerInst = ScrollTrigger.create({
      trigger: rootEl,
      start: 'top top',
      end: 'bottom top',
      onUpdate: onScroll,
    });
  } else {
    layers.forEach((l) => gsap.set(l, { opacity: 1, y: 0, clearProps: 'transform,opacity' }));
  }

  return {
    destroy() {
      window.removeEventListener('scroll', onScroll);
      if (rafId != null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (scrollTriggerInst) {
        try { scrollTriggerInst.kill(); } catch (_) {}
        scrollTriggerInst = null;
      }
      layers.forEach((l) => {
        l.style.removeProperty('transform');
      });
    },
  };
}
