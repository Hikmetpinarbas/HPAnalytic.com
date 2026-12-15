/**
 * HPAnalytic Match Storytelling Engine — publication_authorized=false; review_required=true
 * Combines editorial match chapters, shot counts, and temporal candidate boundaries without fabricating xG.
 */
export function initStorytellingEngine(container, payload = {}) {
  if (!container) {
    return { destroy() {}, setChapter() {} };
  }

  const chapters = Array.isArray(payload.chapters) && payload.chapters.length
    ? payload.chapters
    : [
        {
          id: 'ch-01',
          kicker: 'THE GUARDIAN INTERACTIVE + FT STYLE',
          title: 'Şut Üretimi ve Zaman Penceresi Sınırı',
          summary: 'Doğrulanmış olay sayımları ve 5s/10s/15s zamansal aday pencereleri; uydurma xG veya kesin pas hedefi içermez.',
          metrics: [
            { label: '15s Aday Eşleşme', value: '49 / 62' },
            { label: 'Doğrulanmamış xG', value: 'EXCLUDED' },
          ],
        },
        {
          id: 'ch-02',
          kicker: 'TACTICAL BOARD + EVIDENCE LOCK',
          title: 'Yayın ve İnceleme Kilitleri',
          summary: 'Tüm çıktı ve bulgular publication_authorized=false ve review_required=true kontrolü altında tutulur.',
          metrics: [
            { label: 'Yayın Yetkisi', value: 'FALSE' },
            { label: 'İnceleme', value: 'REQUIRED' },
          ],
        },
      ];

  let activeIndex = 0;
  const listeners = [];

  const render = () => {
    const ch = chapters[activeIndex] || chapters[0];
    container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'hpa-story-board';
    wrapper.setAttribute('data-publication-authorized', 'false');
    wrapper.setAttribute('data-review-required', 'true');

    const nav = document.createElement('div');
    nav.className = 'hpa-story-nav';
    nav.setAttribute('role', 'tablist');

    chapters.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = `hpa-story-tab${idx === activeIndex ? ' is-active' : ''}`;
      btn.setAttribute('aria-selected', String(idx === activeIndex));
      btn.textContent = item.title;
      const onClick = () => {
        activeIndex = idx;
        render();
      };
      btn.addEventListener('click', onClick);
      listeners.push({ el: btn, type: 'click', fn: onClick });
      nav.appendChild(btn);
    });

    const card = document.createElement('article');
    card.className = 'hpa-story-card';

    const kicker = document.createElement('span');
    kicker.className = 'hpa-ed-meta';
    kicker.textContent = ch.kicker;

    const heading = document.createElement('h3');
    heading.className = 'hpa-ed-h2';
    heading.textContent = ch.title;

    const body = document.createElement('p');
    body.className = 'hpa-ed-prose';
    body.textContent = ch.summary;

    const statsRow = document.createElement('div');
    statsRow.className = 'hpa-story-metrics';
    (ch.metrics || []).forEach((m) => {
      const box = document.createElement('div');
      box.className = 'hpa-story-metric';
      box.innerHTML = `<span class="hpa-ed-meta">${m.label}</span><strong>${m.value}</strong>`;
      statsRow.appendChild(box);
    });

    card.appendChild(kicker);
    card.appendChild(heading);
    card.appendChild(body);
    card.appendChild(statsRow);

    wrapper.appendChild(nav);
    wrapper.appendChild(card);
    container.appendChild(wrapper);
  };

  render();

  return {
    setChapter(index) {
      if (typeof index === 'number' && index >= 0 && index < chapters.length) {
        activeIndex = index;
        render();
      }
    },
    destroy() {
      listeners.forEach(({ el, type, fn }) => {
        try { el.removeEventListener(type, fn); } catch (_) {}
      });
      listeners.length = 0;
      container.innerHTML = '';
    },
  };
}
