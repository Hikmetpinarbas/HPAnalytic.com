/**
 * HPAnalytic Award Layer Audit — publication_authorized=false; review_required=true
 * Runs deterministic DOM/layout/motion/accessibility/typography/performance checks.
 */
export function runAwardLayerAudit(doc = typeof document !== 'undefined' ? document : null) {
  const report = {
    publication_authorized: false,
    review_required: true,
    timestamp: new Date().toISOString(),
    checks: {},
    scoreEstimate: 0,
    notes: [],
  };

  if (!doc || !doc.documentElement) {
    report.notes.push('DOM unavailable; static lock check only.');
    return report;
  }

  const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const vw = win ? win.innerWidth || doc.documentElement.clientWidth || 0 : 0;
  const sw = doc.documentElement.scrollWidth || 0;
  const horizontalOverflow = vw > 0 && sw > vw + 1;

  const reducedMotionSupported =
    typeof win?.matchMedia === 'function' &&
    typeof win.matchMedia('(prefers-reduced-motion: reduce)').matches === 'boolean';

  const headings = Array.from(doc.querySelectorAll('h1, h2, h3'));
  const h1Count = doc.querySelectorAll('h1').length;
  const images = Array.from(doc.querySelectorAll('img'));
  const imagesMissingAlt = images.filter((img) => !img.hasAttribute('alt')).length;
  const interactiveNoLabel = Array.from(doc.querySelectorAll('button, [role="button"]')).filter(
    (el) => !(el.textContent || '').trim() && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')
  ).length;

  const sections = Array.from(doc.querySelectorAll('section, article, main'));
  const hasRhythm = sections.length > 0;
  const totalNodes = doc.querySelectorAll('*').length;

  report.checks = {
    overflowFree: !horizontalOverflow,
    viewportWidth: vw,
    documentScrollWidth: sw,
    reducedMotionQueryable: reducedMotionSupported,
    headingCount: headings.length,
    h1Count,
    imagesMissingAlt,
    interactiveNoLabel,
    hasRhythm,
    domElementCount: totalNodes,
    clsRisk: horizontalOverflow ? 'elevated' : 'low',
  };

  let pts = 0;
  if (!horizontalOverflow) pts += 25;
  if (h1Count >= 1) pts += 15;
  if (imagesMissingAlt === 0) pts += 20;
  if (interactiveNoLabel === 0) pts += 20;
  if (reducedMotionSupported) pts += 10;
  if (totalNodes < 4000) pts += 10;
  report.scoreEstimate = pts;

  return report;
}
