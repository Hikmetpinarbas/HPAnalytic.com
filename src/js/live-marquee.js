const TOPICS = ['Pas ağları', 'xG haritaları', 'Mekanizma raporları', 'On-ball veri', 'SportsBase'];

export function initLiveMarquee() {
  const anchor = document.querySelector('.jersey-section');
  if (!anchor || document.querySelector('.hpa-news, .marquee-section')) return;

  const section = document.createElement('section');
  section.className = 'marquee-section editorial-marquee';
  section.setAttribute('aria-label', 'Analiz konuları');
  const viewport = document.createElement('div');
  viewport.className = 'editorial-marquee-window';
  const track = document.createElement('div');
  track.className = 'marquee-track';
  track.id = 'editorial-marquee-track';
  const topics = document.createElement('div');
  topics.className = 'editorial-marquee-group';
  TOPICS.forEach(topic => {
    const item = document.createElement('span');
    item.textContent = topic;
    topics.append(item);
  });

  const clone = topics.cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  track.append(topics, clone);
  viewport.append(track);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'hpa-ticker-toggle';
  toggle.setAttribute('aria-controls', track.id);
  toggle.setAttribute('aria-pressed', 'false');
  toggle.textContent = 'Akışı duraklat';
  toggle.addEventListener('click', () => {
    const paused = section.classList.toggle('is-paused');
    toggle.setAttribute('aria-pressed', String(paused));
  });

  section.append(viewport, toggle);
  anchor.after(section);
}
