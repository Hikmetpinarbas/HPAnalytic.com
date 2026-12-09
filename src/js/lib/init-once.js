/**
 * Single initialization guard.
 *
 * A module that is imported twice, or booted again after a hot update, must not
 * build the same DOM twice. This registry makes every initializer idempotent.
 *
 * initOnce('jersey', () => initJersey('jersey-deck'));
 * initOnce('jersey', () => initJersey('jersey-deck')); // ignored
 */
const registry = new Map();

export function initOnce(key, factory) {
  if (registry.has(key)) return registry.get(key);
  const value = factory();
  registry.set(key, value);
  return value;
}

export function hasInitialized(key) {
  return registry.has(key);
}

export function resetInitOnce(key) {
  if (key === undefined) registry.clear();
  else registry.delete(key);
}

/** Runs a map of { key: initializer } and reports which keys ran now. */
export function initAll(initializers) {
  const started = [];
  for (const [key, factory] of Object.entries(initializers)) {
    if (hasInitialized(key)) continue;
    initOnce(key, factory);
    started.push(key);
  }
  return started;
}
