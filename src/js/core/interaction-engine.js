// HPAnalytic Common Interaction & Field HUD Engine
// publication_authorized=false; review_required=true
// 105x68m pitch (7140 m2), equal X/Y scale, lon=maxX-minX, lat=maxY-minY.
// Never mutates source JSON; never assigns 0 to invalid coordinates; never fabricates xG/probability/pass receiver.
import { gsap } from 'gsap';
import { duration, ease } from '../motion-tokens.js';

const PITCH_LENGTH_M = 105;
const PITCH_WIDTH_M = 68;
const PITCH_AREA_M2 = PITCH_LENGTH_M * PITCH_WIDTH_M;

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function normalizeCoord(val, maxMeters) {
  if (!isFiniteNumber(val)) return null;
  if (val >= 0 && val <= maxMeters) return val;
  if (val >= 0 && val <= 1) return val * maxMeters;
  if (val >= 0 && val <= 100) return (val / 100) * maxMeters;
  return null;
}

export function computeFieldMetrics(players = [], opts = {}) {
  const valid = [];
  for (const p of players) {
    const x = normalizeCoord(p.x, PITCH_LENGTH_M);
    const y = normalizeCoord(p.y, PITCH_WIDTH_M);
    if (x !== null && y !== null) {
      valid.push({
        id: String(p.id ?? ''),
        name: p.name ?? 'UNKNOWN',
        team: p.team ?? 'UNKNOWN',
        x,
        y,
        events: isFiniteNumber(p.events) ? p.events : null,
      });
    }
  }

  if (!valid.length) {
    return {
      validCount: 0,
      pitchAreaM2: PITCH_AREA_M2,
      minX: null,
      maxX: null,
      longitudeM: null,
      minY: null,
      maxY: null,
      latitudeM: null,
      centroidX: null,
      centroidY: null,
      totalEvents: null,
      phase: opts.phase ?? 'UNKNOWN',
      timeBucket: opts.timeBucket ?? 'UNKNOWN',
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;
  let totalEvents = 0;
  let hasAnyEvent = false;

  for (const item of valid) {
    if (item.x < minX) minX = item.x;
    if (item.x > maxX) maxX = item.x;
    if (item.y < minY) minY = item.y;
    if (item.y > maxY) maxY = item.y;
    sumX += item.x;
    sumY += item.y;
    if (item.events !== null) {
      totalEvents += item.events;
      hasAnyEvent = true;
    }
  }

  return {
    validCount: valid.length,
    pitchAreaM2: PITCH_AREA_M2,
    minX,
    maxX,
    longitudeM: Number((maxX - minX).toFixed(2)),
    minY,
    maxY,
    latitudeM: Number((maxY - minY).toFixed(2)),
    centroidX: Number((sumX / valid.length).toFixed(2)),
    centroidY: Number((sumY / valid.length).toFixed(2)),
    totalEvents: hasAnyEvent ? totalEvents : null,
    phase: opts.phase ?? 'UNKNOWN',
    timeBucket: opts.timeBucket ?? 'UNKNOWN',
  };
}

export function createInteractionEngine({
  svgEl,
  players = [],
  links = [],
  initialPhase = 'UNKNOWN',
  initialTimeBucket = "00–15'",
  onSelect = () => {},
  onMove = () => {},
  onHudUpdate = () => {},
  initialTeam = null,
  initialShotReview = null,
} = {}) {
  if (!svgEl || typeof document === 'undefined') {
    return { pause() {}, resume() {}, lockPlayer() {}, clearSelection() {}, destroy() {} };
  }

  const abortController = new AbortController();
  const { signal } = abortController;

  const playerMap = new Map();
  for (const p of players) {
    const id = String(p.id);
    playerMap.set(id, {
      id,
      name: p.name ?? `Player ${id}`,
      team: p.team ?? 'UNKNOWN',
      x: normalizeCoord(p.x, PITCH_LENGTH_M),
      y: normalizeCoord(p.y, PITCH_WIDTH_M),
      events: isFiniteNumber(p.events) ? p.events : null,
    });
  }

  const normalizedLinks = links.map((l, idx) => ({
    id: String(l.id ?? idx),
    source: String(l.source),
    target: String(l.target),
    count: isFiniteNumber(l.count) ? l.count : null,
    verified: Boolean(l.verified),
  }));

  let lockedPlayerId = null;
  let activeDrag = null;
  let paused = false;
  let destroyed = false;
  let currentPhase = initialPhase;
  let currentTimeBucket = initialTimeBucket;
  let currentTeam = initialTeam;
  let currentShotReview = initialShotReview;
  let userHasControl = false;
  const motionQuery = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  let ambientTween = null;

  function metersToSvg(xm, ym) {
    const vb = svgEl.viewBox?.baseVal;
    const vw = vb && vb.width ? vb.width : PITCH_LENGTH_M;
    const vh = vb && vb.height ? vb.height : PITCH_WIDTH_M;
    return {
      px: (xm / PITCH_LENGTH_M) * vw,
      py: (ym / PITCH_WIDTH_M) * vh,
    };
  }

  function clientToMeters(clientX, clientY) {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: null, y: null };
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      x: Number((nx * PITCH_LENGTH_M).toFixed(2)),
      y: Number((ny * PITCH_WIDTH_M).toFixed(2)),
    };
  }

  function syncVisuals() {
    if (destroyed) return;
    const nodeEls = Array.from(svgEl.querySelectorAll('[data-player-id]'));
    const linkEls = Array.from(svgEl.querySelectorAll('[data-source][data-target]'));

    nodeEls.forEach((el) => {
      const pid = String(el.getAttribute('data-player-id'));
      const data = playerMap.get(pid);
      if (data && data.x !== null && data.y !== null) {
        const { px, py } = metersToSvg(data.x, data.y);
        el.setAttribute('transform', `translate(${px}, ${py})`);
      }

      const isSelected = lockedPlayerId !== null && lockedPlayerId === pid;
      el.setAttribute('aria-pressed', String(isSelected));
      const circle = el.querySelector('circle.hpa-player-dot') || el.querySelector('circle');
      if (circle) {
        circle.style.filter = isSelected ? 'drop-shadow(0 0 8px #B4FF39)' : '';
        circle.setAttribute('r', isSelected ? '9.5' : '6.5');
      }
      if (lockedPlayerId === null) {
        el.style.opacity = '1';
      } else {
        const connected = normalizedLinks.some(
          (l) => (l.source === lockedPlayerId && l.target === pid) || (l.target === lockedPlayerId && l.source === pid)
        );
        el.style.opacity = isSelected || connected ? '1' : '0.25';
      }
    });

    linkEls.forEach((line) => {
      const src = String(line.getAttribute('data-source'));
      const tgt = String(line.getAttribute('data-target'));
      const pSrc = playerMap.get(src);
      const pTgt = playerMap.get(tgt);

      if (pSrc && pSrc.x !== null && pSrc.y !== null) {
        const a = metersToSvg(pSrc.x, pSrc.y);
        line.setAttribute('x1', String(a.px));
        line.setAttribute('y1', String(a.py));
      }
      if (pTgt && pTgt.x !== null && pTgt.y !== null) {
        const b = metersToSvg(pTgt.x, pTgt.y);
        line.setAttribute('x2', String(b.px));
        line.setAttribute('y2', String(b.py));
      }

      if (lockedPlayerId === null) {
        line.style.opacity = '0.45';
        line.style.filter = '';
      } else {
        const touchesSelected = src === lockedPlayerId || tgt === lockedPlayerId;
        line.style.opacity = touchesSelected ? '1' : '0.05';
        line.style.filter = touchesSelected ? 'drop-shadow(0 0 8px #B4FF39)' : '';
      }
    });
  }

  function syncHud() {
    if (destroyed) return;
    const metrics = computeFieldMetrics(Array.from(playerMap.values()), {
      phase: currentPhase,
      timeBucket: currentTimeBucket,
    });
    const selectedPlayer = lockedPlayerId ? playerMap.get(lockedPlayerId) || null : null;
    onHudUpdate({
      metrics,
      selectedPlayer,
      context: { phase: currentPhase, timeBucket: currentTimeBucket, team: currentTeam, shotReview: currentShotReview },
      userHasControl,
    });
  }

  function takeControl() {
    userHasControl = true;
    svgEl.dataset.interactionMode = 'user';
    ambientTween?.pause();
    svgEl.style.setProperty('--hpa-ambient-glow', '0.04');
  }

  function syncMotionPreference() {
    if (motionQuery.matches || userHasControl || paused || destroyed) {
      ambientTween?.pause();
      svgEl.style.setProperty('--hpa-ambient-glow', '0.04');
      return;
    }
    if (!ambientTween) {
      ambientTween = gsap.to(svgEl, {
        '--hpa-ambient-glow': 0.13,
        duration: duration.cinematic,
        ease: ease.ui,
        repeat: -1,
        yoyo: true,
      });
    } else {
      ambientTween.resume();
    }
  }

  function lockPlayer(playerId) {
    if (destroyed) return;
    const id = playerId ? String(playerId) : null;
    if (id && !playerMap.has(id)) return;
    takeControl();
    lockedPlayerId = lockedPlayerId === id ? null : id;
    syncVisuals();
    syncHud();
    onSelect(lockedPlayerId ? playerMap.get(lockedPlayerId) : null);
  }

  function clearSelection() {
    if (destroyed) return;
    lockedPlayerId = null;
    syncVisuals();
    syncHud();
    onSelect(null);
  }

  function movePlayerByDelta(playerId, dxMeters, dyMeters) {
    if (destroyed || paused) return;
    const p = playerMap.get(String(playerId));
    if (!p || p.x === null || p.y === null) return;
    p.x = Number(Math.max(0, Math.min(PITCH_LENGTH_M, p.x + dxMeters)).toFixed(2));
    p.y = Number(Math.max(0, Math.min(PITCH_WIDTH_M, p.y + dyMeters)).toFixed(2));
    syncVisuals();
    syncHud();
    onMove({ ...p });
  }

  function finishDrag(event) {
    if (!activeDrag) return;
    const { pointerId, targetEl } = activeDrag;
    if (event && event.pointerId !== undefined && event.pointerId !== pointerId) return;
    try {
      targetEl?.releasePointerCapture?.(pointerId);
    } catch (_) {}
    activeDrag = null;
    syncVisuals();
    syncHud();
  }

  svgEl.addEventListener(
    'pointerdown',
    (event) => {
      if (destroyed || paused) return;
      takeControl();
      const nodeEl = event.target.closest?.('[data-player-id]');
      if (!nodeEl) {
        clearSelection();
        return;
      }
      const pid = String(nodeEl.getAttribute('data-player-id'));
      if (!playerMap.has(pid)) return;
      lockedPlayerId = pid;
      activeDrag = { playerId: pid, pointerId: event.pointerId, targetEl: nodeEl };
      try {
        nodeEl.setPointerCapture?.(event.pointerId);
      } catch (_) {}
      syncVisuals();
      syncHud();
      onSelect(playerMap.get(pid));
    },
    { signal }
  );

  svgEl.addEventListener(
    'pointermove',
    (event) => {
      if (destroyed || paused || !activeDrag || event.pointerId !== activeDrag.pointerId) return;
      const coords = clientToMeters(event.clientX, event.clientY);
      if (coords.x === null || coords.y === null) return;
      const p = playerMap.get(activeDrag.playerId);
      if (!p) return;
      p.x = coords.x;
      p.y = coords.y;
      syncVisuals();
      syncHud();
      onMove({ ...p });
    },
    { signal }
  );

  svgEl.addEventListener('pointerup', finishDrag, { signal });
  svgEl.addEventListener('pointercancel', finishDrag, { signal });
  svgEl.addEventListener('lostpointercapture', finishDrag, { signal });

  svgEl.addEventListener(
    'keydown',
    (event) => {
      if (destroyed || paused) return;
      const nodeEl = event.target.closest?.('[data-player-id]');
      const pid = nodeEl ? String(nodeEl.getAttribute('data-player-id')) : lockedPlayerId;
      const step = event.shiftKey ? 5 : 1.5;

      if (event.key === 'Escape') {
        takeControl();
        event.preventDefault();
        clearSelection();
        return;
      }
      if (!pid) return;

      if (event.key === 'Enter' || event.key === ' ') {
        takeControl();
        event.preventDefault();
        lockPlayer(pid);
      } else if (event.key === 'ArrowRight') {
        takeControl();
        event.preventDefault();
        movePlayerByDelta(pid, step, 0);
      } else if (event.key === 'ArrowLeft') {
        takeControl();
        event.preventDefault();
        movePlayerByDelta(pid, -step, 0);
      } else if (event.key === 'ArrowDown') {
        takeControl();
        event.preventDefault();
        movePlayerByDelta(pid, 0, step);
      } else if (event.key === 'ArrowUp') {
        takeControl();
        event.preventDefault();
        movePlayerByDelta(pid, 0, -step);
      }
    },
    { signal }
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && !destroyed) {
        clearSelection();
      }
    },
    { signal }
  );

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === svgEl) {
            paused = !entry.isIntersecting;
            syncMotionPreference();
          }
        }
      },
      { threshold: 0.05 }
    );
    io.observe(svgEl);
  }

  motionQuery.addEventListener?.('change', syncMotionPreference);

  svgEl.querySelectorAll('[data-player-id]').forEach((el) => {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
  });

  syncVisuals();
  syncHud();
  syncMotionPreference();

  return {
    pause() {
      paused = true;
      syncMotionPreference();
    },
    resume() {
      if (destroyed) return;
      paused = false;
      syncVisuals();
      syncHud();
      syncMotionPreference();
    },
    setContext({ phase, timeBucket, team, shotReview } = {}) {
      if (phase !== undefined) currentPhase = phase;
      if (timeBucket !== undefined) currentTimeBucket = timeBucket;
      if (team !== undefined) currentTeam = team;
      if (shotReview !== undefined) currentShotReview = shotReview;
      syncHud();
    },
    getState() {
      return {
        phase: currentPhase,
        timeBucket: currentTimeBucket,
        team: currentTeam,
        shotReview: currentShotReview,
        selectedPlayer: lockedPlayerId ? playerMap.get(lockedPlayerId) || null : null,
        userHasControl,
      };
    },
    lockPlayer,
    clearSelection,
    getMetrics() {
      return computeFieldMetrics(Array.from(playerMap.values()), {
        phase: currentPhase,
        timeBucket: currentTimeBucket,
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      paused = true;
      activeDrag = null;
      delete svgEl.dataset.interactionMode;
      io?.disconnect();
      io = null;
      ambientTween?.kill();
      ambientTween = null;
      motionQuery.removeEventListener?.('change', syncMotionPreference);
      abortController.abort();
    },
  };
}
