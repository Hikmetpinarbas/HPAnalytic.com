/**
 * Event delegation.
 *
 * One listener on a stable parent instead of one listener on every child.
 * Cards that are created later keep working, and memory does not grow with
 * the number of children.
 *
 * const off = delegate(document, 'click', '.card', (event, card) => {});
 * off(); // remove the single listener
 */
export function delegate(root, type, selector, handler, options = {}) {
  if (!root || !root.addEventListener) return () => {};

  const listener = (event) => {
    const start = event.target;
    if (!start || typeof start.closest !== 'function') return;
    const match = start.closest(selector);
    if (!match || !root.contains(match)) return;
    handler(event, match);
  };

  root.addEventListener(type, listener, { passive: options.passive !== false, capture: Boolean(options.capture) });

  return function unsubscribe() {
    root.removeEventListener(type, listener, { capture: Boolean(options.capture) });
  };
}
