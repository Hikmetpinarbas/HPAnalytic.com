// REVIEW_REQUIRED: publication_authorized=false
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export function createTactileChapterEngine({
  rootEl = typeof document !== 'undefined' ? document.documentElement : null,
  chapterSelector = '[data-chapter]',
  progressRailEl = null,
  onChapterEnter = () => {},
  onProgress = () => {},
} = {}) {
  if (typeof document === 'undefined' || !rootEl) {
    return { goToChapter: () => {}, refresh: () => {}, destroy: () => {} };
  }

  const chapterEls = Array.from(document.querySelectorAll(chapterSelector));
  if (!chapterEls.length) {
    return { goToChapter: () => {}, refresh: () => {}, destroy: () => {} };
  }

  let lenis = null;
  let tickerCallback = null;
  let intersectionObserver = null;
  let activeChapterId = chapterEls[0].dataset.chapter || '01';
  const abortController = new AbortController();

  const mm = gsap.matchMedia();

  function setChapterState(chapterEl, progress = 0, isEntry = false) {
    const id = chapterEl.dataset.chapter || '';
    const clamped = Math.max(0, Math.min(1, progress));

    chapterEl.style.setProperty('--chapter-progress', clamped.toFixed(4));

    if (progressRailEl) {
      const globalIndex = chapterEls.indexOf(chapterEl);
      const totalProgress = (globalIndex + clamped) / Math.max(1, chapterEls.length);
      progressRailEl.style.setProperty('--story-progress', totalProgress.toFixed(4));
      progressRailEl.setAttribute('aria-valuenow', String(Math.round(totalProgress * 100)));
    }

    if (isEntry && id !== activeChapterId) {
      activeChapterId = id;
      rootEl.dataset.activeChapter = id;

      for (const el of chapterEls) {
        const isCurrent = el === chapterEl;
        el.classList.toggle('is-active-chapter', isCurrent);
        el.setAttribute('aria-current', isCurrent ? 'step' : 'false');
      }

      onChapterEnter({
        id,
        index: chapterEls.indexOf(chapterEl),
        element: chapterEl,
        evidenceScope: chapterEl.dataset.evidenceScope || null,
      });
    }

    onProgress({ id, progress: clamped, element: chapterEl });
  }

  rootEl.dataset.activeChapter = activeChapterId;
  chapterEls[0].classList.add('is-active-chapter');
  chapterEls[0].setAttribute('aria-current', 'step');

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.0,
    });

    const onLenisScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onLenisScroll);

    tickerCallback = (time) => {
      lenis?.raf(time * 1000);
    };
    gsap.ticker.add(tickerCallback);
    gsap.ticker.lagSmoothing(0);

    const triggers = chapterEls.map((chapterEl) =>
      ScrollTrigger.create({
        trigger: chapterEl,
        start: 'top 58%',
        end: 'bottom 42%',
        onEnter: () => setChapterState(chapterEl, 0, true),
        onEnterBack: () => setChapterState(chapterEl, 1, true),
        onUpdate: (self) => setChapterState(chapterEl, self.progress, false),
      })
    );

    const revealEls = chapterEls
      .map((el) => el.querySelector('[data-tactile-card]'))
      .filter(Boolean);

    const cardTweens = revealEls.map((cardEl) =>
      gsap.fromTo(
        cardEl,
        { y: 14, opacity: 0.84 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: cardEl,
            start: 'top 82%',
            once: true,
          },
        }
      )
    );

    return () => {
      for (const st of triggers) st.kill();
      for (const tw of cardTweens) tw.kill();
      if (tickerCallback) {
        gsap.ticker.remove(tickerCallback);
        tickerCallback = null;
      }
      if (lenis) {
        lenis.off('scroll', onLenisScroll);
        lenis.destroy();
        lenis = null;
      }
    };
  });

  mm.add('(prefers-reduced-motion: reduce)', () => {
    for (const el of chapterEls) {
      el.style.setProperty('--chapter-progress', '1');
      const card = el.querySelector('[data-tactile-card]');
      if (card) {
        card.style.opacity = '1';
        card.style.transform = 'none';
      }
    }

    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setChapterState(entry.target, 1, true);
            }
          }
        },
        { rootMargin: '-35% 0px -35% 0px', threshold: 0.01 }
      );

      for (const el of chapterEls) {
        intersectionObserver.observe(el);
      }
    }

    return () => {
      if (intersectionObserver) {
        intersectionObserver.disconnect();
        intersectionObserver = null;
      }
    };
  });

  function goToChapter(chapterId) {
    const target = chapterEls.find((el) => el.dataset.chapter === String(chapterId));
    if (!target) return;

    if (lenis) {
      lenis.scrollTo(target, { offset: -24 });
    } else {
      target.scrollIntoView({ behavior: 'auto', block: 'start' });
      setChapterState(target, 1, true);
    }
  }

  if (progressRailEl) {
    progressRailEl.addEventListener(
      'click',
      (event) => {
        const trigger = event.target.closest?.('[data-chapter-jump]');
        if (!trigger) return;
        goToChapter(trigger.dataset.chapterJump);
      },
      { signal: abortController.signal }
    );
  }

  return {
    goToChapter,
    refresh() {
      ScrollTrigger.refresh();
    },
    destroy() {
      abortController.abort();
      mm.revert();
      delete rootEl.dataset.activeChapter;
    },
  };
}
