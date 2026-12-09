/**
 * Device pixel ratio helpers.
 *
 * A 3x phone screen asks for 9 times the pixels of a 1x screen. That cost
 * rarely pays off for full width canvases, so the ratio is capped.
 *
 * const dpr = cappedDpr(2);
 * fitCanvas(canvas, rect.width, rect.height, { maxDpr: 2 });
 */
export function cappedDpr(max = 2, win = globalThis.window) {
  const raw = (win && win.devicePixelRatio) || 1;
  return Math.min(Math.max(raw, 1), max);
}

/**
 * Sizes a canvas for its CSS box and scales the 2D context so that drawing code
 * can use CSS pixels. Returns the values that were applied.
 */
export function fitCanvas(canvas, cssWidth, cssHeight, options = {}) {
  if (!canvas) return null;
  const maxDpr = options.maxDpr ?? 2;
  const dpr = cappedDpr(maxDpr, options.window || globalThis.window);
  const width = Math.max(1, Math.round(cssWidth));
  const height = Math.max(1, Math.round(cssHeight));

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  if (options.setStyle !== false) {
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  }
  const ctx = options.context || canvas.getContext('2d');
  if (ctx && ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  return { width, height, dpr, ctx };
}
