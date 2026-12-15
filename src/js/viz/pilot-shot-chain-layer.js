// REVIEW_REQUIRED: publication_authorized=false | Eşit şut boyutu zorunlu; 13 şuta yapay zincir bağlanmaz.
import * as d3 from 'd3';
import { pitch as d3SoccerPitch } from 'd3-soccer';
import { gsap } from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

export function createPilotShotChainLayer({
  containerEl,
  shots = [],
  chains = [],
  onShotSelect = () => {},
} = {}) {
  if (!containerEl) {
    throw new Error('createPilotShotChainLayer: containerEl gereklidir.');
  }

  const abortController = new AbortController();
  const { signal } = abortController;
  const reducedMotionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  const pitchGenerator = d3SoccerPitch().height(340).goals('box');
  const pitchWidth = pitchGenerator.width();
  const pitchHeight = pitchGenerator.height();

  const root = d3.select(containerEl);
  root.selectAll('svg.hp-pitch-svg').remove();

  const svg = root
    .append('svg')
    .attr('class', 'hp-pitch-svg')
    .attr('viewBox', `0 0 ${pitchWidth} ${pitchHeight}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .attr('role', 'img')
    .attr(
      'aria-label',
      '105x68 taktik saha üzerinde eşit ölçekli şut konumları ve 15 saniye pencereli pas zincirleri.'
    );

  svg.style('width', '100%').style('height', 'auto').style('display', 'block');

  const pitchGroup = svg.append('g').attr('class', 'hp-pitch-base').call(pitchGenerator);

  const belowLayer = pitchGroup.select('#below');
  const aboveLayer = pitchGroup.select('#above');

  const xScale = d3.scaleLinear().domain([0, 105]).range([0, pitchWidth]);
  const yScale = d3.scaleLinear().domain([0, 68]).range([0, pitchHeight]);

  const lineGenerator = d3
    .line()
    .x((d) => xScale(d.x))
    .y((d) => yScale(d.y));

  const verifiedChains = chains.filter((c) => c.verified15s && Array.isArray(c.points) && c.points.length >= 2);

  const chainPaths = belowLayer
    .selectAll('path.hp-temporal-chain')
    .data(verifiedChains, (d) => String(d.id))
    .join('path')
    .attr('class', 'hp-temporal-chain')
    .attr('d', (d) => lineGenerator(d.points))
    .attr('fill', 'none')
    .attr('stroke', '#B4FF39')
    .attr('stroke-width', 1.6)
    .attr('stroke-opacity', 0.16)
    .attr('stroke-linecap', 'round');

  const EQUAL_SHOT_RADIUS = 5.5;

  const shotGroups = aboveLayer
    .selectAll('g.hp-shot-marker')
    .data(shots, (d) => String(d.id))
    .join((enter) => {
      const g = enter
        .append('g')
        .attr('class', 'hp-shot-marker')
        .attr('role', 'button')
        .attr('tabindex', '0')
        .style('cursor', 'pointer')
        .style('touch-action', 'manipulation');

      g.append('circle').attr('r', 18).attr('fill', 'transparent');
      g.append('circle').attr('class', 'hp-shot-glyph').attr('r', EQUAL_SHOT_RADIUS);
      g.append('circle').attr('class', 'hp-shot-unmatched-ring').attr('r', EQUAL_SHOT_RADIUS + 3.5).attr('fill', 'none');
      g.append('circle').attr('class', 'hp-shot-goal-dot').attr('r', 2);

      return g;
    });

  shotGroups
    .attr('transform', (d) => `translate(${xScale(d.x)}, ${yScale(d.y)})`)
    .attr('data-match-quality', (d) => d.matchQuality || 'UNMATCHED')
    .attr('aria-label', (d) => {
      const chainText = d.chainId ? '15s aday zincir bağlı' : 'zincir bağlantısı yok (15s pencere dışı)';
      return `${d.player || 'Oyuncu'}, ${d.minute ?? '-'}'. dakika, sonuç: ${d.outcome || 'bilinmiyor'}, ${chainText}. Eşit ölçek.`;
    });

  shotGroups
    .select('circle.hp-shot-glyph')
    .attr('fill', (d) => (d.outcome === 'Goal' ? '#B4FF39' : 'rgba(15, 23, 42, 0.85)'))
    .attr('stroke', (d) => (d.matchQuality === 'UNMATCHED' ? '#94A3B8' : '#F8FAFC'))
    .attr('stroke-width', 1.5);

  shotGroups
    .select('circle.hp-shot-unmatched-ring')
    .attr('stroke', '#64748B')
    .attr('stroke-width', 1)
    .attr('stroke-dasharray', '2 2')
    .style('display', (d) => (d.chainId ? 'none' : null));

  shotGroups
    .select('circle.hp-shot-goal-dot')
    .attr('fill', '#090D16')
    .style('display', (d) => (d.outcome === 'Goal' ? null : 'none'));

  let activeChainTween = null;

  function highlightShot(shotDatum) {
    if (activeChainTween) {
      activeChainTween.kill();
      activeChainTween = null;
    }

    const selectedChainId = shotDatum?.chainId ? String(shotDatum.chainId) : null;

    chainPaths
      .attr('stroke-opacity', (d) => (selectedChainId && String(d.id) === selectedChainId ? 0.95 : 0.08))
      .attr('stroke-width', (d) => (selectedChainId && String(d.id) === selectedChainId ? 2.4 : 1.4));

    if (selectedChainId && !reducedMotionQuery.matches) {
      const targetPath = chainPaths.filter((d) => String(d.id) === selectedChainId).node();
      if (targetPath) {
        activeChainTween = gsap.fromTo(
          targetPath,
          { drawSVG: '0%' },
          { drawSVG: '100%', duration: 0.55, ease: 'power2.out' }
        );
      }
    }

    onShotSelect(shotDatum ?? null);
  }

  svg.node().addEventListener(
    'click',
    (event) => {
      const markerEl = event.target.closest?.('g.hp-shot-marker');
      if (!markerEl) {
        highlightShot(null);
        return;
      }
      highlightShot(d3.select(markerEl).datum());
    },
    { signal }
  );

  svg.node().addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Escape') return;
      if (event.key === 'Escape') {
        highlightShot(null);
        return;
      }
      const markerEl = event.target.closest?.('g.hp-shot-marker');
      if (markerEl) {
        event.preventDefault();
        highlightShot(d3.select(markerEl).datum());
      }
    },
    { signal }
  );

  return {
    highlightShotById(shotId) {
      const found = shots.find((s) => String(s.id) === String(shotId)) || null;
      highlightShot(found);
    },
    destroy() {
      if (activeChainTween) activeChainTween.kill();
      abortController.abort();
      root.selectAll('svg.hp-pitch-svg').remove();
    },
  };
}
