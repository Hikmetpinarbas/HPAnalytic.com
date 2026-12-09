/**
 * Smoke test for src/js/lib/*. Runs in Node with small DOM stubs.
 * Run: node tests/performance-helpers.test.mjs
 */
import { createRafLoop } from '../src/js/lib/raf-loop.js';
import { createMotionPreference, prefersReducedMotion } from '../src/js/lib/motion-preference.js';
import { cappedDpr, fitCanvas } from '../src/js/lib/dpr.js';
import { delegate } from '../src/js/lib/delegate.js';
import { initOnce, initAll, hasInitialized, resetInitOnce } from '../src/js/lib/init-once.js';

let pass = 0;
const failures = [];
function check(name, condition, extra) {
  if (condition) { pass++; console.log('PASS', name); }
  else { failures.push(name); console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); }
}

// ── stubs ──────────────────────────────────────────────────────────────
function makeDoc(hidden = false) {
  const handlers = new Map();
  return {
    hidden,
    handlers,
    addEventListener(type, fn) { handlers.set(type, [...(handlers.get(type) || []), fn]); },
    removeEventListener(type, fn) { handlers.set(type, (handlers.get(type) || []).filter((h) => h !== fn)); },
    fire(type) { for (const fn of handlers.get(type) || []) fn(); },
    setHidden(next) { this.hidden = next; this.fire('visibilitychange'); }
  };
}

function makeWin({ reduced = false, dpr = 3 } = {}) {
  const queue = [];
  let id = 0;
  const mediaListeners = [];
  const mql = {
    matches: reduced,
    addEventListener(type, fn) { if (type === 'change') mediaListeners.push(fn); },
    removeEventListener() {},
    set(next) { this.matches = next; mediaListeners.forEach((fn) => fn({ matches: next })); }
  };
  const win = {
    devicePixelRatio: dpr,
    matchMedia: () => mql,
    mql,
    requestAnimationFrame(cb) { queue.push({ id: ++id, cb }); return id; },
    cancelAnimationFrame(target) { const i = queue.findIndex((q) => q.id === target); if (i >= 0) queue.splice(i, 1); },
    queue,
    flush(limit = 100) {
      let ran = 0;
      while (queue.length && ran < limit) { const item = queue.shift(); item.cb(ran * 16); ran++; }
      return ran;
    }
  };
  let observerInstance = null;
  win.IntersectionObserver = class {
    constructor(cb) { this.cb = cb; this.targets = []; observerInstance = this; }
    observe(el) { this.targets.push(el); }
    disconnect() { this.targets = []; this.disconnected = true; }
    trigger(isIntersecting) { this.cb([{ isIntersecting, target: this.targets[0] }]); }
  };
  return { win, getObserver: () => observerInstance };
}

// ── raf-loop ───────────────────────────────────────────────────────────
{
  const doc = makeDoc(false);
  const { win, getObserver } = makeWin();
  let frames = 0;
  const loop = createRafLoop(() => { frames++; }, { window: win, document: doc, target: {} });
  win.flush(4);
  check('raf-loop draws while visible', frames === 4, frames);

  doc.setHidden(true);
  const before = frames;
  win.flush(4);
  check('raf-loop stops in a hidden tab', frames === before, { before, after: frames });

  doc.setHidden(false);
  win.flush(2);
  check('raf-loop resumes when the tab is visible again', frames === before + 2, frames);

  getObserver().trigger(false);
  const paused = frames;
  win.flush(4);
  check('raf-loop stops while the target is offscreen', frames === paused, { paused, now: frames });

  getObserver().trigger(true);
  win.flush(2);
  check('raf-loop resumes when the target scrolls back', frames === paused + 2, frames);

  loop.dispose();
  const afterDispose = frames;
  win.flush(4);
  check('raf-loop dispose stops frames and listeners', frames === afterDispose && (doc.handlers.get('visibilitychange') || []).length === 0, frames);
}

{
  const doc = makeDoc(false);
  const { win, getObserver } = makeWin();
  let frames = 0;
  const loop = createRafLoop(() => { frames++; }, {
    window: win, document: doc, target: {}, autoStart: false,
  });
  getObserver().trigger(true);
  win.flush(2);
  check('raf-loop waits for an explicit start', frames === 0, frames);
  loop.start();
  win.flush(1);
  loop.stop();
  doc.setHidden(true);
  doc.setHidden(false);
  getObserver().trigger(true);
  win.flush(2);
  check('raf-loop stays stopped across later visibility events', frames === 1, frames);
  loop.dispose();
}

// ── motion-preference ──────────────────────────────────────────────────
{
  const { win } = makeWin({ reduced: true });
  const motion = createMotionPreference({ window: win });
  check('motion reads prefers-reduced-motion', motion.reduced === true);
  check('prefersReducedMotion helper matches', prefersReducedMotion(win) === true);

  let seen = null;
  motion.onChange((reduced) => { seen = reduced; });
  win.mql.set(false);
  check('motion reports a live setting change', seen === false, seen);

  const root = { classList: { value: new Set(), toggle(name, on) { if (on) this.value.add(name); else this.value.delete(name); } } };
  motion.applyClass('reduce-motion', root);
  check('motion class is removed when motion is allowed', root.classList.value.size === 0);
  win.mql.set(true);
  check('motion class is added when motion is reduced', root.classList.value.has('reduce-motion'));
}

// ── dpr ────────────────────────────────────────────────────────────────
{
  const { win } = makeWin({ dpr: 3 });
  check('cappedDpr caps a 3x screen at 2', cappedDpr(2, win) === 2);
  check('cappedDpr keeps a 1x screen at 1', cappedDpr(2, { devicePixelRatio: 1 }) === 1);

  const ctx = { transform: null, setTransform(...args) { this.transform = args; } };
  const canvas = { style: {}, width: 0, height: 0, getContext: () => ctx };
  const applied = fitCanvas(canvas, 300, 200, { window: win, maxDpr: 2 });
  check('fitCanvas multiplies the backing store by the capped dpr', canvas.width === 600 && canvas.height === 400, { w: canvas.width, h: canvas.height });
  check('fitCanvas keeps CSS size in CSS pixels', canvas.style.width === '300px' && canvas.style.height === '200px', canvas.style);
  check('fitCanvas scales the context by the same dpr', JSON.stringify(ctx.transform) === JSON.stringify([2, 0, 0, 2, 0, 0]), ctx.transform);
  check('fitCanvas returns the applied values', applied.dpr === 2 && applied.width === 300);
}

// ── delegate ───────────────────────────────────────────────────────────
{
  const listeners = new Map();
  const root = {
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type); },
    contains() { return true; }
  };
  const card = { closest: (sel) => (sel === '.card' ? card : null) };
  const other = { closest: () => null };
  const seen = [];
  const off = delegate(root, 'click', '.card', (event, match) => seen.push(match));
  check('delegate adds exactly one listener', listeners.size === 1);

  listeners.get('click')({ target: card });
  listeners.get('click')({ target: other });
  listeners.get('click')({ target: other });
  listeners.get('click')({ target: card });
  check('delegate fires only for matching targets', seen.length === 2, seen.length);

  off();
  check('delegate unsubscribe removes the listener', listeners.size === 0);
}

// ── init-once ──────────────────────────────────────────────────────────
{
  resetInitOnce();
  let runs = 0;
  const value = initOnce('deck', () => { runs++; return 42; });
  initOnce('deck', () => { runs++; return 43; });
  check('initOnce runs the initializer once', runs === 1 && value === 42, { runs, value });
  check('hasInitialized reports the key', hasInitialized('deck') === true);

  const started = initAll({
    deck: () => runs++,
    charts: () => runs++,
    tabs: () => runs++
  });
  check('initAll skips keys that already ran', JSON.stringify(started) === JSON.stringify(['charts', 'tabs']), started);
  check('initAll ran only the new initializers', runs === 3, runs);

  resetInitOnce('deck');
  check('resetInitOnce allows a second run', hasInitialized('deck') === false);
  initOnce('deck', () => { runs++; });
  check('re-init after reset runs again', runs === 4, runs);
}

console.log(`\n${pass} passed, ${failures.length} failed`);
if (failures.length) {
  console.error('failed:', failures.join(', '));
  process.exit(1);
}
