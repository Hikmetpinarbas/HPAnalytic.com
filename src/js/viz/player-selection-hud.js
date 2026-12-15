// REVIEW_REQUIRED: publication_authorized=false | Doğrulanmamış xG/olasılık veya uydurma metrik üretmez.

const DEFAULTS = {
  nodeSelector: '.hpa-node',
  linkSelector: '.hpa-link',
  activeOpacity: 1,
  inactiveOpacity: 0.05,
  activeRadius: 12,
  normalRadius: 7,
};

export function createPlayerSelection(svgRoot, options = {}) {
  if (!svgRoot || typeof svgRoot.querySelectorAll !== 'function') {
    return { clearSelection() {}, destroy() {} };
  }

  const cfg = { ...DEFAULTS, ...options };
  const nodes = Array.from(svgRoot.querySelectorAll(cfg.nodeSelector));
  const links = Array.from(svgRoot.querySelectorAll(cfg.linkSelector));
  const abortController = new AbortController();
  const { signal } = abortController;

  let selected = null;

  function dispatchSelectionEvent(playerId, meta = {}) {
    if (typeof document === 'undefined') return;
    document.dispatchEvent(
      new CustomEvent('hpa:player-selected', {
        detail: { playerId, ...meta },
      })
    );
  }

  function dispatchClearEvent() {
    if (typeof document === 'undefined') return;
    document.dispatchEvent(new CustomEvent('hpa:player-cleared'));
  }

  function clearSelection() {
    selected = null;

    nodes.forEach((node) => {
      node.style.opacity = '1';
      node.setAttribute('aria-pressed', 'false');
      const circle = node.querySelector('circle');
      if (circle) {
        circle.setAttribute('r', String(cfg.normalRadius));
        circle.style.filter = '';
      }
    });

    links.forEach((link) => {
      link.style.opacity = '1';
      link.style.filter = '';
    });

    dispatchClearEvent();
  }

  function selectPlayer(playerId) {
    if (!playerId) return;
    selected = String(playerId);

    let connectedCount = 0;

    nodes.forEach((node) => {
      const id = String(node.dataset.player || '');
      const isSelected = id === selected;
      node.setAttribute('aria-pressed', String(isSelected));
      const circle = node.querySelector('circle');

      if (isSelected) {
        node.style.opacity = '1';
        if (circle) {
          circle.setAttribute('r', String(cfg.activeRadius));
          circle.style.filter = 'drop-shadow(0 0 8px #B4FF39)';
        }
      } else {
        node.style.opacity = '0.2';
        if (circle) {
          circle.setAttribute('r', String(cfg.normalRadius));
          circle.style.filter = '';
        }
      }
    });

    links.forEach((link) => {
      const source = String(link.dataset.source || '');
      const target = String(link.dataset.target || '');
      const active = source === selected || target === selected;
      if (active) connectedCount += 1;

      link.style.opacity = String(active ? cfg.activeOpacity : cfg.inactiveOpacity);
      link.style.filter = active ? 'drop-shadow(0 0 8px #B4FF39)' : '';
    });

    dispatchSelectionEvent(selected, { connectedCount });
  }

  function onNodeClick(e) {
    const node = e.currentTarget;
    const id = String(node?.dataset?.player || '');
    if (!id) return;
    if (selected === id) {
      clearSelection();
      return;
    }
    selectPlayer(id);
  }

  nodes.forEach((node, index) => {
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.dataset.index = String(index);

    node.addEventListener('click', onNodeClick, { signal });
    node.addEventListener(
      'keydown',
      (e) => {
        const current = Number(node.dataset.index);
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onNodeClick({ currentTarget: node });
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = nodes[(current + 1) % nodes.length];
          next?.focus?.();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = nodes[(current - 1 + nodes.length) % nodes.length];
          prev?.focus?.();
        }
      },
      { signal }
    );
  });

  function escHandler(e) {
    if (e.key === 'Escape' && selected !== null) {
      clearSelection();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', escHandler, { signal });
  }

  return {
    selectPlayer,
    clearSelection,
    destroy() {
      abortController.abort();
    },
  };
}

export function initFieldHUD(scopeRoot = typeof document !== 'undefined' ? document : null) {
  if (!scopeRoot || typeof document === 'undefined') {
    return { destroy() {} };
  }

  const abortController = new AbortController();
  const { signal } = abortController;

  const topBand = scopeRoot.querySelector('[data-team-width]');
  const bottomBand = scopeRoot.querySelector('[data-event-density]');
  const playerNameEl = scopeRoot.querySelector('[data-player-name]');
  const linksEl = scopeRoot.querySelector('[data-links]');

  const onSelected = (e) => {
    const detail = e.detail || {};
    const playerId = detail.playerId;

    if (topBand) topBand.classList.add('active');
    if (bottomBand) bottomBand.classList.add('active');
    if (playerNameEl) playerNameEl.textContent = `Player ${playerId}`;
    if (linksEl && typeof detail.connectedCount === 'number') {
      linksEl.textContent = String(detail.connectedCount);
    }
  };

  const onCleared = () => {
    if (topBand) topBand.classList.remove('active');
    if (bottomBand) bottomBand.classList.remove('active');
    if (playerNameEl) playerNameEl.textContent = 'No Selection';
    if (linksEl) linksEl.textContent = '--';
  };

  document.addEventListener('hpa:player-selected', onSelected, { signal });
  document.addEventListener('hpa:player-cleared', onCleared, { signal });

  return {
    destroy() {
      abortController.abort();
    },
  };
}
