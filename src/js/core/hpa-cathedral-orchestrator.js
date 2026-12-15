// HPAnalytic Cathedral Orchestrator — publication_authorized=false; review_required=true
// Connects interaction-engine.js + field-hud-band.js + existing visual/motion/audit modules
// without fabricating xG, win probability, pass receiver/trajectory, goalkeeper, or defender pressure.

import { runAwardLayerAudit } from './award-layer.js';
import { initHeroEngine } from '../hero-engine.js';
import { initStorytellingEngine } from '../storytelling-engine.js';
import { createTactileChapterEngine } from './tactile-chapter-engine.js';
import { createSpatialNodeSelector } from '../viz/spatial-node-selector.js';
import { createAdaptiveTelemetryHud } from '../ui/adaptive-telemetry-hud.js';
import { createPilotShotChainLayer } from '../viz/pilot-shot-chain-layer.js';
import { createPlayerSelection, initFieldHUD } from '../viz/player-selection-hud.js';
import { createInteractionEngine } from './interaction-engine.js';
import { createFieldHudBand, attachHudBandActor } from './field-hud-band.js';
import { attachFormationsActor } from '../hub-formations.js';

export function mountCathedralOrchestrator({
  rootEl = typeof document !== 'undefined' ? document : null,
  heroEl = null,
  storyContainerEl = null,
  networkSvgEl = null,
  shotContainerEl = null,
  popoverEl = null,
  mobileDockEl = null,
  desktopHostEl = typeof document !== 'undefined' ? document.body : null,
  topBandEl = null,
  bottomBandEl = null,
  topHudEls = {},
  bottomHudEls = {},
  liveRegionEl = null,
  progressRailEl = null,
  graphData = { nodes: [], edges: [] },
  pilotData = { shots: [], chains: [] },
  hudInitialState = {},
  unverifiedObservationCount = 161,
  pilotSummary = { matched: 49, exact: 23, unmatched: 13, total: 62 },
  enableAuditLog = false,
} = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { audit: null, hudBand: null, interaction: null, destroy() {} };
  }

  const disposers = [];

  if (heroEl) {
    const heroCtrl = initHeroEngine(heroEl);
    if (heroCtrl?.destroy) disposers.push(() => heroCtrl.destroy());
  }

  if (storyContainerEl) {
    const storyCtrl = initStorytellingEngine(storyContainerEl);
    if (storyCtrl?.destroy) disposers.push(() => storyCtrl.destroy());
  }

  const chapterCtrl = createTactileChapterEngine({
    rootEl: document.documentElement,
    chapterSelector: '[data-chapter]',
    progressRailEl,
  });
  if (chapterCtrl?.destroy) disposers.push(() => chapterCtrl.destroy());

  const hudBand = topBandEl || bottomBandEl
    ? createFieldHudBand({
        topBandEl,
        bottomBandEl,
        initialPlayers: graphData.nodes || [],
        initialState: hudInitialState,
        onSliceSelect: (snap) => {
          if (snap && snap.activeSlice) {
            interactionCtrl?.setContext?.({ timeBucket: snap.activeSlice });
          }
        },
      })
    : null;
  if (hudBand?.destroy) disposers.push(() => hudBand.destroy());

  const hudCtrl = popoverEl
    ? createAdaptiveTelemetryHud({
        popoverEl,
        mobileDockEl,
        desktopHostEl,
        topHudEls,
        bottomHudEls,
        allNodes: graphData.nodes || [],
        allEdges: graphData.edges || [],
        unverifiedObservationCount,
        pilotSummary,
      })
    : null;
  if (hudCtrl?.destroy) disposers.push(() => hudCtrl.destroy());

  let interactionCtrl = null;
  if (networkSvgEl) {
    interactionCtrl = createInteractionEngine({
      svgEl: networkSvgEl,
      players: graphData.nodes || [],
      links: graphData.edges || [],
      initialPhase: hudInitialState.phase ?? 'UNKNOWN',
      initialTimeBucket: hudInitialState.activeSlice ?? "00–15'",
      onMove: (movedPlayer) => {
        if (!hudBand || !movedPlayer) return;
        const nextPlayers = (graphData.nodes || []).map((n) =>
          String(n.id) === String(movedPlayer.id) ? { ...n, x: movedPlayer.x, y: movedPlayer.y } : n
        );
        hudBand.update({ players: nextPlayers });
      },
      onHudUpdate: ({ metrics }) => {
        if (hudBand && metrics) {
          hudBand.update({
            phase: metrics.phase,
            matchClock: metrics.timeBucket,
          });
        }
      },
    });
    if (interactionCtrl?.destroy) disposers.push(() => interactionCtrl.destroy());

    const selectorCtrl = createSpatialNodeSelector({
      svgElement: networkSvgEl,
      nodes: graphData.nodes || [],
      edges: graphData.edges || [],
      liveRegionEl,
      onStateChange: (selection) => {
        hudCtrl?.update?.(selection);
      },
    });
    if (selectorCtrl?.destroy) disposers.push(() => selectorCtrl.destroy());

    const selCtrl = createPlayerSelection(networkSvgEl);
    if (selCtrl?.destroy) disposers.push(() => selCtrl.destroy());
  }

  const fieldHudCtrl = initFieldHUD(document);
  if (fieldHudCtrl?.destroy) disposers.push(() => fieldHudCtrl.destroy());

  if (shotContainerEl) {
    const shotCtrl = createPilotShotChainLayer({
      containerEl: shotContainerEl,
      shots: pilotData.shots || [],
      chains: pilotData.chains || [],
    });
    if (shotCtrl?.destroy) disposers.push(() => shotCtrl.destroy());
  }

  const audit = runAwardLayerAudit({ rootEl: document.body });
  if (enableAuditLog && typeof console !== 'undefined') {
    console.info('[hpa-cathedral-audit]', audit);
  }

  return {
    audit,
    hudBand,
    interaction: interactionCtrl,
    destroy() {
      while (disposers.length) {
        const fn = disposers.pop();
        try { fn(); } catch (_) {}
      }
    },
  };
}

// ═══════════════════════════════════════════════════════════════════
// HPA · SCENE DIRECTOR — publication_authorized=false · review_required=true
// ═══════════════════════════════════════════════════════════════════

const HPA_SCENE_STATES = Object.freeze({ RESTING: 'resting', CHORUS: 'chorus', SOLO: 'solo' });

const HPA_CUES = Object.freeze([
  { id: 'cue-01-arrival',   solo: 'hero',             chorus: ['hud-band', 'formations'] },
  { id: 'cue-02-formation', solo: 'formations',       chorus: ['hud-band', 'telemetry'] },
  { id: 'cue-03-selection', solo: 'spatial-selector', chorus: ['hud-band', 'formations'] },
  { id: 'cue-04-evidence',  solo: 'evidence-chain',   chorus: ['telemetry'] },
  { id: 'cue-05-rest',      solo: null,               chorus: [] }
]);

class HpaSceneDirector {
  constructor({ bus, cueSheet = HPA_CUES } = {}) {
    this.bus       = bus || (typeof EventTarget !== 'undefined' ? new EventTarget() : null);
    this.actors    = new Map();
    this.cueSheet  = cueSheet;
    this.cueIndex  = 0;
    this.state     = HPA_SCENE_STATES.RESTING;
    this._rm       = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : { matches: false };
    this._rm.addEventListener?.('change', () => this._applyMotionMode());
    this._applyMotionMode();
    this._installOverflowGuard();
  }

  register(id, actor) {
    if (!id || !actor) return this;
    this.actors.set(id, actor);
    actor.__id = id;
    return this;
  }

  async mountAll() {
    for (const [id, actor] of this.actors) {
      if (typeof actor.mount !== 'function') continue;
      try { await actor.mount(this._ctxFor(id)); }
      catch (e) { console.warn(`[scene] mount failed · ${id}`, e); }
    }
    return this;
  }

  async goTo(cueId) {
    const idx = this.cueSheet.findIndex(c => c.id === cueId);
    if (idx < 0) return this;
    const from = this.cueSheet[this.cueIndex];
    const to   = this.cueSheet[idx];
    this.bus?.dispatchEvent(new CustomEvent('scene:transition', { detail: { from, to } }));
    this.cueIndex = idx;
    this.state    = to.solo ? HPA_SCENE_STATES.SOLO : HPA_SCENE_STATES.CHORUS;
    await this._applyCue(to);
    this.bus?.dispatchEvent(new CustomEvent('scene:entered', { detail: { cue: to } }));
    return this;
  }

  async _applyCue(cue) {
    for (const [id, actor] of this.actors) {
      const mode = cue.solo === id ? HPA_SCENE_STATES.SOLO
                 : (cue.chorus || []).includes(id) ? HPA_SCENE_STATES.CHORUS
                 : HPA_SCENE_STATES.RESTING;
      const el = actor.el || actor.root;
      if (el?.dataset) el.dataset.sceneState = mode;
      try {
        if (mode === HPA_SCENE_STATES.RESTING && typeof actor.suspend === 'function') await actor.suspend();
        else if (mode !== HPA_SCENE_STATES.RESTING && typeof actor.enter === 'function') await actor.enter(mode, this._ctxFor(id));
      } catch (e) { console.warn(`[scene] cue ${cue.id} · ${id}`, e); }
    }
  }

  _ctxFor() {
    return {
      bus: this.bus,
      state: this.state,
      pitch: { lengthM: 105, widthM: 68, areaM2: 7140, equalScale: true, aspectRatio: 105 / 68 },
      reducedMotion: Boolean(this._rm.matches),
      publication_authorized: false,
      review_required: true
    };
  }

  _applyMotionMode() {
    if (typeof document === 'undefined') return;
    const reduce = Boolean(this._rm.matches);
    document.documentElement.classList.toggle('hpa-reduced-motion', reduce);
    this.bus?.dispatchEvent(new CustomEvent('scene:motion', { detail: { reduce } }));
  }

  _installOverflowGuard() {
    if (typeof document === 'undefined') return;
    if (document.documentElement.dataset.hpaOverflowGuard === 'on') return;
    document.documentElement.dataset.hpaOverflowGuard = 'on';
    const s = document.createElement('style');
    s.textContent = 'html,body{overflow-x:clip}';
    document.head.appendChild(s);
  }
}

const __sceneBus = typeof EventTarget !== 'undefined' ? new EventTarget() : null;
export const sceneDirector = new HpaSceneDirector({ bus: __sceneBus });

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  queueMicrotask(() => {
    attachHudBandActor(sceneDirector);
    attachFormationsActor(sceneDirector);
    sceneDirector.mountAll().then(() => sceneDirector.goTo('cue-01-arrival'));
    window.__HPA_SCENE__ = { director: sceneDirector, bus: __sceneBus };
  });
}

export { HpaSceneDirector, HPA_CUES, HPA_SCENE_STATES };
