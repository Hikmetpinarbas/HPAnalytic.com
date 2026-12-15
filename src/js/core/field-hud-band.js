// HPAnalytic Field HUD Band — publication_authorized=false; review_required=true
// Syncs top band (phase color, minX-maxX longitude, outer-center alignment) and
// bottom band (meters/latitude, event density, match clock, 8 time slices, two-team density thermometers).
// Never fabricates xG, probability, receiver, goalkeeper, defender, or synthetic coordinates.

const PITCH_LEN_M = 105;
const PITCH_WID_M = 68;
const PITCH_AREA_M2 = PITCH_LEN_M * PITCH_WID_M;
const TIME_SLICES = ["00–15'", "15–30'", "30–45'", "45+1'", "45–60'", "60–75'", "75–90'", "90+'"];

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function normX(v) {
  const n = num(v);
  if (n === null) return null;
  if (n >= 0 && n <= PITCH_LEN_M) return n;
  if (n >= 0 && n <= 1) return n * PITCH_LEN_M;
  if (n >= 0 && n <= 100) return (n / 100) * PITCH_LEN_M;
  return null;
}

function normY(v) {
  const n = num(v);
  if (n === null) return null;
  if (n >= 0 && n <= PITCH_WID_M) return n;
  if (n >= 0 && n <= 1) return n * PITCH_WID_M;
  if (n >= 0 && n <= 100) return (n / 100) * PITCH_WID_M;
  return null;
}

export function buildFieldHudSnapshot({
  players = [],
  phase = 'UNKNOWN',
  phaseColor = '#B4FF39',
  matchClock = "00'",
  activeSliceIndex = 0,
  sliceEvents = null,
} = {}) {
  const valid = [];
  let teamAEvents = 0;
  let teamBEvents = 0;
  let hasA = false;
  let hasB = false;

  for (const p of players) {
    const x = normX(p.x);
    const y = normY(p.y);
    const ev = num(p.events);
    if (ev !== null) {
      if (p.team === 'A' || p.team === 'home') {
        teamAEvents += ev;
        hasA = true;
      } else if (p.team === 'B' || p.team === 'away') {
        teamBEvents += ev;
        hasB = true;
      }
    }
    if (x !== null && y !== null) {
      valid.push({ ...p, x, y, ev });
    }
  }

  if (!valid.length) {
    return {
      phase: phase || 'UNKNOWN',
      phaseColor: phaseColor || '#B4FF39',
      minX: null,
      maxX: null,
      longitudeM: null,
      minY: null,
      maxY: null,
      latitudeM: null,
      areaSpanM2: null,
      outerAlignmentM: null,
      matchClock: matchClock || "00'",
      activeSlice: TIME_SLICES[activeSliceIndex] || TIME_SLICES[0],
      activeSliceIndex: Math.max(0, Math.min(TIME_SLICES.length - 1, Number(activeSliceIndex) || 0)),
      teamAEvents: hasA ? teamAEvents : null,
      teamBEvents: hasB ? teamBEvents : null,
      totalEvents: hasA || hasB ? teamAEvents + teamBEvents : null,
      slices: TIME_SLICES.map((label, idx) => ({
        label,
        index: idx,
        count: Array.isArray(sliceEvents) && num(sliceEvents[idx]) !== null ? sliceEvents[idx] : null,
      })),
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minXPt = null;
  let maxXPt = null;

  for (const pt of valid) {
    if (pt.x < minX) {
      minX = pt.x;
      minXPt = pt;
    }
    if (pt.x > maxX) {
      maxX = pt.x;
      maxXPt = pt;
    }
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  const outerAlignmentM =
    minXPt && maxXPt ? Number(Math.abs(maxXPt.y - minXPt.y).toFixed(2)) : null;

  const lonM = Number((maxX - minX).toFixed(2));
  const latM = Number((maxY - minY).toFixed(2));
  const areaSpanM2 = Number(Math.min(PITCH_AREA_M2, Math.max(0, lonM * latM)).toFixed(1));
  const clampedIdx = Math.max(0, Math.min(TIME_SLICES.length - 1, Number(activeSliceIndex) || 0));

  return {
    phase: phase || 'UNKNOWN',
    phaseColor: phaseColor || '#B4FF39',
    minX: Number(minX.toFixed(2)),
    maxX: Number(maxX.toFixed(2)),
    longitudeM: lonM,
    minY: Number(minY.toFixed(2)),
    maxY: Number(maxY.toFixed(2)),
    latitudeM: latM,
    areaSpanM2,
    outerAlignmentM,
    matchClock: matchClock || "00'",
    activeSlice: TIME_SLICES[clampedIdx],
    activeSliceIndex: clampedIdx,
    teamAEvents: hasA ? teamAEvents : null,
    teamBEvents: hasB ? teamBEvents : null,
    totalEvents: hasA || hasB ? teamAEvents + teamBEvents : null,
    slices: TIME_SLICES.map((label, idx) => ({
      label,
      index: idx,
      count: Array.isArray(sliceEvents) && num(sliceEvents[idx]) !== null ? sliceEvents[idx] : null,
    })),
  };
}

export function createFieldHudBand({
  topBandEl,
  bottomBandEl,
  initialPlayers = [],
  initialState = {},
  onSliceSelect = () => {},
} = {}) {
  if (!topBandEl && !bottomBandEl) {
    return { update() {}, destroy() {} };
  }

  const abortController = new AbortController();
  const { signal } = abortController;

  let currentPlayers = Array.isArray(initialPlayers) ? initialPlayers.map((p) => ({ ...p })) : [];
  let state = {
    phase: initialState.phase ?? 'UNKNOWN',
    phaseColor: initialState.phaseColor ?? '#B4FF39',
    matchClock: initialState.matchClock ?? "00'",
    activeSliceIndex: initialState.activeSliceIndex ?? 0,
    sliceEvents: initialState.sliceEvents ?? null,
  };

  function render() {
    const snap = buildFieldHudSnapshot({
      players: currentPlayers,
      phase: state.phase,
      phaseColor: state.phaseColor,
      matchClock: state.matchClock,
      activeSliceIndex: state.activeSliceIndex,
      sliceEvents: state.sliceEvents,
    });

    if (topBandEl) {
      topBandEl.style.setProperty('--hpa-phase-color', snap.phaseColor);
      const phaseEl = topBandEl.querySelector('[data-hud-phase]');
      const lonRangeEl = topBandEl.querySelector('[data-hud-lon-range]');
      const lonValEl = topBandEl.querySelector('[data-hud-lon]');
      const alignEl = topBandEl.querySelector('[data-hud-outer-align]');

      if (phaseEl) phaseEl.textContent = snap.phase;
      if (lonRangeEl) {
        lonRangeEl.textContent =
          snap.minX !== null && snap.maxX !== null
            ? `${snap.minX.toFixed(1)}m – ${snap.maxX.toFixed(1)}m`
            : 'UNKNOWN';
      }
      if (lonValEl) {
        lonValEl.textContent = snap.longitudeM !== null ? `${snap.longitudeM}m` : 'UNKNOWN';
      }
      if (alignEl) {
        alignEl.textContent = snap.outerAlignmentM !== null ? `${snap.outerAlignmentM}m` : 'UNKNOWN';
      }
    }

    if (bottomBandEl) {
      const spanEl = bottomBandEl.querySelector('[data-hud-span]');
      const latEl = bottomBandEl.querySelector('[data-hud-lat]');
      const clockEl = bottomBandEl.querySelector('[data-hud-clock]');
      const sliceLabelEl = bottomBandEl.querySelector('[data-hud-slice]');
      const teamAValEl = bottomBandEl.querySelector('[data-hud-team-a-val]');
      const teamBValEl = bottomBandEl.querySelector('[data-hud-team-b-val]');
      const teamABarEl = bottomBandEl.querySelector('[data-hud-team-a-bar]');
      const teamBBarEl = bottomBandEl.querySelector('[data-hud-team-b-bar]');

      if (spanEl) {
        spanEl.textContent = snap.areaSpanM2 !== null ? `${snap.areaSpanM2} m²` : 'UNKNOWN';
      }
      if (latEl) {
        latEl.textContent = snap.latitudeM !== null ? `${snap.latitudeM}m` : 'UNKNOWN';
      }
      if (clockEl) {
        clockEl.textContent = snap.matchClock;
      }
      if (sliceLabelEl) {
        sliceLabelEl.textContent = snap.activeSlice;
      }

      const maxTeam = Math.max(1, snap.teamAEvents ?? 0, snap.teamBEvents ?? 0);
      if (teamAValEl) {
        teamAValEl.textContent = snap.teamAEvents !== null ? `${snap.teamAEvents}` : 'UNKNOWN';
      }
      if (teamBValEl) {
        teamBValEl.textContent = snap.teamBEvents !== null ? `${snap.teamBEvents}` : 'UNKNOWN';
      }
      if (teamABarEl) {
        const pctA = snap.teamAEvents !== null ? Math.round((snap.teamAEvents / maxTeam) * 100) : 0;
        teamABarEl.style.width = `${pctA}%`;
      }
      if (teamBBarEl) {
        const pctB = snap.teamBEvents !== null ? Math.round((snap.teamBEvents / maxTeam) * 100) : 0;
        teamBBarEl.style.width = `${pctB}%`;
      }

      const sliceBtns = Array.from(bottomBandEl.querySelectorAll('[data-slice-index]'));
      sliceBtns.forEach((btn) => {
        const idx = Number(btn.getAttribute('data-slice-index'));
        btn.setAttribute('aria-pressed', String(idx === snap.activeSliceIndex));
      });
    }

    return snap;
  }

  if (bottomBandEl) {
    bottomBandEl.addEventListener(
      'click',
      (event) => {
        const btn = event.target.closest?.('[data-slice-index]');
        if (!btn) return;
        const idx = Number(btn.getAttribute('data-slice-index'));
        if (!Number.isInteger(idx) || idx < 0 || idx >= TIME_SLICES.length) return;
        state.activeSliceIndex = idx;
        const snap = render();
        onSliceSelect(snap);
      },
      { signal }
    );
  }

  render();

  return {
    update({ players, phase, phaseColor, matchClock, activeSliceIndex, sliceEvents } = {}) {
      if (Array.isArray(players)) currentPlayers = players.map((p) => ({ ...p }));
      if (phase !== undefined) state.phase = phase;
      if (phaseColor !== undefined) state.phaseColor = phaseColor;
      if (matchClock !== undefined) state.matchClock = matchClock;
      if (activeSliceIndex !== undefined) state.activeSliceIndex = activeSliceIndex;
      if (sliceEvents !== undefined) state.sliceEvents = sliceEvents;
      return render();
    },
    getSnapshot() {
      return buildFieldHudSnapshot({
        players: currentPlayers,
        phase: state.phase,
        phaseColor: state.phaseColor,
        matchClock: state.matchClock,
        activeSliceIndex: state.activeSliceIndex,
        sliceEvents: state.sliceEvents,
      });
    },
    destroy() {
      abortController.abort();
    },
  };
}

// ── Actor Contract adapter ──
const HUD_BAND_ACTOR_ID = 'hud-band';

function attachHudBandActor(director) {
  if (!director || typeof director.register !== 'function') return null;
  const root = typeof document !== 'undefined'
    ? document.querySelector('[data-hud-band], .field-hud-band, .hp-telemetry-hud')
    : null;
  if (!root) return null;
  director.register(HUD_BAND_ACTOR_ID, {
    el: root,
    async mount() {
      root.dataset.sceneActor = HUD_BAND_ACTOR_ID;
      root.classList.add('hud-band--ready');
      root.style.setProperty('--hud-opacity', '1');
    },
    async enter(mode) {
      root.dataset.sceneState = mode;
      root.style.setProperty('--hud-opacity', mode === 'solo' ? '1' : '0.62');
    },
    async suspend() {
      root.dataset.sceneState = 'resting';
      root.style.setProperty('--hud-opacity', '0');
    },
  });
  return root;
}

export { attachHudBandActor, HUD_BAND_ACTOR_ID };
