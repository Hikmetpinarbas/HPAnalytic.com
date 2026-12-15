let activeMatrixHero = null;

export function initMatrixHero() {
  if (activeMatrixHero) return activeMatrixHero.destroy;

  const hero = document.querySelector('.hero-diary') || document.querySelector('.hero');
  const heroCenter = document.querySelector('.hero-center');
  if (!hero || !heroCenter || document.getElementById('matrix-canvas')) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'matrix-canvas';
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
  const fontSize = 14;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let drops = [];
  let frameId = null;
  let lastFrame = 0;
  let destroyed = false;

  function resize() {
    canvas.width = hero.offsetWidth;
    canvas.height = hero.offsetHeight;
    const nextDrops = Math.ceil(canvas.width / fontSize);
    drops = Array.from({ length: nextDrops }, (_, i) => drops[i] ?? 1);
  }

  function draw() {
    ctx.fillStyle = 'rgba(10, 10, 12, 0.08)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#B4FF39';
    ctx.font = fontSize + 'px monospace';
    for (let i = 0; i < drops.length; i++) {
      const text = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(text, i * fontSize, drops[i] * fontSize);
      if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0;
      drops[i]++;
    }
  }

  function pause() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
  }

  function animate(timestamp) {
    frameId = null;
    if (destroyed || document.hidden || reducedMotion.matches) return;
    if (timestamp - lastFrame >= 40) {
      draw();
      lastFrame = timestamp;
    }
    frameId = requestAnimationFrame(animate);
  }

  function resume() {
    if (!destroyed && !document.hidden && !reducedMotion.matches && frameId === null) {
      frameId = requestAnimationFrame(animate);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) pause();
    else resume();
  }

  function onMotionChange() {
    if (reducedMotion.matches) pause();
    else resume();
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  reducedMotion.addEventListener?.('change', onMotionChange);

  const manifesto = document.createElement('div');
  manifesto.className = 'matrix-manifesto';
  manifesto.innerHTML = `
    <h1 class="matrix-hero-title">
      Gerçeğin <em>çölüne</em><br>hoş geldiniz.
    </h1>
  `;

  const addedManifesto = !heroCenter.querySelector('.matrix-hero-title');
  if (addedManifesto) heroCenter.appendChild(manifesto);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    pause();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reducedMotion.removeEventListener?.('change', onMotionChange);
    canvas.remove();
    if (addedManifesto) manifesto.remove();
    if (activeMatrixHero?.destroy === destroy) activeMatrixHero = null;
  }

  activeMatrixHero = { destroy };
  resume();
  return destroy;
}

export function destroyMatrixHero() {
  activeMatrixHero?.destroy();
}
