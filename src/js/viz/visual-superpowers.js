import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { prefersReducedMotion } from './animation-utils.js';

gsap.registerPlugin(Flip, DrawSVGPlugin);

/** Ekrandan taşmayan, otomatik konumlanan bir SVG/HTML açıklama paneli kurar.
 * reference: DOM/SVG öğesi; floating: önceden DOM'a eklenmiş panel; opts: placement, distance, padding, strategy, onError. */
export function attachSmartTooltip(reference, floating, opts = {}) {
  if (!reference || typeof reference.getBoundingClientRect !== 'function'
      || !floating || !floating.style || typeof floating.getBoundingClientRect !== 'function'
      || typeof window === 'undefined') return null;

  const { placement = 'top', distance = 8, padding = 8,
    strategy = 'fixed', onError } = opts;
  let alive = true;
  floating.style.position = strategy;
  const update = async () => {
    const result = await computePosition(reference, floating, {
      placement, strategy,
      middleware: [offset(distance), flip({ padding }), shift({ padding })],
    });
    if (alive) {
      floating.style.left = `${result.x}px`;
      floating.style.top = `${result.y}px`;
    }
    return result;
  };
  const previousDescribedBy = reference.getAttribute?.('aria-describedby');
  let addedDescription = false;
  if (floating.id && !previousDescribedBy && typeof reference.setAttribute === 'function') {
    reference.setAttribute('aria-describedby', floating.id);
    addedDescription = true;
  }

  let stop;
  try {
    stop = autoUpdate(reference, floating, () => {
      void update().catch((error) => { if (alive && typeof onError === 'function') onError(error); });
    });
  } catch (error) {
    alive = false;
    if (addedDescription) reference.removeAttribute?.('aria-describedby');
    if (typeof onError === 'function') onError(error);
    return null;
  }
  return {
    update,
    destroy() {
      if (!alive) return;
      alive = false;
      stop();
      if (addedDescription) reference.removeAttribute?.('aria-describedby');
    },
  };
}

/** SVG çizgisini sıfırdan sona tek seferlik çizer; kanıtlanmamış rotayı gerçek pas gibi göstermez.
 * path: SVG path öğesi; opts: duration, ease, onComplete; dönüş GSAP tween'i veya null. */
export function revealSvgStroke(path, opts = {}) {
  if (!path || typeof path.getTotalLength !== 'function') return null;
  const length = path.getTotalLength();
  if (!Number.isFinite(length) || length <= 0) return null;
  if (prefersReducedMotion()) {
    gsap.set(path, { drawSVG: '100%' });
    return null;
  }
  return gsap.fromTo(path, { drawSVG: '0%' }, {
    drawSVG: '100%', duration: opts.duration ?? 0.7,
    ease: opts.ease ?? 'power2.inOut',
    overwrite: 'auto', onComplete: opts.onComplete,
  });
}

/** Bir yerleşim değişikliğinden önce/sonra DOM öğeleri arasındaki 2D konum geçişini canlandırır.
 * nodes: eleman listesi; updateLayout: senkron DOM mutasyonu; opts: duration, ease; tween veya null döndürür. */
export function animateLayoutFlip(nodes, updateLayout, opts = {}) {
  if (typeof updateLayout !== 'function') return null;
  const items = nodes?.nodeType === 1 ? [nodes] : Array.from(nodes ?? []).filter(Boolean);
  if (!items.length || prefersReducedMotion()) {
    updateLayout();
    return null;
  }
  const state = Flip.getState(items);
  updateLayout();
  return Flip.from(state, {
    duration: opts.duration ?? 0.55,
    ease: opts.ease ?? 'power2.inOut',
    absolute: opts.absolute ?? false,
    overwrite: true,
  });
}
