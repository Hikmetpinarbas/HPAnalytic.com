// REVIEW_REQUIRED: publication_authorized=false | Doğrulanmamış xG/alıcı üretmez.
import * as d3 from 'd3';

export function createSpatialNodeSelector({
  svgElement,
  nodes = [],
  edges = [],
  liveRegionEl = null,
  xScale = (x) => x,
  yScale = (y) => y,
  onStateChange = () => {},
} = {}) {
  if (!svgElement) {
    throw new Error('createSpatialNodeSelector: svgElement gereklidir.');
  }

  const abortController = new AbortController();
  const { signal } = abortController;
  const reducedMotionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false, addEventListener() {} };
  let prefersReducedMotion = reducedMotionQuery.matches;

  const state = {
    focusedId: null,
    previewId: null,
    lockedId: null,
  };

  const svg = d3.select(svgElement);
  svg
    .attr('tabindex', '0')
    .attr('role', 'application')
    .attr(
      'aria-label',
      'Taktik pas ağı sahnesi. Oyuncular arasında yön tuşlarıyla gezinin, Enter ile kilitleyin, Escape ile temizleyin.'
    );

  const edgesLayer = svg.selectAll('g.hp-edges-layer').data([null]).join('g').attr('class', 'hp-edges-layer');
  const nodesLayer = svg.selectAll('g.hp-nodes-layer').data([null]).join('g').attr('class', 'hp-nodes-layer');

  const nodeMap = new Map(nodes.map((n) => [String(n.id), n]));
  const normalizedEdges = edges.map((e, index) => ({
    ...e,
    _key: `${e.source}__${e.target}__${index}`,
    sourceId: String(e.source),
    targetId: String(e.target),
  }));

  const maxCount = d3.max(normalizedEdges, (d) => d.count) || 1;
  const strokeWidthScale = d3.scaleLinear().domain([1, maxCount]).range([1.25, 4.5]).clamp(true);

  const edgeSelection = edgesLayer
    .selectAll('line.hp-pass-edge')
    .data(normalizedEdges, (d) => d._key)
    .join('line')
    .attr('class', 'hp-pass-edge')
    .attr('x1', (d) => xScale(nodeMap.get(d.sourceId)?.avg_x ?? 0))
    .attr('y1', (d) => yScale(nodeMap.get(d.sourceId)?.avg_y ?? 0))
    .attr('x2', (d) => xScale(nodeMap.get(d.targetId)?.avg_x ?? 0))
    .attr('y2', (d) => yScale(nodeMap.get(d.targetId)?.avg_y ?? 0))
    .attr('stroke-width', (d) => strokeWidthScale(d.count || 1))
    .attr('stroke-linecap', 'round')
    .attr('stroke-dasharray', (d) => (d.quality === 'LOW' ? '4 4' : null));

  const nodeGroups = nodesLayer
    .selectAll('g.hp-player-node')
    .data(nodes, (d) => String(d.id))
    .join((enter) => {
      const g = enter
        .append('g')
        .attr('class', 'hp-player-node')
        .attr('role', 'button')
        .attr('tabindex', '-1')
        .style('cursor', 'pointer')
        .style('touch-action', 'manipulation');

      g.append('circle').attr('class', 'hp-node-hit').attr('r', 22).attr('fill', 'transparent');
      g.append('circle').attr('class', 'hp-node-ring').attr('r', 12).attr('fill', 'none');
      g.append('circle').attr('class', 'hp-node-core').attr('r', 7.5);
      g.append('text')
        .attr('class', 'hp-node-label')
        .attr('dy', -13)
        .attr('text-anchor', 'middle')
        .style('pointer-events', 'none');

      return g;
    });

  nodeGroups
    .attr('id', (d) => `hp-node-${d.id}`)
    .attr('transform', (d) => `translate(${xScale(d.avg_x)}, ${yScale(d.avg_y)})`)
    .attr('aria-label', (d) => `${d.name}, Takım ${d.team}, ${d.sample_count} gözlem`)
    .each(function (d) {
      d3.select(this).select('text.hp-node-label').text(d.name);
    });

  function getActiveId() {
    return state.lockedId ?? state.previewId ?? state.focusedId;
  }

  function announce(text) {
    if (liveRegionEl) {
      liveRegionEl.textContent = text;
    }
  }

  function renderVisualState() {
    const activeId = getActiveId();
    const hasActive = activeId !== null;
    const connectedIds = new Set();

    if (hasActive) {
      connectedIds.add(activeId);
      for (const edge of normalizedEdges) {
        if (edge.sourceId === activeId || edge.targetId === activeId) {
          connectedIds.add(edge.sourceId);
          connectedIds.add(edge.targetId);
        }
      }
    }

    edgeSelection
      .style('transition', prefersReducedMotion ? 'none' : 'opacity 180ms ease, stroke 180ms ease')
      .style('opacity', (d) => {
        if (!hasActive) return 0.38;
        return d.sourceId === activeId || d.targetId === activeId ? 0.92 : 0.05;
      })
      .style('stroke', (d) => {
        if (hasActive && (d.sourceId === activeId || d.targetId === activeId)) {
          return '#B4FF39';
        }
        return 'currentColor';
      })
      .style('filter', (d) => {
        if (hasActive && (d.sourceId === activeId || d.targetId === activeId)) {
          return 'drop-shadow(0 0 8px #B4FF39)';
        }
        return 'none';
      });

    nodeGroups
      .attr('aria-pressed', (d) => (String(d.id) === state.lockedId ? 'true' : 'false'))
      .style('transition', prefersReducedMotion ? 'none' : 'opacity 180ms ease')
      .style('opacity', (d) => (!hasActive || connectedIds.has(String(d.id)) ? 1 : 0.2));

    nodeGroups
      .select('circle.hp-node-ring')
      .attr('stroke', (d) => {
        const id = String(d.id);
        if (id === state.lockedId || id === state.focusedId) return '#B4FF39';
        return 'transparent';
      })
      .attr('stroke-width', (d) => (String(d.id) === state.lockedId ? 2 : 1.25))
      .attr('stroke-dasharray', (d) => (String(d.id) === state.focusedId && String(d.id) !== state.lockedId ? '2 2' : null));

    if (activeId) {
      svg.attr('aria-activedescendant', `hp-node-${activeId}`);
    } else {
      svg.attr('aria-activedescendant', null);
    }

    const activeNode = activeId ? nodeMap.get(activeId) ?? null : null;
    const activeDomEl = activeId ? svgElement.querySelector(`#hp-node-${CSS.escape(activeId)}`) : null;
    const connectedEdges = activeId
      ? normalizedEdges.filter((e) => e.sourceId === activeId || e.targetId === activeId)
      : [];

    onStateChange({
      ...state,
      activeId,
      activeNode,
      activeDomEl,
      connectedEdges,
    });
  }

  function findDirectionalNeighbor(currentId, directionKey) {
    if (!nodes.length) return null;
    if (!currentId || !nodeMap.has(currentId)) {
      return String(nodes[0].id);
    }

    const origin = nodeMap.get(currentId);
    const ox = xScale(origin.avg_x);
    const oy = yScale(origin.avg_y);

    const dirVec = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    }[directionKey];

    if (!dirVec) return currentId;

    let bestId = null;
    let bestScore = Infinity;

    for (const candidate of nodes) {
      const cid = String(candidate.id);
      if (cid === currentId) continue;

      const dx = xScale(candidate.avg_x) - ox;
      const dy = yScale(candidate.avg_y) - oy;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;

      const dot = (dx * dirVec[0] + dy * dirVec[1]) / dist;
      if (dot <= 0.25) continue;

      const score = dist * (1.6 - dot);
      if (score < bestScore) {
        bestScore = score;
        bestId = cid;
      }
    }

    return bestId ?? currentId;
  }

  svgElement.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType === 'touch') return;
      const nodeEl = event.target.closest?.('g.hp-player-node');
      if (!nodeEl) return;
      state.previewId = nodeEl.id.replace(/^hp-node-/, '');
      renderVisualState();
    },
    { capture: true, signal }
  );

  svgElement.addEventListener(
    'pointerleave',
    (event) => {
      if (event.pointerType === 'touch') return;
      if (event.target === svgElement || !svgElement.contains(event.relatedTarget)) {
        state.previewId = null;
        renderVisualState();
      }
    },
    { signal }
  );

  svgElement.addEventListener(
    'pointerdown',
    (event) => {
      const nodeEl = event.target.closest?.('g.hp-player-node');
      if (!nodeEl) {
        if (state.lockedId !== null) {
          state.lockedId = null;
          state.previewId = null;
          announce('Oyuncu seçimi temizlendi.');
          renderVisualState();
        }
        return;
      }
      const id = nodeEl.id.replace(/^hp-node-/, '');
      state.focusedId = id;
      state.lockedId = state.lockedId === id ? null : id;
      const node = nodeMap.get(id);
      announce(
        state.lockedId
          ? `${node?.name ?? id} kilitlendi. ${node?.sample_count ?? 0} gözlem.`
          : 'Seçim kilidi kaldırıldı.'
      );
      renderVisualState();
    },
    { signal }
  );

  svgElement.addEventListener(
    'keydown',
    (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        const anchorId = state.focusedId ?? state.lockedId ?? (nodes[0] ? String(nodes[0].id) : null);
        const nextId = findDirectionalNeighbor(anchorId, event.key);
        if (nextId) {
          state.focusedId = nextId;
          const node = nodeMap.get(nextId);
          announce(`${node?.name ?? nextId}, Takım ${node?.team ?? '-'}, ${node?.sample_count ?? 0} gözlem.`);
          renderVisualState();
        }
        return;
      }

      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const targetId = state.focusedId ?? (nodes[0] ? String(nodes[0].id) : null);
        if (!targetId) return;
        state.lockedId = state.lockedId === targetId ? null : targetId;
        const node = nodeMap.get(targetId);
        announce(state.lockedId ? `${node?.name ?? targetId} seçildi.` : 'Seçim kaldırıldı.');
        renderVisualState();
        return;
      }

      if (event.key === 'Escape') {
        if (state.lockedId || state.previewId || state.focusedId) {
          event.preventDefault();
          state.lockedId = null;
          state.previewId = null;
          state.focusedId = null;
          announce('Seçim sıfırlandı.');
          renderVisualState();
        }
      }
    },
    { signal }
  );

  const onMotionPrefChange = (e) => {
    prefersReducedMotion = e.matches;
    renderVisualState();
  };
  reducedMotionQuery.addEventListener?.('change', onMotionPrefChange, { signal });

  renderVisualState();

  return {
    selectNode(id) {
      const normalized = id === null ? null : String(id);
      state.lockedId = normalized && nodeMap.has(normalized) ? normalized : null;
      state.focusedId = state.lockedId;
      renderVisualState();
    },
    getState() {
      return { ...state, activeId: getActiveId() };
    },
    destroy() {
      abortController.abort();
      svg.attr('aria-activedescendant', null);
    },
  };
}
