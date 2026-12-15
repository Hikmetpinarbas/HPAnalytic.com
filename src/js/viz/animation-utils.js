import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

const toNodes = (nodes) => {
  if (!nodes) return [];
  if (typeof nodes.nodes === 'function') return nodes.nodes().filter(Boolean);
  if (nodes.nodeType === 1) return [nodes];
  return Array.from(nodes).filter((node) => node?.nodeType === 1);
};

const xPosition = (node) => {
  for (const key of ['data-x', 'cx', 'x']) {
    const value = Number(node.getAttribute?.(key));
    if (node.hasAttribute?.(key) && Number.isFinite(value)) return value;
  }
  const transform = node.getAttribute?.('transform') || '';
  const match = transform.match(/translate\(\s*(-?\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
};

/** Kullanıcının sistem düzeyindeki azaltılmış hareket tercihini döndürür.
 * Parametre almaz; tarayıcı ortamı yoksa false verir. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Şut düğümlerini SVG x konumuna göre sıralayıp kademeli olarak görünür kılar.
 * nodes: Element, NodeList, dizi veya D3 seçimi; opts: duration, stagger, fromY, ease. */
export function revealShots(nodes, opts = {}) {
  const targets = toNodes(nodes).sort((a, b) => xPosition(a) - xPosition(b));
  if (!targets.length) return null;
  if (prefersReducedMotion()) {
    gsap.set(targets, { opacity: 1, y: 0, scale: 1 });
    return null;
  }
  return gsap.fromTo(
    targets,
    { opacity: 0, y: opts.fromY ?? -12, scale: opts.fromScale ?? 0.8 },
    {
      opacity: 1, y: 0, scale: 1,
      duration: opts.duration ?? 0.8,
      stagger: opts.stagger ?? 0.06,
      ease: opts.ease ?? 'back.out(1.7)',
      overwrite: 'auto',
    },
  );
}

/** Tek bir SVG/DOM öğesinin opaklığını yumuşak biçimde nabız gibi değiştirir.
 * node: Element; opts: minOpacity, duration, ease; GSAP tween veya null döndürür. */
export function pulseGlow(node, opts = {}) {
  if (!node) return null;
  if (prefersReducedMotion()) return null;
  return gsap.to(node, {
    opacity: opts.minOpacity ?? 0.58,
    duration: opts.duration ?? 1.2,
    ease: opts.ease ?? 'sine.inOut',
    repeat: -1,
    yoyo: true,
    overwrite: 'auto',
  });
}

/** SVG path üzerinde çizgi görünmesini strokeDashoffset ile sürekli animasyonlar.
 * pathNode: SVGPathElement; opts: duration, ease; dönüş tween.kill() ile sonlandırılır. */
export function flowTop(pathNode, opts = {}) {
  if (!pathNode || typeof pathNode.getTotalLength !== 'function') return null;
  const length = pathNode.getTotalLength();
  if (!Number.isFinite(length) || length <= 0) return null;
  if (prefersReducedMotion()) {
    gsap.set(pathNode, { strokeDashoffset: 0 });
    return null;
  }
  gsap.set(pathNode, { strokeDasharray: length, strokeDashoffset: length });
  return gsap.to(pathNode, {
    strokeDashoffset: 0,
    duration: opts.duration ?? 1.5,
    ease: opts.ease ?? 'none',
    repeat: -1,
    overwrite: 'auto',
  });
}


/** Doğrulanmış sayısal metrik değerini DOM metni olarak animasyonla gösterir.
 * element: DOM düğümü; value: sonlu sayı; opts: from, duration, decimals, format, ease. */
export function animateMetric(element, value, opts = {}) {
  if (!element || !Number.isFinite(value)) return null;
  const start = Number.isFinite(opts.from) ? opts.from : 0;
  const decimals = Math.max(0, Math.min(6, Number.isInteger(opts.decimals) ? opts.decimals : 0));
  const format = typeof opts.format === 'function'
    ? opts.format
    : (number) => number.toFixed(decimals);
  const display = (number) => { element.textContent = String(format(number)); };
  if (prefersReducedMotion() || opts.duration === 0) {
    display(value);
    return null;
  }
  const state = { value: start };
  display(start);
  return gsap.to(state, {
    value,
    duration: opts.duration ?? 0.6,
    ease: opts.ease ?? 'power2.inOut',
    onUpdate: () => display(state.value),
    onComplete: () => display(value),
  });
}

/** SVG veya DOM düğümlerini görünürlük alanına ilk girişte kademeli açar.
 * nodes: elemanlar/D3 seçimi; opts: start, duration, stagger, fromY; ScrollTrigger döndürür. */
export function revealOnScroll(nodes, opts = {}) {
  const targets = toNodes(nodes);
  if (!targets.length) return null;
  if (prefersReducedMotion()) {
    gsap.set(targets, { opacity: 1, y: 0, scale: 1 });
    return null;
  }
  gsap.set(targets, { opacity: 0 });
  return ScrollTrigger.create({
    trigger: opts.trigger ?? targets[0],
    start: opts.start ?? 'top 85%',
    once: true,
    onEnter: () => revealShots(targets, opts),
  });
}

/** Sahneye ait GSAP tween/trigger kaynaklarını bir kapsamda toplar.
 * root: DOM kök öğe; setup: ctx içinden tween kuran işlev; dönüş revert() ile temizlenir. */
export function createAnimationScope(root, setup) {
  if (!root || typeof setup !== 'function') return null;
  return gsap.context(() => setup(), root);
}
