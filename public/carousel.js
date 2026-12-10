(async function () {
  if (window.__carouselLoaded) return;
  window.__carouselLoaded = true;

  const journal = document.getElementById('journal-carousel');
  const track = journal || document.getElementById('explore-latest');
  if (!track) return;

  if (journal) await loadJournal(journal);

  const controls = [...document.querySelectorAll('button.jnav')].filter(button =>
    !button.hasAttribute('aria-controls') || button.getAttribute('aria-controls') === track.id);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cardSelector = journal ? '.c-card' : '.explore-card';
  const update = () => {
    const limit = Math.max(0, track.scrollWidth - track.clientWidth);
    for (const button of controls) {
      const group = button.closest('.journal-controls');
      if (group) group.hidden = limit <= 1;
      button.disabled = Number(button.dataset.dir) < 0 ? track.scrollLeft <= 1 : track.scrollLeft >= limit - 1;
    }
  };
  for (const button of controls) {
    button.addEventListener('click', () => {
      const cards = track.querySelectorAll(cardSelector);
      const distance = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
      track.scrollBy({ left: Math.abs(distance) * Number(button.dataset.dir),
        behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  }
  track.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(track);
  update();

  let drag;
  let dragged = false;
  track.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || track.scrollWidth <= track.clientWidth) return;
    drag = { id: event.pointerId, x: event.clientX, scroll: track.scrollLeft };
  });
  track.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (!dragged && Math.abs(distance) <= 8) return;
    if (!dragged) {
      dragged = true;
      track.setPointerCapture(event.pointerId);
      track.classList.add('is-grabbing');
    }
    track.scrollLeft = drag.scroll - distance;
  });
  function finishDrag() {
    drag = undefined;
    track.classList.remove('is-grabbing');
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    track.addEventListener(event, finishDrag);
  }
  track.addEventListener('pointerleave', () => { if (!dragged) finishDrag(); });
  track.addEventListener('dragstart', event => {
    if (drag || dragged) event.preventDefault();
  });
  track.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
    dragged = false;
  }, true);

  async function loadJournal(track) {
    let articles;
    try {
      const response = await fetch('/assets/data/articles.json');
      if (!response.ok) return;
      articles = await response.json();
      if (!Array.isArray(articles)) return;
    } catch {
      return;
    }
    const escape = value => String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character]));
    const LABEL = { mac: 'MAÇ DOSYASI', metrik: 'METRİK', portre: 'PORTRE', scouting: 'SCOUTING', kultur: 'KÜLTÜR', articles: 'ANALİZ', portraits: 'PORTRE' };
    const items = articles.filter(article => /^[a-z0-9-]+$/.test(article.slug)).slice(0, 12);

    track.innerHTML = items.map(a => `
      <a href="/yazi/${a.slug}.html" class="c-card">
        <div class="c-card-meta">
          <span class="c-card-type">${LABEL[a.type] || 'YAZI'}</span>
          <span class="c-card-date">${escape(a.date || '')}</span>
        </div>
        <h3 class="c-card-title">${escape(a.title)}</h3>
        <p class="c-card-excerpt">${escape(a.excerpt || '')}</p>
        <div class="c-card-foot">
          <span>${escape(a.read || 5)} dk</span>
          <span class="c-card-cta">Oku →</span>
        </div>
      </a>
    `).join('');

  }
})();
