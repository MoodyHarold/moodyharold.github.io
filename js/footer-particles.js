/* ============================================================
   Footer signature — full-width name, brushed into particles
   where the cursor passes, then healed back.
   ============================================================ */

(() => {
  'use strict';

  const wrap = document.getElementById('footerSignature');
  const name = document.getElementById('footerMark');
  const canvas = document.getElementById('footerParticles');
  if (!wrap || !name || !canvas) return;

  const ctx = canvas.getContext('2d');
  const isCoarse = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const textLayer = document.createElement('canvas');
  const textCtx = textLayer.getContext('2d', { willReadFrequently: true });

  let particles = [];
  let box = { width: 0, height: 0 };
  let dpr = 1;
  let frame = 0;
  let lastTime = 0;
  let pointer = null;
  let built = false;
  let armed = false;

  // Phones get a lighter grain field so the turret stays smooth.
  const MAX_PARTICLES = isCoarse ? 1400 : 3200;

  function brushRadius() {
    return Math.max(64, Math.min(170, box.height * 0.78));
  }

  /* ---------- Fit the name to the footer width ---------- */
  function fitName() {
    const available = wrap.clientWidth;
    if (!available) return;

    name.style.fontSize = '100px';
    const range = document.createRange();
    range.selectNodeContents(name);
    const textWidth = range.getBoundingClientRect().width || 1;
    const size = Math.max(36, Math.min(320, (available / textWidth) * 100 * 0.98));
    name.style.fontSize = size + 'px';

    measure();
    build();
  }

  function measure() {
    const rect = name.getBoundingClientRect();
    box = { width: Math.max(1, rect.width), height: Math.max(1, rect.height) };
    dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2);

    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    canvas.style.width = box.width + 'px';
    canvas.style.height = box.height + 'px';

    textLayer.width = canvas.width;
    textLayer.height = canvas.height;
  }

  /* ---------- Render the name once into a bitmap ---------- */
  function paintTextLayer() {
    const cs = getComputedStyle(name);
    const w = box.width;
    const h = box.height;

    textCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    textCtx.clearRect(0, 0, w, h);

    const fill = textCtx.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.42, '#f6dbe6');
    fill.addColorStop(0.8, '#c7b5ff');
    fill.addColorStop(1, '#9a8aff');

    textCtx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`;
    if ('letterSpacing' in textCtx) textCtx.letterSpacing = cs.letterSpacing;
    textCtx.textAlign = 'center';
    textCtx.textBaseline = 'alphabetic';

    const label = name.textContent.trim();
    const metrics = textCtx.measureText(label);
    const ascent = metrics.actualBoundingBoxAscent || parseFloat(cs.fontSize) * 0.72;
    const descent = metrics.actualBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2;
    const baseline = (h + ascent - descent) / 2;

    textCtx.fillStyle = fill;
    textCtx.fillText(label, w / 2, baseline);
  }

  /* ---------- Turn the bitmap into grains ---------- */
  function build() {
    paintTextLayer();

    const w = textLayer.width;
    const h = textLayer.height;
    const data = textCtx.getImageData(0, 0, w, h).data;
    const step = isCoarse ? 4 : (box.width > 900 ? 4 : box.width > 600 ? 3 : 2);
    const list = [];

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 150) continue;
        list.push({
          hx: x / dpr,
          hy: y / dpr,
          x: x / dpr,
          y: y / dpr,
          vx: 0,
          vy: 0,
          size: step * 0.92,
          color: `rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})`,
          state: 'home',
          alpha: 1,
          life: 0,
          t: 0,
          cx: 0,
          cy: 0,
        });
        if (list.length >= MAX_PARTICLES) break;
      }
      if (list.length >= MAX_PARTICLES) break;
    }

    particles = list;
    built = true;
    wrap.classList.add('canvas-ready');
    draw();
  }

  /* ---------- Static frame (crisp name, no grains away) ---------- */
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(textLayer, 0, 0);
  }

  /* ---------- Brush: push the grains under the cursor ---------- */
  function brush(clientX, clientY) {
    if (!built) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const radius = brushRadius();
    let touched = false;

    for (const p of particles) {
      if (p.state !== 'home') continue;
      const dx = p.hx - px;
      const dy = p.hy - py;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;

      const falloff = 1 - dist / radius;
      if (Math.random() > 0.35 + falloff * 0.65) continue;

      const len = dist || 1;
      const speed = 120 + falloff * 320 + Math.random() * 90;
      p.state = 'flying';
      p.vx = (dx / len) * speed + (Math.random() - 0.5) * 70;
      p.vy = (dy / len) * speed - 40 - Math.random() * 90;
      p.life = 0.65 + Math.random() * 0.6;
      p.alpha = 1;
      touched = true;
    }

    if (touched) start();
  }

  function start() {
    if (frame) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    draw();
  }

  /* ---------- Animation ---------- */
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(textLayer, 0, 0);

    let active = 0;

    // Erase the grains that have left their home position.
    ctx.globalCompositeOperation = 'destination-out';
    for (const p of particles) {
      if (p.state === 'home') continue;
      ctx.fillRect(p.hx * dpr, p.hy * dpr, (p.size + 0.6) * dpr, (p.size + 0.6) * dpr);
      active++;
    }
    ctx.globalCompositeOperation = 'source-over';

    // Draw the loose grains.
    for (const p of particles) {
      if (p.state === 'home') continue;
      if (p.state === 'flying') {
        p.vy += 900 * dt;
        p.vx *= 1 - 1.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, Math.min(1, p.life / 0.35));
        if (p.life <= 0) {
          p.state = 'returning';
          p.cx = p.x;
          p.cy = p.y;
          p.t = 0;
        }
      } else {
        p.t = Math.min(1, p.t + dt / 0.5);
        const ease = 1 - Math.pow(1 - p.t, 3);
        p.x = p.cx + (p.hx - p.cx) * ease;
        p.y = p.cy + (p.hy - p.cy) * ease;
        p.alpha = ease;
        if (p.t >= 1) {
          p.state = 'home';
          p.x = p.hx;
          p.y = p.hy;
          p.alpha = 1;
          p.vx = 0;
          p.vy = 0;
        }
      }

      if (p.alpha > 0.01) {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x * dpr, p.y * dpr, p.size * dpr, p.size * dpr);
      }
    }

    ctx.globalAlpha = 1;

    if (active) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      draw();
    }
  }

  /* ---------- Input ---------- */
  // The hover brush is cursor-driven; keep it off touch screens.
  // While the turret is armed, hover must not shatter the name — only shots do.
  if (!reducedMotion && !isCoarse) {
    wrap.addEventListener('pointermove', e => {
      if (armed) return;
      pointer = { x: e.clientX, y: e.clientY };
      brush(e.clientX, e.clientY);
    });

    wrap.addEventListener('pointerdown', e => {
      if (armed) return;
      brush(e.clientX, e.clientY);
    });
    wrap.addEventListener('pointerenter', e => {
      if (armed) return;
      brush(e.clientX, e.clientY);
    });

    wrap.addEventListener('pointerleave', () => {
      pointer = null;
      // Let everything heal
      let any = false;
      for (const p of particles) {
        if (p.state === 'flying') {
          p.state = 'returning';
          p.cx = p.x;
          p.cy = p.y;
          p.t = 0;
          any = true;
        } else if (p.state === 'returning') {
          any = true;
        }
      }
      if (any) start();
    });
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitName, 160);
  }, { passive: true });

  /* ---------- Turret fire: blast a hole in the name ---------- */
  function fireAt(clientX, clientY, power) {
    if (!built || reducedMotion) return false;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const baseRadius = Math.max(48, Math.min(120, box.height * 0.62));
    const radius = power ? baseRadius * 2.2 : baseRadius;
    const powerScale = power ? 1.9 : 1;
    const particlesList = particles;
    let hit = 0;

    for (const p of particlesList) {
      if (p.state !== 'home') continue;
      const dx = p.hx - px;
      const dy = p.hy - py;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;

      const falloff = 1 - dist / radius;
      const len = dist || 1;
      const speed = (240 + falloff * 480 + Math.random() * 220) * powerScale;
      p.state = 'flying';
      p.vx = (dx / len) * speed + (Math.random() - 0.5) * 150 * powerScale;
      p.vy = (dy / len) * speed - 100 - Math.random() * 240 * powerScale;
      p.life = (1.0 + Math.random() * 1.1) * (power ? 1.7 : 1);
      p.alpha = 1;
      hit++;
    }

    if (hit) start();
    return hit > 0;
  }

  /*
   * While armed (turret aiming), the cursor-driven brush is disabled so the
   * only thing that can damage the name is an actual shot.
   */
  function setArmed(value) {
    armed = !!value;
  }

  window.FooterSignature = { fireAt, setArmed };

  /* ---------- Boot ---------- */
  fitName();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitName);
  }
  window.addEventListener('load', fitName);
})();
