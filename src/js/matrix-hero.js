import { fitCanvas } from './lib/dpr.js';
import { createMotionPreference } from './lib/motion-preference.js';
import { createRafLoop } from './lib/raf-loop.js';

export function initMatrixHero() {
  const hero = document.querySelector('.hero-diary') || document.querySelector('.hero');
  const heroCenter = document.querySelector('.hero-center');
  if (!hero || !heroCenter) return;

  if (document.getElementById('matrix-canvas')) return;

  // Canvas Ekle (Arka plan Matrix)
  const canvas = document.createElement('canvas');
  canvas.id = 'matrix-canvas';
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');

  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const fontSize = 14;
  let width = 0;
  let height = 0;
  let drops = [];
  let lastFrame = -Infinity;

  function resize() {
    const dimensions = fitCanvas(canvas, hero.offsetWidth, hero.offsetHeight, {
      context: ctx,
      maxDpr: 2,
      setStyle: false,
    });
    ({ width, height } = dimensions);
    drops = Array(Math.ceil(width / fontSize)).fill(1);
  }

  function draw(time) {
    if (time - lastFrame < 40) return;
    lastFrame = time;
    ctx.fillStyle = 'rgba(10, 10, 12, 0.08)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#B4FF39';
    ctx.font = fontSize + 'px monospace';
    for (let i = 0; i < drops.length; i++) {
      const text = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(text, i * fontSize, drops[i] * fontSize);
      if (drops[i] * fontSize > height && Math.random() > 0.975) drops[i] = 0;
      drops[i]++;
    }
  }

  if (ctx) {
    resize();
    window.addEventListener('resize', resize);
    const motion = createMotionPreference();
    const loop = createRafLoop(draw, { target: canvas, autoStart: false });
    const syncMotion = (reduced) => {
      if (reduced) {
        loop.stop();
        ctx.clearRect(0, 0, width, height);
      } else {
        loop.start();
      }
    };
    syncMotion(motion.reduced);
    motion.onChange(syncMotion);
  }

  // Sadece o efsane cümle
  const manifesto = document.createElement('div');
  manifesto.className = 'matrix-manifesto';
  manifesto.innerHTML = `
    <h1 class="matrix-hero-title">
      Gerçeğin <em>çölüne</em><br>hoş geldiniz.
    </h1>
  `;
  
  heroCenter.appendChild(manifesto);
}
