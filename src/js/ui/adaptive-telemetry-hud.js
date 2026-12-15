// REVIEW_REQUIRED: publication_authorized=false | Doğrulanmamış xG/olasılık üretmez.
import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';

export function createAdaptiveTelemetryHud({
  popoverEl,
  mobileDockEl,
  desktopHostEl = typeof document !== 'undefined' ? document.body : null,
  topHudEls = {},
  bottomHudEls = {},
  allNodes = [],
  allEdges = [],
  unverifiedObservationCount = 161,
  pilotSummary = { matched: 49, exact: 23, unmatched: 13, total: 62 },
} = {}) {
  if (!popoverEl || typeof window === 'undefined' || typeof document === 'undefined') {
    return { update() {}, getCurrentSelection() { return null; }, destroy() {} };
  }

  const abortController = new AbortController();
  const { signal } = abortController;
  const desktopQuery = window.matchMedia('(min-width: 768px)');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let cleanupAutoUpdate = null;
  let currentReferenceEl = null;
  let currentSelection = null;

  function stopAutoUpdate() {
    if (cleanupAutoUpdate) {
      cleanupAutoUpdate();
      cleanupAutoUpdate = null;
    }
  }

  function updateHudBands(selection) {
    const activeNode = selection?.activeNode ?? null;
    const connectedEdges = selection?.connectedEdges ?? [];

    const scopeIds = new Set();
    if (activeNode) {
      scopeIds.add(String(activeNode.id));
      for (const e of connectedEdges) {
        scopeIds.add(String(e.source));
        scopeIds.add(String(e.target));
      }
    }

    const scopedNodes = activeNode
      ? allNodes.filter((n) => scopeIds.has(String(n.id)))
      : allNodes;

    if (scopedNodes.length) {
      const xs = scopedNodes.map((n) => Number(n.avg_x)).filter(Number.isFinite);
      const ys = scopedNodes.map((n) => Number(n.avg_y)).filter(Number.isFinite);
      const depth = xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
      const width = ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
      const totalSamples = scopedNodes.reduce((acc, n) => acc + (Number(n.sample_count) || 0), 0);

      const meanX = xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
      const meanY = ys.reduce((a, b) => a + b, 0) / (ys.length || 1);
      const spread =
        scopedNodes.reduce(
          (acc, n) => acc + Math.hypot((Number(n.avg_x) || 0) - meanX, (Number(n.avg_y) || 0) - meanY),
          0
        ) / scopedNodes.length;

      if (topHudEls.widthEl) topHudEls.widthEl.textContent = `${width.toFixed(1)} br`;
      if (topHudEls.depthEl) topHudEls.depthEl.textContent = `${depth.toFixed(1)} br`;
      if (topHudEls.spreadEl) topHudEls.spreadEl.textContent = `${spread.toFixed(1)} r`;

      if (bottomHudEls.densityEl) {
        bottomHudEls.densityEl.textContent = activeNode
          ? `${activeNode.sample_count} gözlem (${scopedNodes.length} düğüm)`
          : `${totalSamples} gözlem (${scopedNodes.length} düğüm)`;
      }
    }

    const targetEdges = activeNode ? connectedEdges : allEdges;
    const okCount = targetEdges.filter((e) => e.quality !== 'LOW').reduce((a, e) => a + (e.count || 0), 0);
    const lowCount = targetEdges.filter((e) => e.quality === 'LOW').reduce((a, e) => a + (e.count || 0), 0);

    if (bottomHudEls.qualityEl) {
      bottomHudEls.qualityEl.textContent = `OK: ${okCount} · LOW: ${lowCount} · 15s: ${pilotSummary.matched}/${pilotSummary.total}`;
    }
    if (bottomHudEls.verificationEl) {
      bottomHudEls.verificationEl.textContent =
        `Alıcı doğrulanmadı (${unverifiedObservationCount} NO_RECEIVER) · Eşleşmeyen ${pilotSummary.unmatched} şut ayrık`;
    }
  }

  function renderPopoverContent(selection) {
    const node = selection?.activeNode;
    if (!node) {
      popoverEl.hidden = true;
      popoverEl.setAttribute('aria-hidden', 'true');
      return;
    }

    const connectedEdges = selection.connectedEdges || [];
    const totalGroupedPasses = connectedEdges.reduce((sum, e) => sum + (e.count || 0), 0);

    popoverEl.replaceChildren();

    const header = document.createElement('div');
    header.className = 'hp-popover-header';
    const title = document.createElement('strong');
    title.textContent = `${node.name} · Takım ${node.team}`;
    const badge = document.createElement('span');
    badge.className = 'hp-evidence-badge';
    badge.textContent = selection.lockedId ? 'KİLİTLİ' : 'ÖNİZLEME';
    header.append(title, badge);

    const coords = document.createElement('div');
    coords.className = 'hp-popover-metrics';
    coords.textContent = `Ort. Konum: (${Number(node.avg_x).toFixed(1)}, ${Number(node.avg_y).toFixed(1)}) · Gözlem: ${node.sample_count} · Bağlı Pas: ${totalGroupedPasses}`;

    const caveat = document.createElement('div');
    caveat.className = 'hp-popover-caveat';
    caveat.textContent = 'recipient_verified: false · xG / olasılık devre dışı (eşit şut ölçeği)';

    popoverEl.append(header, coords, caveat);
    popoverEl.hidden = false;
    popoverEl.setAttribute('aria-hidden', 'false');
  }

  async function positionFloatingPopover() {
    if (!currentReferenceEl || popoverEl.hidden || !desktopQuery.matches) return;

    const { x, y } = await computePosition(currentReferenceEl, popoverEl, {
      placement: 'top',
      middleware: [
        offset(12),
        flip({ fallbackPlacements: ['bottom', 'right', 'left'] }),
        shift({ padding: 12 }),
      ],
    });

    Object.assign(popoverEl.style, {
      left: `${Math.round(x)}px`,
      top: `${Math.round(y)}px`,
    });
  }

  function applyLayoutMode() {
    stopAutoUpdate();
    popoverEl.style.transition = reducedMotionQuery.matches ? 'none' : 'opacity 140ms ease';

    if (desktopQuery.matches) {
      if (desktopHostEl && popoverEl.parentElement !== desktopHostEl) {
        desktopHostEl.append(popoverEl);
      }
      Object.assign(popoverEl.style, {
        position: 'absolute',
        width: 'max-content',
        maxWidth: 'min(320px, calc(100vw - 24px))',
        zIndex: '40',
      });

      if (currentReferenceEl && !popoverEl.hidden) {
        cleanupAutoUpdate = autoUpdate(currentReferenceEl, popoverEl, positionFloatingPopover);
      }
    } else {
      const dockTarget = mobileDockEl || desktopHostEl;
      if (dockTarget && popoverEl.parentElement !== dockTarget) {
        dockTarget.append(popoverEl);
      }
      Object.assign(popoverEl.style, {
        position: 'static',
        left: '',
        top: '',
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
      });
    }
  }

  desktopQuery.addEventListener?.('change', applyLayoutMode, { signal });
  reducedMotionQuery.addEventListener?.('change', applyLayoutMode, { signal });

  updateHudBands(null);
  applyLayoutMode();

  return {
    update(selection) {
      currentSelection = selection;
      currentReferenceEl = selection?.activeDomEl ?? null;
      updateHudBands(selection);
      renderPopoverContent(selection);
      applyLayoutMode();
    },
    getCurrentSelection() {
      return currentSelection;
    },
    destroy() {
      stopAutoUpdate();
      abortController.abort();
      popoverEl.hidden = true;
      popoverEl.replaceChildren();
    },
  };
}
