/* ============================================================
   Space Run — a footer-launched space shooter.
   Plain canvas 2D, no dependencies, no build step.
   The footer's WebGL nebula is moved into the overlay so the
   game plays over the exact same sky.
   ============================================================ */
(() => {
  'use strict';

  const overlay = document.getElementById('spaceGame');
  if (!overlay) return;

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const canvas = $('#gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const nebula = document.getElementById('nebulaCanvas');
  const launchBtn = document.getElementById('launchGame');
  const gameFab = document.getElementById('gameFab');
  const heroPlayBtn = document.getElementById('heroPlayGame');

  const el = {
    start: $('#gameStart'),
    pause: $('#gamePauseScreen'),
    over: $('#gameOver'),
    startBtn: $('#gameStartBtn'),
    closeBtn: $('#gameCloseBtn'),
    resumeBtn: $('#gameResumeBtn'),
    pauseExit: $('#gamePauseExit'),
    againBtn: $('#gameAgainBtn'),
    overExit: $('#gameOverExit'),
    score: $('#gameScore'),
    best: $('#gameBest'),
    wave: $('#gameWave'),
    combo: $('#gameCombo'),
    mute: $('#gameMute'),
    pauseBtn: $('#gamePause'),
    exit: $('#gameExit'),
    final: $('#gameFinal'),
    finalBest: $('#gameFinalBest'),
    overNote: $('#gameOverNote'),
    banner: $('#gameBanner'),
    toast: $('#gameToast'),
    flash: $('#gameFlash'),
    touch: $('#gameTouch'),
    touchBtns: [...document.querySelectorAll('#gameTouch button')],
    slots: {
      z: $('#slotZ'),
      x: $('#slotX'),
      c: $('#slotC'),
    },
    hullBar: $('#hullBar'),
    hullFill: $('#gameHullFill'),
    hullVal: $('#gameHullVal'),
    padNote: $('#gamePadNote'),
    shields: $('#gameShields'),
    speedGauge: $('#speedGauge'),
    speedArc: $('#speedArc'),
    speedEnergy: $('#speedEnergy'),
    speedNeedle: $('#speedNeedle'),
    speedValue: $('#speedValue'),
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)');
  const FONT = 'Sora, system-ui, sans-serif';

  const COOLDOWNS = { z: 6, x: 7, c: 13 };
  const POWERUP = {
    rapid: { letter: 'R', color: '#ffd479', label: 'Rapid fire' },
    spread: { letter: 'S', color: '#7ef0ff', label: 'Spread shot' },
    shield: { letter: 'O', color: '#9a8aff', label: 'Shield +1' },
    life: { letter: '+', color: '#3ff2a0', label: 'Hull repaired +35' },
    energy: { letter: 'E', color: '#6dff7a', label: 'Boost refilled' },
    laser: { letter: 'L', color: '#c77dff', label: 'Laser charged' },
  };

  let W = 1;
  let H = 1;
  let DPR = 1;
  let mode = 'closed'; // closed | menu | playing | paused | over
  let G = null;
  let raf = 0;
  let last = 0;
  let homeParent = null;
  let homeNext = null;
  let bannerTimer = 0;
  let toastTimer = 0;
  let flashTimer = 0;

  const keys = Object.create(null);
  let touchTarget = null;
  let touchBoost = false;

  // Gamepad state, polled while the overlay is open.
  const PAD_DEADZONE = 0.24;
  const pad = { active: false, x: 0, y: 0, boost: false, buttons: [], raf: 0 };
  let padConnected = false;

  let best = 0;
  let muted = false;
  try {
    best = parseInt(localStorage.getItem('mh-space-best') || '0', 10) || 0;
    muted = localStorage.getItem('mh-space-muted') === '1';
  } catch (e) { /* storage is optional */ }

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const dist2 = (a, b) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };

  function hexA(hex, a) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }

  /* ---------- glow sprites (cached, so the loop never builds gradients) ---------- */
  const sprites = new Map();
  function glow(color) {
    if (color.charAt(0) === '#') color = hexA(color, 0.85);
    let c = sprites.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, color);
    rg.addColorStop(0.35, color.replace(/,\s*[\d.]+\)$/, ', 0.45)'));
    rg.addColorStop(1, color.replace(/,\s*[\d.]+\)$/, ', 0)'));
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    sprites.set(color, c);
    return c;
  }

  /* ---------- audio ---------- */
  // Each weapon is layered from three parts: a filtered noise transient,
  // a saturated low thump, and a short mechanical tail. That is what makes
  // a shot read as a gun or a blast instead of a beep.
  let ac = null;
  let master = null;
  let comp = null;
  let space = null;
  let noiseBuf = null;
  let driveCurve = null;
  let lastShotSfx = 0;
  let lastHitSfx = 0;
  let lastSparkAt = 0;

  function ensureAudio() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();

    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.62;

    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 16;
    comp.ratio.value = 7;
    comp.attack.value = 0.002;
    comp.release.value = 0.18;

    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 26;
    master.connect(hp);
    hp.connect(comp);
    comp.connect(ac.destination);

    // A short feedback delay acts as the room for blasts and lasers.
    space = ac.createGain();
    const delay = ac.createDelay(0.3);
    delay.delayTime.value = 0.085;
    const fb = ac.createGain();
    fb.gain.value = 0.18;
    const wet = ac.createGain();
    wet.gain.value = 0.7;
    space.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    // Soft saturation, used on the sub-bass layers.
    const n = 1024;
    driveCurve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      driveCurve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6);
    }

    noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate), ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function route(node, wet, pan) {
    let out = node;
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      node.connect(p);
      out = p;
    }
    out.connect(master);
    if (wet) {
      const send = ac.createGain();
      send.gain.value = wet;
      out.connect(send);
      send.connect(space);
    }
  }

  function noiseBurst(t0, dur, vol, type, freq, endFreq, q, wet, pan) {
    if (!ac || muted) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q || 0.7;
    f.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    route(g, wet, pan);
    src.start(t0, Math.random() * 0.8);
    src.stop(t0 + dur + 0.04);
  }

  function osc(t0, type, f0, f1, dur, vol, wet, pan, attack) {
    if (!ac || muted) return;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + (attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    route(g, wet, pan);
    o.start(t0);
    o.stop(t0 + dur + 0.04);
  }

  function sub(t0, f0, f1, dur, vol, wet) {
    if (!ac || muted) return;
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t0 + dur);
    const sh = ac.createWaveShaper();
    sh.curve = driveCurve;
    sh.oversample = '2x';
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(sh);
    sh.connect(g);
    route(g, wet, 0);
    o.start(t0);
    o.stop(t0 + dur + 0.04);
  }

  const sfx = {
    shoot() {
      const now = performance.now();
      if (now - lastShotSfx < 90) return;
      lastShotSfx = now;
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      const pitch = rand(0.94, 1.07);
      const pan = rand(-0.22, 0.22);
      // crack, body, thump, mechanical click
      noiseBurst(t0, 0.05, 0.3, 'bandpass', 2400 * pitch, 1500, 1.2, 0.04, pan);
      noiseBurst(t0, 0.13, 0.16, 'lowpass', 1500, 320, 0.8, 0.1, pan);
      sub(t0, 165 * pitch, 52, 0.12, 0.34, 0.04);
      osc(t0, 'square', 3400 * pitch, 1200, 0.018, 0.04, 0, pan, 0.001);
    },
    hit() {
      const now = performance.now();
      if (now - lastHitSfx < 55) return;
      lastHitSfx = now;
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      noiseBurst(t0, 0.035, 0.16, 'bandpass', 3200, 2000, 2.4, 0, 0);
      osc(t0, 'triangle', 900, 600, 0.04, 0.055, 0, 0, 0.001);
    },
    spark() {
      const now = performance.now();
      if (now - lastSparkAt < 70) return;
      lastSparkAt = now;
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      const pitch = rand(0.9, 1.15);
      noiseBurst(t0, 0.03, 0.085, 'bandpass', 5200 * pitch, 3200, 3.4, 0, rand(-0.3, 0.3));
      osc(t0, 'triangle', 2100 * pitch, 1400, 0.05, 0.028, 0.12, 0, 0.001);
    },
    enemy() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      const pitch = rand(0.94, 1.08);
      osc(t0, 'square', 660 * pitch, 200, 0.12, 0.06, 0.08, rand(-0.25, 0.25), 0.002);
      noiseBurst(t0, 0.06, 0.045, 'bandpass', 1500, 800, 2, 0, 0);
    },
    explode(big) {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      const dur = big ? 0.95 : 0.34;
      noiseBurst(t0, dur, big ? 0.58 : 0.26, 'lowpass', big ? 3400 : 2400, big ? 110 : 320, 0.8, big ? 0.55 : 0.2, rand(-0.2, 0.2));
      sub(t0, big ? 120 : 160, big ? 22 : 46, dur, big ? 0.55 : 0.28, big ? 0.25 : 0.06);
      noiseBurst(t0 + 0.008, 0.07, big ? 0.34 : 0.16, 'bandpass', big ? 2200 : 1800, 800, 1.1, 0.15, 0);
      if (big) noiseBurst(t0 + 0.18, 0.6, 0.2, 'lowpass', 1200, 70, 0.9, 0.5, 0);
    },
    hurt() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      sub(t0, 230, 40, 0.45, 0.35, 0.12);
      noiseBurst(t0, 0.36, 0.28, 'lowpass', 1600, 180, 0.8, 0.2, 0);
      osc(t0, 'sawtooth', 300, 70, 0.32, 0.1, 0.15, 0, 0.002);
    },
    shieldHit() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      osc(t0, 'triangle', 1500, 820, 0.22, 0.11, 0.3, 0, 0.002);
      noiseBurst(t0, 0.14, 0.07, 'highpass', 3800, 2600, 0.8, 0.25, 0);
      sub(t0, 240, 120, 0.16, 0.12, 0.05);
    },
    laser() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      osc(t0, 'sawtooth', 2400, 220, 0.24, 0.2, 0.35, 0);
      osc(t0 + 0.005, 'square', 1200, 130, 0.3, 0.12, 0.3, 0);
      noiseBurst(t0, 0.32, 0.16, 'bandpass', 3600, 900, 3, 0.3, 0);
      osc(t0 + 0.04, 'sawtooth', 92, 70, 0.65, 0.06, 0.12, 0, 0.06);
      osc(t0 + 0.05, 'sine', 184, 150, 0.6, 0.05, 0.1, 0, 0.06);
    },
    blast() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      noiseBurst(t0, 0.22, 0.35, 'bandpass', 900, 220, 0.9, 0.25, 0);
      sub(t0, 190, 34, 0.55, 0.42, 0.18);
      osc(t0, 'sawtooth', 420, 70, 0.4, 0.1, 0.3, 0, 0.01);
      noiseBurst(t0 + 0.02, 0.5, 0.2, 'lowpass', 700, 90, 0.9, 0.25, 0);
    },
    nova() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      noiseBurst(t0, 0.9, 0.5, 'lowpass', 5200, 110, 0.7, 0.55, 0);
      sub(t0, 95, 22, 0.95, 0.55, 0.3);
      osc(t0, 'sawtooth', 1600, 70, 0.7, 0.16, 0.4, 0, 0.004);
      noiseBurst(t0, 0.1, 0.28, 'highpass', 5200, 2400, 0.7, 0.55, 0);
      noiseBurst(t0 + 0.12, 0.7, 0.22, 'lowpass', 1600, 80, 0.8, 0.5, 0);
    },
    pickup() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      osc(t0, 'sine', 880, 880, 0.1, 0.09, 0.15, 0, 0.004);
      osc(t0 + 0.075, 'sine', 1320, 1320, 0.18, 0.08, 0.2, 0, 0.004);
      osc(t0 + 0.075, 'triangle', 660, 660, 0.2, 0.03, 0.2, 0, 0.004);
      noiseBurst(t0, 0.2, 0.025, 'highpass', 5200, 3200, 0.7, 0.25, 0);
    },
    wave() {
      if (!ac || muted) return;
      const t0 = ac.currentTime;
      const notes = [196, 294, 392];
      notes.forEach((f, i) => {
        const d = 0.22 + i * 0.06;
        osc(t0 + i * 0.14, 'sawtooth', f, f, d, 0.06, 0.18, 0, 0.02);
        osc(t0 + i * 0.14, 'triangle', f * 2, f * 2, d, 0.02, 0.12, 0, 0.02);
      });
    },
  };

  /* ---------- sizing ---------- */
  function sizeCanvas() {
    W = overlay.clientWidth || window.innerWidth;
    H = overlay.clientHeight || window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    if (G) {
      const p = G.player;
      p.x = clamp(p.x, 34, W - 34);
      p.y = clamp(p.y, H * 0.32, H - 52);
    }
  }

  /* ---------- game state ---------- */
  function resetGame() {
    const py = H - Math.max(92, H * 0.15);
    G = {
      t: 0,
      elapsed: 0,
      wave: 1,
      score: 0,
      combo: 0,
      comboMul: 1,
      shake: 0,
      cd: { z: 0, x: 0, c: 0 },
      laser: 0,
      laserMax: 0.85,
      spawnCd: 1.1,
      waveT: 0,
      repairT: 0,
      player: {
        x: W / 2,
        y: py,
        vx: 0,
        vy: 0,
        tilt: 0,
        hp: 100,
        maxHp: 100,
        shield: 0,
        invuln: 1.2,
        fireCd: 0,
        energy: 100,
        rapid: 0,
        spread: 0,
      },
      bullets: [],
      ebullets: [],
      blasts: [],
      enemies: [],
      powerups: [],
      particles: [],
      rings: [],
      texts: [],
      dust: [],
      rocks: [],
      holes: [],
      rockCd: 2.4,
      holeCd: 19,
    };
    for (let i = 0; i < 54; i++) {
      G.dust.push({
        x: rand(0, W),
        y: rand(0, H),
        d: rand(0.2, 1),
        s: rand(0.6, 1.6),
      });
    }
    updateBest();
  }

  /* ---------- effects ---------- */
  function burst(x, y, color, count, speed) {
    const n = reduceMotion ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(speed * 0.25, speed);
      G.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: rand(2.5, 7),
        life: rand(0.3, 0.9),
        max: 0.9,
        color: color,
        g: rand(-30, 60),
      });
    }
  }

  function intercept(x, y, color) {
    burst(x, y, color || 'rgba(255,240,190,0.95)', 5, 170);
    G.rings.push({ x, y, r: 2, max: 16, life: 0, dur: 0.18, color: '#ffe6a8' });
    sfx.spark();
  }

  function showBanner(text) {
    el.banner.textContent = text;
    el.banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.banner.classList.remove('show'), 1700);
  }

  function showToast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 1400);
  }

  function flashScreen(color) {
    el.flash.style.background = `radial-gradient(circle at 50% 62%, ${color || 'rgba(255,60,120,0.5)'}, transparent 68%)`;
    el.flash.style.opacity = '1';
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { el.flash.style.opacity = '0'; }, 90);
  }

  /* ---------- combat ---------- */
  function firePrimary() {
    const p = G.player;
    const bullets = p.spread > 0 ? 3 : 2;
    const spread = p.spread > 0 ? 0.17 : 0.035;
    for (let i = 0; i < bullets; i++) {
      const t = bullets === 1 ? 0 : i / (bullets - 1) - 0.5;
      const angle = -Math.PI / 2 + t * spread;
      const speed = 880;
      G.bullets.push({
        x: p.x + t * 26,
        y: p.y - 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 3.5,
        dmg: 1,
        pierce: false,
      });
    }
    sfx.shoot();
  }

  function castLaser() {
    if (!G || mode !== 'playing' || G.cd.z > 0) return;
    G.cd.z = COOLDOWNS.z;
    G.laser = G.laserMax;
    G.shake = Math.max(G.shake, 6);
    sfx.laser();
  }

  function castBlast() {
    if (!G || mode !== 'playing' || G.cd.x > 0) return;
    G.cd.x = COOLDOWNS.x;
    const p = G.player;
    G.blasts.push({
      x: p.x,
      y: p.y - 26,
      vy: -540,
      r: 19,
      dmg: 13,
      life: 2.6,
      hits: new Set(),
    });
    G.shake = Math.max(G.shake, 8);
    sfx.blast();
  }

  function castNova() {
    if (!G || mode !== 'playing' || G.cd.c > 0) return;
    G.cd.c = COOLDOWNS.c;
    const p = G.player;
    G.shake = 22;
    flashScreen('rgba(126,240,255,0.4)');
    for (const b of G.ebullets) {
      b.dead = true;
      burst(b.x, b.y, 'rgba(190,240,255,0.9)', 2, 90);
    }
    for (const e of G.enemies) damageEnemy(e, e.boss ? 22 : 13);
    for (const rk of G.rocks) damageRock(rk, rk.big ? 22 : 13);
    G.rings.push({ x: p.x, y: p.y, r: 18, max: Math.max(W, H), life: 0, dur: 0.85, color: '#bff6ff' });
    sfx.nova();
    showToast('Nova surge');
  }

  function damageEnemy(e, dmg) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hit = 0.08;
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const gained = Math.round(e.score * G.comboMul);
    G.score += gained;
    G.combo++;
    G.comboMul = 1 + Math.min(3, Math.floor(G.combo / 6) * 0.5);
    G.texts.push({
      x: e.x,
      y: e.y,
      text: `+${gained}`,
      life: 0.85,
      max: 0.85,
      color: '#ffe6a8',
    });
    burst(e.x, e.y, e.color, e.boss ? 70 : 15, e.boss ? 480 : 230);
    G.rings.push({
      x: e.x,
      y: e.y,
      r: 6,
      max: e.boss ? 190 : 52,
      life: 0,
      dur: e.boss ? 0.85 : 0.45,
      color: e.color,
    });
    G.shake = Math.min(26, G.shake + (e.boss ? 24 : 5));
    sfx.explode(!!e.boss);
    if (e.boss) {
      dropPowerup(e.x, e.y, 'life');
      showBanner('Dreadnought down');
    } else {
      // a wounded pilot is guaranteed a repair after a while, plus the usual drop roll
      if (G.player.hp < 65 && G.repairT >= 14) {
        G.repairT = 0;
        dropPowerup(e.x, e.y, 'life');
      } else if (Math.random() < 0.16) {
        if (G.player.hp < 45 && Math.random() < 0.45) dropPowerup(e.x, e.y, 'life');
        else dropPowerup(e.x, e.y);
      }
    }
  }

  function damagePlayer(amount) {
    const p = G.player;
    if (mode !== 'playing' || p.invuln > 0) return;
    if (p.shield > 0) {
      p.shield--;
      p.invuln = 0.55;
      G.shake = Math.max(G.shake, 9);
      G.rings.push({ x: p.x, y: p.y, r: 20, max: 54, life: 0, dur: 0.35, color: '#9a8aff' });
      sfx.shieldHit();
      return;
    }
    p.hp = Math.max(0, p.hp - (amount || 18));
    p.invuln = 1.9;
    G.combo = 0;
    G.comboMul = 1;
    G.shake = 22;
    flashScreen();
    burst(p.x, p.y, 'rgba(255,92,138,0.9)', 22, 260);
    G.rings.push({ x: p.x, y: p.y, r: 10, max: 92, life: 0, dur: 0.5, color: '#ff5c8a' });
    sfx.hurt();
    if (el.hullBar) {
      el.hullBar.classList.remove('is-hit');
      void el.hullBar.offsetWidth;
      el.hullBar.classList.add('is-hit');
      setTimeout(() => el.hullBar && el.hullBar.classList.remove('is-hit'), 420);
    }
    showToast(p.hp > 0 ? 'Hull hit' : 'Hull breached');
    if (p.hp <= 0) endGame();
  }

  /* ---------- spawning ---------- */
  // Enemies get slightly pushier as the waves climb.
  function fireScale() {
    return Math.max(0.7, 1 - G.wave * 0.03);
  }

  function spawnEnemy() {
    const r = Math.random();
    const maxed = G.wave >= 5;
    let type = 'drone';
    if (maxed && r < 0.06) type = 'elite';
    else if (r < 0.24) type = 'bomber';
    else if (r < 0.5) type = 'fighter';
    else if (r < 0.62) type = 'kamikaze';

    const stats = {
      drone: { hp: 2, r: 14, vy: 128, score: 80, color: '#7ef0ff' },
      fighter: { hp: 4, r: 16, vy: 88, score: 160, color: '#ff8fb1' },
      bomber: { hp: 9, r: 22, vy: 56, score: 280, color: '#ffb020' },
      kamikaze: { hp: 3, r: 15, vy: 108, score: 200, color: '#ff5c8a' },
      elite: { hp: 15, r: 24, vy: 52, score: 520, color: '#c77dff' },
    }[type];

    const hp = stats.hp + Math.floor((G.wave - 1) * 0.55);
    G.enemies.push({
      type,
      x: rand(46, W - 46),
      y: -46,
      r: stats.r,
      hp,
      maxHp: hp,
      vy: stats.vy,
      score: stats.score,
      color: stats.color,
      fireCd: rand(1.2, 2.4),
      phase: rand(0, Math.PI * 2),
      age: 0,
      hit: 0,
      dead: false,
    });
  }

  function spawnBoss() {
    const hp = 55 + G.wave * 9;
    G.enemies.push({
      type: 'boss',
      boss: true,
      x: W / 2,
      y: -90,
      r: 42,
      hp,
      maxHp: hp,
      vy: 0,
      score: 2500,
      color: '#ff5c8a',
      fireCd: 2,
      phase: 0,
      age: 0,
      hit: 0,
      entered: false,
      dead: false,
    });
    showBanner('Dreadnought inbound');
    sfx.wave();
  }

  /* ---------- rocks & black holes ---------- */
  function damageRock(rk, dmg) {
    if (!rk || rk.dead) return;
    rk.hp -= dmg;
    rk.hit = 0.08;
    if (rk.hp <= 0) killRock(rk);
  }

  function killRock(rk) {
    if (!rk || rk.dead) return;
    rk.dead = true;
    const gained = rk.big ? 120 : 40;
    const pts = Math.round(gained * G.comboMul);
    G.score += pts;
    G.combo++;
    G.comboMul = 1 + Math.min(3, Math.floor(G.combo / 6) * 0.5);
    G.texts.push({ x: rk.x, y: rk.y, text: `+${pts}`, life: 0.7, max: 0.7, color: '#c9d6e8' });
    burst(rk.x, rk.y, rk.big ? '#c9d6e8' : '#a8b6cc', rk.big ? 26 : 10, rk.big ? 300 : 170);
    G.shake = Math.min(26, G.shake + (rk.big ? 6 : 2));
    sfx.explode(false);
  }

  function spawnRock() {
    const big = Math.random() < 0.22;
    const r = big ? rand(26, 44) : rand(12, 22);
    const hp = big ? 6 + Math.floor((G.wave - 1) * 0.5) : 2 + Math.floor((G.wave - 1) * 0.3);
    const verts = big ? 7 + Math.floor(Math.random() * 3) : 5 + Math.floor(Math.random() * 3);
    const radii = [];
    for (let i = 0; i < verts; i++) radii.push(0.7 + Math.random() * 0.45);
    G.rocks.push({
      x: rand(60, W - 60),
      y: -r - 20,
      r,
      vx: rand(-22, 22),
      vy: rand(44, 88) + G.wave * 1.5,
      spin: rand(-1.1, 1.1),
      angle: rand(0, Math.PI * 2),
      hp,
      maxHp: hp,
      dead: false,
      big,
      verts,
      radii,
      hit: 0,
      seed: Math.random() * 1000,
    });
  }

  function spawnHole() {
    if (G.holes.filter(h => !h.dead).length >= 2) return;
    G.holes.push({
      x: rand(W * 0.22, W * 0.78),
      y: -90,
      r: rand(30, 48),
      pull: rand(2000, 2900),
      vy: rand(16, 30),
      spin: (Math.random() < 0.5 ? -1 : 1) * rand(0.7, 1.3),
      angle: rand(0, Math.PI * 2),
      dead: false,
    });
  }

  function dropPowerup(x, y, forced) {
    const r = Math.random();
    let kind = forced;
    if (!kind) {
      if (r < 0.18) kind = 'rapid';
      else if (r < 0.34) kind = 'spread';
      else if (r < 0.5) kind = 'shield';
      else if (r < 0.64) kind = 'energy';
      else if (r < 0.78) kind = 'laser';
      else kind = 'life';
    }
    G.powerups.push({ kind, x, y, phase: rand(0, 6.28), dead: false });
  }

  function applyPowerup(kind) {
    const p = G.player;
    const d = POWERUP[kind];
    if (kind === 'rapid') p.rapid = 8;
    else if (kind === 'spread') p.spread = 12;
    else if (kind === 'shield') p.shield = Math.min(3, p.shield + 1);
    else if (kind === 'life') {
      if (p.hp < p.maxHp) {
        const gained = Math.min(p.maxHp - p.hp, 35);
        p.hp += gained;
        G.texts.push({ x: p.x, y: p.y - 30, text: `+${Math.round(gained)}`, life: 0.9, max: 0.9, color: '#3ff2a0' });
      } else p.shield = Math.min(3, p.shield + 1);
      if (el.hullBar) {
        el.hullBar.classList.remove('is-heal');
        void el.hullBar.offsetWidth;
        el.hullBar.classList.add('is-heal');
        setTimeout(() => el.hullBar && el.hullBar.classList.remove('is-heal'), 520);
      }
    }
    else if (kind === 'energy') p.energy = 100;
    else if (kind === 'laser') G.cd.z = 0;
    showToast(d.label);
    sfx.pickup();
    G.rings.push({ x: p.x, y: p.y, r: 14, max: 46, life: 0, dur: 0.4, color: d.color });
  }

  function enemyShoot(e) {
    const p = G.player;
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    G.ebullets.push({
      x: e.x,
      y: e.y + e.r * 0.5,
      vx: Math.cos(a) * 330,
      vy: Math.sin(a) * 330,
      r: 4.5,
      dmg: e.boss ? 22 : 15,
      color: '#ff5c8a',
    });
    sfx.enemy();
  }

  function fanShoot(e, count, spread, speed) {
    const p = G.player;
    const base = Math.atan2(p.y - e.y, p.x - e.x);
    for (let i = 0; i < count; i++) {
      const a = base + (i - (count - 1) / 2) * spread;
      G.ebullets.push({
        x: e.x,
        y: e.y + e.r * 0.4,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 4.5,
        dmg: e.type === 'boss' ? 22 : 15,
        color: e.type === 'boss' ? '#ffd479' : '#ff8fb1',
      });
    }
    sfx.enemy();
  }

  /* ---------- loop ---------- */
  function startLoop() {
    stopLoop();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function frame(now) {
    raf = 0;
    if (mode !== 'playing') return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    update(dt);
    render();
    if (mode === 'playing') raf = requestAnimationFrame(frame);
  }

  /* ---------- update ---------- */
  function update(dt) {
    const p = G.player;
    G.t += dt;
    G.elapsed += dt;
    G.shake = Math.max(0, G.shake - dt * 46);

    if (G.cd.z > 0) G.cd.z = Math.max(0, G.cd.z - dt);
    if (G.cd.x > 0) G.cd.x = Math.max(0, G.cd.x - dt);
    if (G.cd.c > 0) G.cd.c = Math.max(0, G.cd.c - dt);
    if (p.invuln > 0) p.invuln -= dt;
    if (p.rapid > 0) p.rapid -= dt;
    if (p.spread > 0) p.spread -= dt;
    if (G.laser > 0) G.laser -= dt;
    G.repairT = p.hp < 65 ? G.repairT + dt : 0;

    // waves
    G.waveT += dt;
    if (G.waveT >= 24) {
      G.waveT = 0;
      G.wave++;
      showBanner(`Wave ${G.wave}`);
      sfx.wave();
      if (G.wave % 5 === 0) spawnBoss();
    }

    // movement
    const left = keys.ArrowLeft || keys.KeyA;
    const right = keys.ArrowRight || keys.KeyD;
    const up = keys.ArrowUp || keys.KeyW;
    const down = keys.ArrowDown || keys.KeyS;
    const boosting = (keys.ShiftLeft || keys.ShiftRight || touchBoost || pad.boost) && p.energy > 1;
    G.boosting = boosting;
    const speed = 390 * (boosting ? 1.75 : 1);

    if (touchTarget) {
      const dx = touchTarget.x - p.x;
      const dy = touchTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const k = Math.min(1, dt * 11);
        p.x += dx * k;
        p.y += dy * k;
        p.vx = dx * k / dt;
      } else {
        p.vx = 0;
      }
      p.vy = 0;
      // black holes still pull while touch-flying
      for (const h of G.holes) {
        if (h.dead) continue;
        const dx = h.x - p.x;
        const dy = h.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const pullR = h.r * 7;
        if (d < pullR) {
          const t = 1 - d / pullR;
          const force = h.pull * t * t;
          p.x += (dx / d) * force * dt * dt * 0.6;
          p.y += (dy / d) * force * dt * dt * 0.6;
          if (d < h.r * 1.7) damagePlayer(12);
        }
      }
    } else {
      let ax = (right ? 1 : 0) - (left ? 1 : 0) + pad.x;
      let ay = (down ? 1 : 0) - (up ? 1 : 0) + pad.y;
      const amag = Math.hypot(ax, ay);
      if (amag > 1) { ax /= amag; ay /= amag; }
      const k = 1 - Math.exp(-dt * 14);
      p.vx += (ax * speed - p.vx) * k;
      p.vy += (ay * speed - p.vy) * k;
      // black holes pull the ship off course
      for (const h of G.holes) {
        if (h.dead) continue;
        const dx = h.x - p.x;
        const dy = h.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const pullR = h.r * 7;
        if (d < pullR) {
          const t = 1 - d / pullR;
          const force = h.pull * t * t / Math.max(d, h.r * 0.6);
          p.vx += (dx / d) * force * dt;
          p.vy += (dy / d) * force * dt;
          if (d < h.r * 1.7) damagePlayer(12);
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    const m = 34;
    if (p.x < m) { p.x = m; p.vx = Math.max(0, p.vx); }
    if (p.x > W - m) { p.x = W - m; p.vx = Math.min(0, p.vx); }
    if (p.y < H * 0.32) { p.y = H * 0.32; p.vy = Math.max(0, p.vy); }
    if (p.y > H - 52) { p.y = H - 52; p.vy = Math.min(0, p.vy); }
    p.tilt += (clamp(p.vx / 720, -1, 1) * 0.32 - p.tilt) * (1 - Math.exp(-dt * 9));

    if (boosting) p.energy = Math.max(0, p.energy - 46 * dt);
    else p.energy = Math.min(100, p.energy + 26 * dt);

    // guns
    p.fireCd -= dt;
    if (p.fireCd <= 0) {
      firePrimary();
      p.fireCd = p.rapid > 0 ? 0.085 : 0.16;
    }

    // spawner
    G.spawnCd -= dt;
    if (G.spawnCd <= 0) {
      spawnEnemy();
      const base = Math.max(0.55, 1.25 - G.elapsed * 0.005);
      G.spawnCd = base * rand(0.75, 1.2);
      // keep the screen from turning into a wall of hulls
      if (G.enemies.length > 12) G.spawnCd += 0.3 * (G.enemies.length - 12);
    }

    // rocks
    G.rockCd -= dt;
    if (G.rockCd <= 0) {
      spawnRock();
      G.rockCd = rand(2.6, 4.2);
      if (G.rocks.length > 6) G.rockCd += 0.6 * (G.rocks.length - 6);
    }
    // black holes (rare, slow, heavy)
    G.holeCd -= dt;
    if (G.holeCd <= 0) {
      spawnHole();
      G.holeCd = rand(18, 26);
    }

    // dust
    for (const d of G.dust) {
      d.y += (26 + d.d * 250) * dt;
      if (d.y > H + 6) {
        d.y = -6;
        d.x = rand(0, W);
      }
    }

    // player bullets
    for (const b of G.bullets) {
      const px = b.x;
      const py = b.y;
      // black holes bend shots slightly
      for (const h of G.holes) {
        if (h.dead) continue;
        const dx = h.x - b.x;
        const dy = h.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        const pullR = h.r * 5;
        if (d < pullR) {
          const t = 1 - d / pullR;
          const f = h.pull * 0.28 * t * t / Math.max(d, h.r * 0.5);
          b.vx += (dx / d) * f * dt;
          b.vy += (dy / d) * f * dt;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -24 || b.x < -24 || b.x > W + 24) b.dead = true;
      if (b.dead) continue;

      // gun shots collide with enemy fire instead of passing through it
      const steps = Math.max(1, Math.min(4, Math.ceil(Math.hypot(b.x - px, b.y - py) / 7)));
      for (let s = 1; s <= steps && !b.dead; s++) {
        const tx = px + ((b.x - px) * s) / steps;
        const ty = py + ((b.y - py) * s) / steps;
        for (const ob of G.ebullets) {
          if (ob.dead) continue;
          const dx = tx - ob.x;
          const dy = ty - ob.y;
          const rr = b.r + ob.r + 1.5;
          if (dx * dx + dy * dy < rr * rr) {
            b.dead = true;
            ob.dead = true;
            intercept(tx, ty, hexA(ob.color, 0.95));
            break;
          }
        }
      }
      if (b.dead) continue;

      for (const e of G.enemies) {
        if (e.dead) continue;
        if (dist2(b, e) < (b.r + e.r) * (b.r + e.r)) {
          sfx.hit();
          damageEnemy(e, b.dmg);
          if (!b.pierce) b.dead = true;
          break;
        }
      }
      if (b.dead) continue;
      for (const rk of G.rocks) {
        if (rk.dead) continue;
        if (dist2(b, rk) < (b.r + rk.r) * (b.r + rk.r)) {
          sfx.hit();
          damageRock(rk, b.dmg);
          if (!b.pierce) b.dead = true;
          break;
        }
      }
    }

    // laser beam
    if (G.laser > 0) {
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (Math.abs(e.x - p.x) < e.r + 13 && e.y < p.y) damageEnemy(e, 30 * dt);
      }
      for (const rk of G.rocks) {
        if (rk.dead) continue;
        if (Math.abs(rk.x - p.x) < rk.r + 13 && rk.y < p.y) damageRock(rk, 30 * dt);
      }
      for (const b of G.ebullets) {
        if (Math.abs(b.x - p.x) < 20 && b.y < p.y) {
          b.dead = true;
          burst(b.x, b.y, 'rgba(190,240,255,0.9)', 2, 90);
        }
      }
      if (Math.random() < 0.5) {
        burst(p.x + rand(-6, 6), rand(30, p.y), 'rgba(120,230,255,0.8)', 1, 50);
      }
    }

    // blast orbs
    for (const o of G.blasts) {
      o.y += o.vy * dt;
      o.life -= dt;
      for (const e of G.enemies) {
        if (e.dead || o.hits.has(e)) continue;
        if (dist2(o, e) < (o.r + e.r) * (o.r + e.r)) {
          o.hits.add(e);
          damageEnemy(e, o.dmg);
        }
      }
      // the blast sweeps enemy fire out of the air as it travels
      for (const b of G.ebullets) {
        if (b.dead) continue;
        const dx = b.x - o.x;
        const dy = b.y - o.y;
        const rr = o.r + 40;
        if (dx * dx + dy * dy < rr * rr) {
          b.dead = true;
          burst(b.x, b.y, 'rgba(199,125,255,0.95)', 3, 140);
        }
      }
      // blast knocks rocks
      for (const rk of G.rocks) {
        if (rk.dead || o.hits.has(rk)) continue;
        if (dist2(o, rk) < (o.r + rk.r) * (o.r + rk.r)) {
          o.hits.add(rk);
          damageRock(rk, o.dmg);
        }
      }
      if (o.life <= 0 || o.y < 34) {
        o.dead = true;
        G.rings.push({ x: o.x, y: o.y, r: 12, max: 130, life: 0, dur: 0.5, color: '#c77dff' });
        burst(o.x, o.y, 'rgba(199,125,255,0.9)', 24, 300);
        for (const e of G.enemies) {
          if (!e.dead && dist2(o, e) < 145 * 145) damageEnemy(e, 7);
        }
        for (const rk of G.rocks) {
          if (!rk.dead && dist2(o, rk) < 145 * 145) damageRock(rk, 7);
        }
        for (const b of G.ebullets) {
          if (!b.dead && dist2(o, b) < 145 * 145) {
            b.dead = true;
            burst(b.x, b.y, 'rgba(199,125,255,0.9)', 2, 120);
          }
        }
        G.shake = Math.max(G.shake, 9);
        sfx.explode(false);
      }
    }

    // enemies
    for (const e of G.enemies) {
      if (e.dead) continue;
      e.age += dt;
      if (e.hit > 0) e.hit -= dt;

      if (e.type === 'boss') {
        if (!e.entered) {
          e.y += 115 * dt;
          if (e.y >= 132) { e.y = 132; e.entered = true; }
        } else {
          e.x = W / 2 + Math.sin(G.t * 0.8) * Math.min(W * 0.3, 270);
          e.y = 132 + Math.sin(G.t * 2.2) * 12;
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = Math.max(0.8, (1.5 - G.wave * 0.02) * fireScale());
            fanShoot(e, 5, 0.2, 330);
          }
        }
      } else {
        e.y += e.vy * dt;
        if (e.type === 'drone') {
          e.x += Math.sin(G.t * 2 + e.phase) * 62 * dt;
        } else if (e.type === 'kamikaze' && e.age < 1.5) {
          const dx = p.x - e.x;
          const dy = Math.max(20, p.y - e.y);
          const d = Math.hypot(dx, dy) || 1;
          e.x += (dx / d) * 130 * dt;
          e.y += (dy / d) * 90 * dt;
        } else if (e.type === 'fighter' || e.type === 'elite') {
          e.fireCd -= dt;
          if (e.fireCd <= 0 && e.y > 50 && e.y < H * 0.78) {
            e.fireCd = (e.type === 'elite' ? 1.55 : rand(1.35, 2.3)) * fireScale();
            if (e.type === 'elite') fanShoot(e, 3, 0.24, 320);
            else enemyShoot(e);
          }
        } else if (e.type === 'bomber') {
          e.fireCd -= dt;
          if (e.fireCd <= 0 && e.y > 60 && e.y < H * 0.72) {
            e.fireCd = rand(1.8, 2.8) * fireScale();
            fanShoot(e, 3, 0.3, 265);
          }
        }
      }

      if (dist2(e, p) < (e.r + 12) * (e.r + 12)) {
        damagePlayer(30);
        if (!e.boss) killEnemy(e);
      }
      if (e.y > H + 90 || e.x < -140 || e.x > W + 140) e.dead = true;
    }

    // rocks
    for (const rk of G.rocks) {
      if (rk.dead) continue;
      rk.angle += rk.spin * dt;
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      // gentle bounce off side walls
      if (rk.x < rk.r + 8) { rk.x = rk.r + 8; rk.vx = Math.abs(rk.vx); }
      if (rk.x > W - rk.r - 8) { rk.x = W - rk.r - 8; rk.vx = -Math.abs(rk.vx); }
      if (rk.hit > 0) rk.hit -= dt;
      if (rk.y > H + rk.r + 40) rk.dead = true;
      // crash into the ship
      if (dist2(rk, p) < (rk.r + 12) * (rk.r + 12)) {
        damagePlayer(rk.big ? 22 : 14);
        killRock(rk);
      }
    }

    // black holes
    for (const h of G.holes) {
      if (h.dead) continue;
      h.y += h.vy * dt;
      h.angle += h.spin * dt;
      if (h.y > H + h.r + 80) h.dead = true;
      // enemy fire gets swallowed
      for (const b of G.ebullets) {
        if (b.dead) continue;
        const dx = h.x - b.x;
        const dy = h.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < h.r * 1.3) { b.dead = true; burst(b.x, b.y, 'rgba(120,100,180,0.8)', 2, 90); }
      }
    }

    // enemy bullets
    for (const b of G.ebullets) {
      if (b.dead) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > H + 24 || b.y < -50 || b.x < -40 || b.x > W + 40) b.dead = true;
      else if (dist2(b, p) < (b.r + 11) * (b.r + 11)) {
        b.dead = true;
        damagePlayer(b.dmg || 15);
      }
    }

    // power-ups
    for (const u of G.powerups) {
      u.y += 64 * dt;
      u.x += Math.sin(G.t * 2 + u.phase) * 20 * dt;
      if (u.y > H + 34) u.dead = true;
      else if (dist2(u, p) < 32 * 32) {
        u.dead = true;
        applyPowerup(u.kind);
      }
    }

    // particles
    for (const q of G.particles) {
      q.life -= dt;
      if (q.life <= 0) { q.dead = true; continue; }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 1 - 2.4 * dt;
      q.vy *= 1 - 2.4 * dt;
      q.vy += q.g * dt;
    }

    // rings + floating score
    for (const r of G.rings) {
      r.life += dt;
      if (r.life >= r.dur) r.dead = true;
    }
    for (const t of G.texts) {
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) t.dead = true;
    }

    G.bullets = G.bullets.filter(o => !o.dead);
    G.ebullets = G.ebullets.filter(o => !o.dead);
    G.rocks = G.rocks.filter(o => !o.dead);
    G.holes = G.holes.filter(o => !o.dead);
    G.blasts = G.blasts.filter(o => !o.dead);
    G.enemies = G.enemies.filter(o => !o.dead);
    G.powerups = G.powerups.filter(o => !o.dead);
    G.particles = G.particles.filter(o => !o.dead);
    G.rings = G.rings.filter(o => !o.dead);
    G.texts = G.texts.filter(o => !o.dead);

    updateHud();
  }

  /* ---------- draw ---------- */
  function drawDust(c) {
    c.fillStyle = 'rgba(220, 240, 255, 0.5)';
    for (const d of G.dust) {
      c.globalAlpha = 0.12 + d.d * 0.4;
      c.fillRect(d.x, d.y, d.s, d.s + d.d * 3);
    }
    c.globalAlpha = 1;
  }

  function drawPlayer(c) {
    const p = G.player;
    const blink = p.invuln > 0 && Math.floor(G.t * 18) % 2 === 0;
    if (mode === 'over') return;
    const boosting = (keys.ShiftLeft || keys.ShiftRight || touchBoost || pad.boost) && p.energy > 1;

    c.save();
    c.translate(p.x + (blink ? rand(-1.5, 1.5) : 0), p.y);
    c.rotate(p.tilt);
    c.globalAlpha = blink ? 0.55 : 1;

    const flame = (boosting ? 26 : 14) + Math.sin(G.t * 40) * 3 + Math.random() * 5;
    c.globalCompositeOperation = 'lighter';
    c.drawImage(glow('rgba(94,220,255,0.75)'), -24, -2, 48, 52);
    c.fillStyle = boosting ? 'rgba(190,255,255,0.95)' : 'rgba(120,230,255,0.8)';
    c.beginPath();
    c.moveTo(-4, 11);
    c.lineTo(0, 11 + flame);
    c.lineTo(4, 11);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-over';

    const hull = () => {
      c.beginPath();
      c.moveTo(0, -24);
      c.lineTo(6, -7);
      c.lineTo(19, 7);
      c.lineTo(6, 5);
      c.lineTo(3, 13);
      c.lineTo(-3, 13);
      c.lineTo(-6, 5);
      c.lineTo(-19, 7);
      c.lineTo(-6, -7);
      c.closePath();
    };

    if (boosting) {
      const lx = p.vx * Math.cos(-p.tilt) - p.vy * Math.sin(-p.tilt);
      const ly = p.vx * Math.sin(-p.tilt) + p.vy * Math.cos(-p.tilt);
      for (let i = 3; i >= 1; i--) {
        c.save();
        c.translate(-lx * 0.014 * i, -ly * 0.014 * i);
        c.globalAlpha = 0.1 * (4 - i);
        hull();
        c.fillStyle = '#0b1a2a';
        c.fill();
        c.strokeStyle = '#8af2ff';
        c.lineWidth = 1.2;
        c.stroke();
        c.restore();
      }
      c.globalAlpha = blink ? 0.55 : 1;
    }

    hull();
    c.fillStyle = '#0b1a2a';
    c.fill();
    c.strokeStyle = '#8af2ff';
    c.lineWidth = 1.5;
    c.stroke();

    c.beginPath();
    c.moveTo(0, -18);
    c.lineTo(2.4, -5);
    c.lineTo(-2.4, -5);
    c.closePath();
    c.fillStyle = '#bff6ff';
    c.fill();

    c.beginPath();
    c.arc(0, -1, 2.6, 0, Math.PI * 2);
    c.fillStyle = '#eafcff';
    c.fill();
    c.restore();

    if (p.shield > 0) {
      c.save();
      c.translate(p.x, p.y);
      c.strokeStyle = `rgba(154,138,255,${0.3 + Math.sin(G.t * 4) * 0.12})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, -2, 31, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  function drawEnemies(c) {
    for (const e of G.enemies) {
      c.save();
      c.translate(e.x, e.y);
      c.rotate(e.type === 'kamikaze' ? Math.sin(G.t * 4 + e.phase) * 0.08 : 0);
      const flash = e.hit > 0;
      const col = flash ? '#ffffff' : e.color;

      c.globalCompositeOperation = 'lighter';
      const gs = e.r * 3.2;
      c.drawImage(glow(hexA(e.color, 0.45)), -gs / 2, -gs / 2, gs, gs);
      c.globalCompositeOperation = 'source-over';

      c.beginPath();
      if (e.type === 'boss') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          const rr = i % 2 ? e.r * 0.72 : e.r;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
      } else if (e.type === 'bomber') {
        c.moveTo(0, e.r);
        c.lineTo(-e.r * 0.95, e.r * 0.12);
        c.lineTo(-e.r * 0.58, -e.r * 0.5);
        c.lineTo(0, -e.r * 0.18);
        c.lineTo(e.r * 0.58, -e.r * 0.5);
        c.lineTo(e.r * 0.95, e.r * 0.12);
        c.closePath();
      } else {
        c.moveTo(0, e.r);
        c.lineTo(-e.r * 0.88, -e.r * 0.06);
        c.lineTo(-e.r * 0.4, -e.r * 0.36);
        c.lineTo(0, e.r * 0.12);
        c.lineTo(e.r * 0.4, -e.r * 0.36);
        c.lineTo(e.r * 0.88, -e.r * 0.06);
        c.closePath();
      }
      c.fillStyle = flash ? 'rgba(255,255,255,0.9)' : '#150a18';
      c.fill();
      c.strokeStyle = col;
      c.lineWidth = 1.6;
      c.stroke();

      c.beginPath();
      c.arc(0, 0, Math.max(2, e.r * 0.17), 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();

      if (e.type === 'boss') {
        c.strokeStyle = 'rgba(255,92,138,0.45)';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(0, 0, e.r * 1.3, 0, Math.PI * 2);
        c.stroke();
      }

      if (e.hp < e.maxHp) {
        const bw = e.r * 1.5;
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fillRect(-bw / 2, -e.r - 10, bw, e.type === 'boss' ? 4 : 2.5);
        c.fillStyle = col;
        c.fillRect(-bw / 2, -e.r - 10, bw * (e.hp / e.maxHp), e.type === 'boss' ? 4 : 2.5);
      }
      c.restore();
    }
  }

  function drawBullets(c) {
    c.globalCompositeOperation = 'lighter';
    for (const b of G.bullets) {
      c.drawImage(glow('rgba(120,230,255,0.85)'), b.x - 13, b.y - 18, 26, 36);
    }
    for (const b of G.ebullets) {
      c.drawImage(glow(hexA(b.color, 0.85)), b.x - 12, b.y - 12, 24, 24);
    }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#eafcff';
    for (const b of G.bullets) c.fillRect(b.x - 1.5, b.y - 7, 3, 14);
    c.fillStyle = '#ffd0dd';
    for (const b of G.ebullets) {
      c.beginPath();
      c.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2);
      c.fill();
    }
  }

  function drawBlasts(c) {
    for (const o of G.blasts) {
      c.globalCompositeOperation = 'lighter';
      const s = o.r * 4.4;
      c.drawImage(glow('rgba(199,125,255,0.9)'), o.x - s / 2, o.y - s / 2, s, s);
      c.globalCompositeOperation = 'source-over';
      c.beginPath();
      c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      c.fillStyle = '#f4e9ff';
      c.fill();
      c.strokeStyle = 'rgba(199,125,255,0.9)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(o.x, o.y, o.r + 5 + Math.sin(G.t * 20) * 2, 0, Math.PI * 2);
      c.stroke();
    }
  }

  function drawLaser(c) {
    if (!(G.laser > 0)) return;
    const p = G.player;
    const a = Math.min(1, G.laser * 6);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const w = 18 + Math.sin(G.t * 62) * 4;
    const grad = c.createLinearGradient(0, p.y, 0, 0);
    grad.addColorStop(0, `rgba(126,240,255,${0.85 * a})`);
    grad.addColorStop(0.6, `rgba(199,125,255,${0.35 * a})`);
    grad.addColorStop(1, `rgba(255,92,138,${0.12 * a})`);
    c.fillStyle = grad;
    c.fillRect(p.x - w / 2, 0, w, p.y);
    c.fillStyle = `rgba(235,255,255,${0.9 * a})`;
    c.fillRect(p.x - 2.5, 0, 5, p.y);
    c.restore();
  }

  function drawPowerups(c) {
    for (const u of G.powerups) {
      const d = POWERUP[u.kind];
      c.save();
      c.translate(u.x, u.y + Math.sin(G.t * 3 + u.phase) * 4);
      c.rotate(Math.sin(G.t * 2 + u.phase) * 0.18);
      c.globalCompositeOperation = 'lighter';
      c.drawImage(glow(hexA(d.color, 0.55)), -30, -30, 60, 60);
      c.globalCompositeOperation = 'source-over';
      c.beginPath();
      if (typeof c.roundRect === 'function') {
        c.roundRect(-12, -12, 24, 24, 7);
      } else {
        c.rect(-12, -12, 24, 24);
      }
      c.fillStyle = 'rgba(8,10,22,0.9)';
      c.fill();
      c.strokeStyle = d.color;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = d.color;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(d.letter, 0, 1);
      c.restore();
    }
  }

  function drawParticles(c) {
    c.globalCompositeOperation = 'lighter';
    for (const q of G.particles) {
      const a = Math.max(0, q.life / q.max);
      c.globalAlpha = a;
      const s = q.size * (0.5 + a * 1.7);
      c.drawImage(glow(q.color), q.x - s, q.y - s, s * 2, s * 2);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  function drawRings(c) {
    c.save();
    for (const r of G.rings) {
      const a = 1 - r.life / r.dur;
      const rad = r.r + (r.max - r.r) * (1 - a * a);
      c.globalAlpha = Math.max(0, a) * 0.8;
      c.strokeStyle = r.color;
      c.lineWidth = 1.5 + a * 2;
      c.beginPath();
      c.arc(r.x, r.y, rad, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  function drawTexts(c) {
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const t of G.texts) {
      const a = Math.max(0, t.life / t.max);
      c.globalAlpha = a;
      c.fillStyle = t.color;
      c.font = `700 ${11 + (1 - a) * 4}px ${FONT}`;
      c.fillText(t.text, t.x, t.y);
    }
    c.restore();
  }

  function drawHoles(c) {
    for (const h of G.holes) {
      c.save();
      c.translate(h.x, h.y);
      // accretion disk
      c.globalCompositeOperation = 'lighter';
      const diskR = h.r * 2.6;
      c.save();
      c.rotate(h.angle);
      const grad = c.createRadialGradient(0, 0, h.r * 0.9, 0, 0, diskR);
      grad.addColorStop(0, 'rgba(255,180,90,0.0)');
      grad.addColorStop(0.35, 'rgba(255,150,60,0.35)');
      grad.addColorStop(0.7, 'rgba(180,90,255,0.28)');
      grad.addColorStop(1, 'rgba(80,40,160,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.ellipse(0, 0, diskR, diskR * 0.32, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      // dark core
      c.globalCompositeOperation = 'source-over';
      const core = c.createRadialGradient(0, 0, 0, 0, 0, h.r);
      core.addColorStop(0, 'rgba(0,0,0,0.95)');
      core.addColorStop(0.6, 'rgba(10,0,20,0.9)');
      core.addColorStop(1, 'rgba(40,10,60,0.0)');
      c.fillStyle = core;
      c.beginPath();
      c.arc(0, 0, h.r, 0, Math.PI * 2);
      c.fill();
      // photon ring
      c.strokeStyle = 'rgba(255,220,160,0.7)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, 0, h.r * 1.05, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 0.5;
      c.strokeStyle = 'rgba(180,120,255,0.6)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(0, 0, h.r * 1.35, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      c.restore();
    }
  }

  function drawRocks(c) {
    for (const rk of G.rocks) {
      c.save();
      c.translate(rk.x, rk.y);
      c.rotate(rk.angle);
      const flash = rk.hit > 0;
      c.globalCompositeOperation = 'lighter';
      const gs = rk.r * 3;
      c.drawImage(glow(flash ? 'rgba(255,255,255,0.5)' : 'rgba(160,170,190,0.35)'), -gs / 2, -gs / 2, gs, gs);
      c.globalCompositeOperation = 'source-over';
      c.beginPath();
      for (let i = 0; i < rk.verts; i++) {
        const a = (i / rk.verts) * Math.PI * 2;
        const rr = rk.r * rk.radii[i];
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = flash ? 'rgba(255,255,255,0.85)' : (rk.big ? '#2a2f3a' : '#1f2430');
      c.fill();
      c.strokeStyle = flash ? '#ffffff' : (rk.big ? '#9aa6b8' : '#7a8699');
      c.lineWidth = 1.5;
      c.stroke();
      // craters
      if (!flash) {
        c.globalAlpha = 0.35;
        c.fillStyle = '#0a0d14';
        for (let i = 0; i < (rk.big ? 3 : 2); i++) {
          const a = (i + 0.5) * 2.1 + rk.seed;
          const rr = rk.r * 0.22;
          const cx = Math.cos(a) * rk.r * 0.35;
          const cy = Math.sin(a) * rk.r * 0.35;
          c.beginPath();
          c.arc(cx, cy, rr, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      if (rk.hp < rk.maxHp) {
        const bw = rk.r * 1.6;
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fillRect(-bw / 2, -rk.r - 10, bw, 2);
        c.fillStyle = '#c9d6e8';
        c.fillRect(-bw / 2, -rk.r - 10, bw * (rk.hp / rk.maxHp), 2);
      }
      c.restore();
    }
  }

  function render() {
    const c = ctx;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, H);

    const shake = reduceMotion ? 0 : G.shake;
    const ox = shake ? rand(-shake, shake) : 0;
    const oy = shake ? rand(-shake, shake) : 0;

    c.save();
    c.translate(ox, oy);
    drawDust(c);
    drawHoles(c);
    drawRocks(c);
    drawPowerups(c);
    drawEnemies(c);
    drawBlasts(c);
    drawBullets(c);
    drawLaser(c);
    drawParticles(c);
    drawRings(c);
    drawPlayer(c);
    drawTexts(c);
    c.restore();
  }

  /* ---------- HUD ---------- */
  const hudCache = { score: -1, best: -1, wave: -1, combo: -1, hp: -1, shield: -1, z: -1, x: -1, c: -1, speed: -1, energy: -1 };

  function setMeter(slot, ratio) {
    const b = slot && slot.querySelector('.shud-meter b');
    if (b) b.style.transform = `scaleX(${clamp(ratio, 0, 1).toFixed(3)})`;
    if (slot) slot.classList.toggle('ready', ratio >= 1);
  }

  function rebuildShields() {
    const p = G.player;
    if (!el.shields) return;
    let html = '';
    for (let i = 0; i < 3; i++) html += `<i class="shud-shield${i < p.shield ? ' on' : ''}"></i>`;
    el.shields.innerHTML = html;
    el.shields.setAttribute('aria-label', `${p.shield} shield${p.shield === 1 ? '' : 's'}`);
  }

  function updateBest() {
    if (el.best) el.best.textContent = best.toLocaleString();
  }

  function updateHud() {
    if (!G) return;
    const p = G.player;
    if (G.score !== hudCache.score) {
      hudCache.score = G.score;
      el.score.textContent = G.score.toLocaleString();
    }
    if (best !== hudCache.best) {
      hudCache.best = best;
      updateBest();
    }
    if (G.wave !== hudCache.wave) {
      hudCache.wave = G.wave;
      el.wave.textContent = `Wave ${G.wave}`;
    }
    if (G.comboMul !== hudCache.combo) {
      hudCache.combo = G.comboMul;
      el.combo.hidden = G.comboMul <= 1;
      el.combo.textContent = `x${G.comboMul.toFixed(1).replace('.0', '')}`;
    }
    const hp = Math.round(p.hp);
    if (hp !== hudCache.hp) {
      hudCache.hp = hp;
      if (el.hullVal) el.hullVal.textContent = String(hp);
      if (el.hullFill) el.hullFill.style.transform = `scaleX(${(p.hp / p.maxHp).toFixed(3)})`;
      if (el.hullBar) el.hullBar.classList.toggle('is-low', p.hp <= 30);
    }
    if (p.shield !== hudCache.shield) {
      hudCache.shield = p.shield;
      rebuildShields();
    }

    const zr = 1 - G.cd.z / COOLDOWNS.z;
    const xr = 1 - G.cd.x / COOLDOWNS.x;
    const cr = 1 - G.cd.c / COOLDOWNS.c;
    const zq = Math.round(zr * 50);
    const xq = Math.round(xr * 50);
    const cq = Math.round(cr * 50);
    if (zq !== hudCache.z) {
      hudCache.z = zq;
      setMeter(el.slots.z, zr);
      setMeter(el.slots.x, xr);
      setMeter(el.slots.c, cr);
    }
    if (xq !== hudCache.x) {
      hudCache.x = xq;
      setMeter(el.slots.x, xr);
    }
    if (cq !== hudCache.c) {
      hudCache.c = cq;
      setMeter(el.slots.c, cr);
    }

    const speedRatio = Math.min(1.75, Math.hypot(p.vx, p.vy) / 390);
    const pct = speedRatio / 1.75;
    const sq = Math.round(pct * 100);
    if (sq !== hudCache.speed) {
      hudCache.speed = sq;
      if (el.speedArc) el.speedArc.style.strokeDashoffset = (100 - pct * 100).toFixed(1);
      if (el.speedNeedle) el.speedNeedle.setAttribute('transform', `rotate(${(-90 + pct * 180).toFixed(1)} 60 62)`);
      if (el.speedValue) el.speedValue.textContent = `${(Math.round(speedRatio * 10) / 10).toFixed(1)}×`;
    }
    if (el.speedGauge) el.speedGauge.classList.toggle('is-boosting', !!G.boosting);
    const en = Math.round(p.energy / 2);
    if (en !== hudCache.energy) {
      hudCache.energy = en;
      if (el.speedEnergy) el.speedEnergy.style.transform = `scaleX(${(p.energy / 100).toFixed(3)})`;
    }
  }

  /* ---------- lifecycle ---------- */
  function openGame() {
    if (mode !== 'closed') return;
    mode = 'menu';
    ensureAudio();
    homeParent = nebula ? nebula.parentNode : null;
    homeNext = nebula ? nebula.nextSibling : null;
    overlay.classList.remove('is-entered', 'is-leaving');
    overlay.hidden = false;
    // force a reflow so the enter transition runs from the hidden state
    void overlay.offsetWidth;
    requestAnimationFrame(() => {
      overlay.classList.add('is-entering');
      requestAnimationFrame(() => overlay.classList.add('is-entered'));
      setTimeout(() => overlay.classList.remove('is-entering'), 420);
    });
    el.start.hidden = false;
    el.pause.hidden = true;
    el.over.hidden = true;
    el.combo.hidden = true;
    el.touch.hidden = !(coarse.matches || navigator.maxTouchPoints > 0);
    detectPads();
    startPadLoop();
    document.body.classList.add('game-active');
    document.documentElement.classList.add('game-active');
    if (window.MHScroll) window.MHScroll.stop();
    if (nebula) overlay.insertBefore(nebula, overlay.firstChild);
    window.dispatchEvent(new Event('nebula:layout'));
    sizeCanvas();
    updateBest();
    resetGame();
    hudCache.score = -1;
    hudCache.wave = -1;
    hudCache.combo = -1;
    hudCache.hp = -1;
    hudCache.shield = -1;
    hudCache.z = -1;
    hudCache.x = -1;
    hudCache.c = -1;
    hudCache.speed = -1;
    hudCache.energy = -1;
    updateHud();
    el.startBtn.focus({ preventScroll: true });
  }

  function closeGame() {
    if (mode === 'closed') return;
    stopLoop();
    stopPadLoop();
    mode = 'closed';
    overlay.classList.remove('is-entered', 'is-entering');
    overlay.classList.add('is-leaving');
    setTimeout(() => {
      if (nebula && homeParent) homeParent.insertBefore(nebula, homeNext);
      window.dispatchEvent(new Event('nebula:layout'));
      overlay.hidden = true;
      overlay.classList.remove('is-leaving');
      touchTarget = null;
      touchBoost = false;
      document.body.classList.remove('game-active');
      document.documentElement.classList.remove('game-active');
      if (window.MHScroll) window.MHScroll.start();
      if (launchBtn) launchBtn.focus({ preventScroll: true });
    }, 520);
  }

  function startGame() {
    if (mode === 'closed') return;
    ensureAudio();
    el.start.hidden = true;
    el.pause.hidden = true;
    el.over.hidden = true;
    el.pauseBtn.textContent = '❚❚';
    sizeCanvas();
    resetGame();
    mode = 'playing';
    hudCache.score = -1;
    hudCache.wave = -1;
    hudCache.combo = -1;
    hudCache.hp = -1;
    hudCache.shield = -1;
    hudCache.z = -1;
    hudCache.x = -1;
    hudCache.c = -1;
    hudCache.speed = -1;
    hudCache.energy = -1;
    updateHud();
    showBanner('Wave 1');
    startLoop();
  }

  function togglePause() {
    if (mode === 'playing') {
      mode = 'paused';
      stopLoop();
      el.pause.hidden = false;
      el.pauseBtn.textContent = '▶';
      el.resumeBtn.focus({ preventScroll: true });
    } else if (mode === 'paused') {
      mode = 'playing';
      el.pause.hidden = true;
      el.pauseBtn.textContent = '❚❚';
      last = performance.now();
      startLoop();
    }
  }

  function endGame() {
    mode = 'over';
    stopLoop();
    if (G.score > best) {
      best = G.score;
      try { localStorage.setItem('mh-space-best', String(best)); } catch (e) { /* ignore */ }
    }
    el.final.textContent = G.score.toLocaleString();
    el.finalBest.textContent = best.toLocaleString();
    el.overNote.textContent = G.score >= best && G.score > 0
      ? 'New personal best. The nebula remembers.'
      : 'The nebula keeps its secrets.';
    el.over.hidden = false;
    updateBest();
    el.againBtn.focus({ preventScroll: true });
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('mh-space-muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = muted ? 0 : 0.62;
    el.mute.textContent = muted ? '∅' : '♪';
    el.mute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }

  /* ---------- input ---------- */
  const MOVE_CODES = new Set([
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'KeyA', 'KeyD', 'KeyW', 'KeyS',
  ]);

  window.addEventListener('keydown', e => {
    if (mode === 'closed') return;
    if (mode === 'menu') {
      if (e.code === 'Escape') closeGame();
      else if (e.code === 'Enter') { e.preventDefault(); startGame(); }
      return;
    }
    if (mode === 'over') {
      if (e.code === 'Escape') closeGame();
      else if (e.code === 'Enter') { e.preventDefault(); startGame(); }
      return;
    }
    if (mode === 'paused') {
      if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); togglePause(); }
      return;
    }
    if (MOVE_CODES.has(e.code)) {
      keys[e.code] = true;
      e.preventDefault();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys[e.code] = true;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      togglePause();
      return;
    }
    if (e.code === 'KeyM') {
      toggleMute();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyZ') castLaser();
    else if (e.code === 'KeyX') castBlast();
    else if (e.code === 'KeyC') castNova();
  });

  window.addEventListener('keyup', e => {
    if (MOVE_CODES.has(e.code)) keys[e.code] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys[e.code] = false;
  });

  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    touchBoost = false;
    resetPadInput();
    if (mode === 'playing') togglePause();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (mode === 'playing') togglePause();
    } else if (mode === 'playing' && !raf) {
      last = performance.now();
      startLoop();
    }
  });

  // Touch: drag to fly, buttons for the specials.
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || mode !== 'playing') return;
    const r = canvas.getBoundingClientRect();
    touchTarget = { x: e.clientX - r.left, y: e.clientY - r.top };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', e => {
    if (!touchTarget || e.pointerType !== 'touch' || mode !== 'playing') return;
    const r = canvas.getBoundingClientRect();
    touchTarget.x = e.clientX - r.left;
    touchTarget.y = e.clientY - r.top;
  });
  const endTouch = () => { touchTarget = null; };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  for (const btn of el.touchBtns) {
    const act = btn.dataset.act;
    const down = e => {
      e.preventDefault();
      btn.classList.add('is-down');
      if (act === 'boost') touchBoost = true;
      else if (act === 'z') castLaser();
      else if (act === 'x') castBlast();
      else if (act === 'c') castNova();
    };
    const up = () => {
      btn.classList.remove('is-down');
      if (act === 'boost') touchBoost = false;
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

  /* ---------- gamepad ---------- */
  // Standard mapping: left stick / D-pad fly, A or L1 laser, X or L2 blast,
  // Y nova, B or RB/RT boost, Start pause, Back exit, B backs out of menus.
  function padPressed(gp, i) {
    const b = gp.buttons && gp.buttons[i];
    if (!b) return false;
    return typeof b === 'object' ? b.pressed || b.value > 0.4 : b > 0.4;
  }

  function resetPadInput() {
    pad.active = false;
    pad.x = 0;
    pad.y = 0;
    pad.boost = false;
    pad.buttons = [];
  }

  function detectPads() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    padConnected = Array.prototype.some.call(list, gp => gp && gp.connected);
    updatePadNote();
  }

  function updatePadNote() {
    if (!el.padNote) return;
    el.padNote.hidden = !padConnected;
  }

  function startPadLoop() {
    if (pad.raf || !navigator.getGamepads) return;
    pad.raf = requestAnimationFrame(pollPad);
  }

  function stopPadLoop() {
    if (pad.raf) cancelAnimationFrame(pad.raf);
    pad.raf = 0;
    resetPadInput();
  }

  function pollPad() {
    pad.raf = requestAnimationFrame(pollPad);
    if (mode === 'closed') return;

    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].connected) { gp = list[i]; break; }
    }
    if (!gp) {
      if (pad.active) resetPadInput();
      if (padConnected) { padConnected = false; updatePadNote(); }
      return;
    }
    if (!padConnected) { padConnected = true; updatePadNote(); }
    pad.active = true;

    // left stick with deadzone, overridden by the D-pad
    let ax = gp.axes[0] || 0;
    let ay = gp.axes[1] || 0;
    const mag = Math.hypot(ax, ay);
    if (mag < PAD_DEADZONE) {
      ax = 0;
      ay = 0;
    } else {
      const gain = Math.min(1, (mag - PAD_DEADZONE) / (0.9 - PAD_DEADZONE));
      ax = (ax / mag) * gain;
      ay = (ay / mag) * gain;
    }
    if (padPressed(gp, 14)) ax = -1;
    if (padPressed(gp, 15)) ax = 1;
    if (padPressed(gp, 12)) ay = -1;
    if (padPressed(gp, 13)) ay = 1;
    pad.x = Math.abs(ax) > 0.001 ? ax : 0;
    pad.y = Math.abs(ay) > 0.001 ? ay : 0;
    // Shoulders boost on the right; B/Circle boosts on the pad too.
    pad.boost = padPressed(gp, 5) || padPressed(gp, 7) ||
      (mode === 'playing' && padPressed(gp, 1));

    const pressed = [];
    for (let i = 0; i < gp.buttons.length; i++) pressed[i] = padPressed(gp, i);
    const prev = pad.buttons;
    const hit = i => !!pressed[i] && !prev[i];
    pad.buttons = pressed;

    if (mode === 'menu' || mode === 'over') {
      if (hit(0) || hit(9)) startGame();
      else if (hit(1) || hit(8)) closeGame();
      return;
    }
    if (mode === 'paused') {
      if (hit(0) || hit(8) || hit(9)) togglePause();
      return;
    }
    if (mode === 'playing') {
      if (hit(9)) togglePause();
      else if (hit(0) || hit(4)) castLaser();
      else if (hit(2) || hit(6)) castBlast();
      else if (hit(3)) castNova();
    }
  }

  window.addEventListener('gamepadconnected', () => {
    padConnected = true;
    updatePadNote();
    if (mode !== 'closed') startPadLoop();
  });

  window.addEventListener('gamepaddisconnected', () => {
    detectPads();
    if (!padConnected) resetPadInput();
  });

  /* ---------- buttons ---------- */
  if (launchBtn) {
    launchBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      openGame();
    });
  }
  if (gameFab) {
    gameFab.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      openGame();
    });
  }
  if (heroPlayBtn) {
    heroPlayBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      openGame();
    });
  }
  el.startBtn.addEventListener('click', startGame);
  el.closeBtn.addEventListener('click', closeGame);
  el.resumeBtn.addEventListener('click', togglePause);
  el.pauseExit.addEventListener('click', closeGame);
  el.againBtn.addEventListener('click', startGame);
  el.overExit.addEventListener('click', closeGame);
  el.mute.addEventListener('click', toggleMute);
  el.pauseBtn.addEventListener('click', togglePause);
  el.exit.addEventListener('click', closeGame);

  window.addEventListener('resize', () => {
    if (mode !== 'closed') sizeCanvas();
  });

  el.mute.textContent = muted ? '∅' : '♪';
  el.mute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  updateBest();

  // The footer turret borrows the same synth voices, so site shots and game
  // shots share one audio engine and one mute preference.
  window.SpaceRunAudio = {
    shot() { ensureAudio(); sfx.shoot(); },
    blast() { ensureAudio(); sfx.blast(); },
    boom(big) { ensureAudio(); sfx.explode(!!big); },
    hit() { ensureAudio(); sfx.hit(); },
  };
})();
