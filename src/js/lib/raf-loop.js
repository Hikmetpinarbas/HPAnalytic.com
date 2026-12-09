/**
 * Visibility controlled requestAnimationFrame loop.
 *
 * The loop runs only while the page is visible AND the target is on screen.
 * Use it for canvas, particle and marquee work so offscreen modules cost no CPU.
 *
 * Injected dependencies (window, document, IntersectionObserver) make it testable
 * outside a browser.
 *
 * const loop = createRafLoop(draw, { target: canvas });
 * loop.start();   // no-op while hidden or offscreen
 * loop.stop();    // hard stop
 * loop.dispose(); // stop and remove every listener
 */
export function createRafLoop(draw, options = {}) {
  const win = options.window || globalThis.window;
  const doc = options.document || globalThis.document;
  const requestFrame = options.requestAnimationFrame || ((cb) => win.requestAnimationFrame(cb));
  const cancelFrame = options.cancelAnimationFrame || ((id) => win.cancelAnimationFrame(id));
  const IO = options.IntersectionObserver || win.IntersectionObserver;
  const target = options.target || null;
  const autoStart = options.autoStart !== false;

  let frameId = 0;
  let visible = true;
  let inView = true;
  let disposed = false;
  let started = false;
  let observer = null;

  const canRun = () => started && !disposed && visible && inView && !doc.hidden;

  function schedule() {
    if (frameId || !canRun()) return;
    frameId = requestFrame(tick);
  }

  function tick(time) {
    frameId = 0;
    if (!canRun()) return;
    draw(time);
    schedule();
  }

  function pause() {
    if (frameId) cancelFrame(frameId);
    frameId = 0;
  }

  function stop() {
    started = false;
    pause();
  }

  function onVisibility() {
    visible = !doc.hidden;
    if (visible) schedule();
    else pause();
  }

  function start() {
    if (disposed) return;
    started = true;
    visible = !doc.hidden;
    schedule();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    doc.removeEventListener('visibilitychange', onVisibility);
    if (observer) observer.disconnect();
    observer = null;
  }

  doc.addEventListener('visibilitychange', onVisibility);

  if (target && IO) {
    observer = new IO((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) schedule();
      else pause();
    }, { threshold: options.threshold || 0 });
    observer.observe(target);
  }

  if (autoStart) start();

  return {
    start,
    stop,
    dispose,
    get running() { return frameId !== 0; },
    get state() { return { visible, inView, disposed, running: frameId !== 0 }; }
  };
}
