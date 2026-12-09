/**
 * Reduced motion helper.
 *
 * Use it before you start any animation, and to react when the user changes
 * the operating system setting while the page is open.
 *
 * const motion = createMotionPreference();
 * if (motion.reduced) return;                  // skip animation setup
 * const off = motion.onChange((reduced) => {}); // returns an unsubscribe
 */
export function createMotionPreference(options = {}) {
  const win = options.window || globalThis.window;
  const query = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const listeners = new Set();

  function current() {
    return Boolean(query && query.matches);
  }

  function emit() {
    const reduced = current();
    for (const fn of listeners) {
      try { fn(reduced); } catch (err) { console.error('motion listener failed', err); }
    }
  }

  if (query) {
    if (typeof query.addEventListener === 'function') query.addEventListener('change', emit);
    else if (typeof query.addListener === 'function') query.addListener(emit);
  }

  return {
    get reduced() { return current(); },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Adds or removes a class on <html> so CSS can follow the same setting. */
    applyClass(className = 'reduce-motion', root = globalThis.document && document.documentElement) {
      if (!root) return () => {};
      const sync = () => root.classList.toggle(className, current());
      sync();
      return this.onChange(sync);
    }
  };
}

/** One shot check for callers that only need the value once. */
export function prefersReducedMotion(win = globalThis.window) {
  return Boolean(win && win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
