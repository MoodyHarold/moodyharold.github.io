/* ============================================================
   Moody Harold — Portfolio
   One scroll handler · pausable orbits · playful extras
   ============================================================ */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  /* ---------- Helpers ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  let toastTimer;
  let lenis = null;
  function showToast(msg) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  /* ---------- Navbar hide/show + scroll-spy + progress + rocket (one handler) ---------- */
  const navbar = $('.navbar');
  const progressBar = $('.scroll-progress');
  const rocketTop = $('#rocketTop');
  const sections = $$('section');
  const navItems = $$('.nav-links a');
  const docEl = document.documentElement;

  let lastScroll = 0;
  let scrollTicking = false;

  function onScrollFrame() {
    const currentScroll = window.scrollY;
    const maxScroll = docEl.scrollHeight - window.innerHeight;

    // Sticky nav: it stays pinned on every device (no hide-on-scroll).
    navbar.classList.remove('hidden');

    const heroEl = document.getElementById('hero');
    const solidFrom = heroEl ? Math.max(80, heroEl.offsetHeight - navbar.offsetHeight) : 80;
    navbar.classList.toggle('solid', currentScroll > solidFrom);

    let current = '';
    sections.forEach(section => {
      if (currentScroll >= section.offsetTop - 120) current = section.id;
    });
    navItems.forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });

    if (progressBar) {
      progressBar.style.transform = `scaleX(${maxScroll > 0 ? currentScroll / maxScroll : 0})`;
    }
    if (rocketTop) {
      rocketTop.classList.toggle('show', currentScroll > 600);
    }

    lastScroll = currentScroll;
    scrollTicking = false;
  }

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });

  /* ---------- Hamburger menu ---------- */
  const hamburger = $('.hamburger');
  const navLinks = $('.nav-links');

  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('active');
    navLinks.classList.toggle('active');
  });

  $$('.nav-links a').forEach(link => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('active');
      navLinks.classList.remove('active');
    });
  });

  /* ---------- Reveal on scroll (staggered) ---------- */
  // Hide sections only after the observer is ready. If script.js fails to
  // load or IntersectionObserver is missing, the CSS keeps sections visible.
  const revealTargets = $$('.about-content, .projects-grid, .contact-content, .reveal');
  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    docEl.classList.add('reveal-ready');
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');

          entry.target.querySelectorAll('.stat-number').forEach(animateCounter);
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });

    revealTargets.forEach(el => revealObserver.observe(el));
  } else {
    revealTargets.forEach(el => el.classList.add('visible'));
  }

  /* ---------- Galaxy background ---------- */
  (function createGalaxyBackground() {
    const skills = $('#skills');
    if (!skills) return;
    const container = document.createElement('div');
    container.className = 'stars';

    // Fewer stars on phones, but the same sky.
    const starCount = isCoarsePointer ? 42 : 120;
    for (let i = 0; i < starCount; i++) {
      const star = document.createElement('div');
      star.className = 'star';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 100 + '%';
      star.style.width = star.style.height = (Math.random() * 2.5 + 1) + 'px';
      star.style.setProperty('--duration', (Math.random() * 3 + 2) + 's');
      star.style.animationDelay = Math.random() * 5 + 's';
      container.appendChild(star);
    }

    const systems = isCoarsePointer ? [] : [
      { left: 8, top: 12, size: 18, color: '#ffdd88', ringCount: 2 },
      { left: 85, top: 8, size: 14, color: '#88bbff', ringCount: 1 },
      { left: 92, top: 55, size: 20, color: '#ffaaff', ringCount: 2 },
      { left: 5, top: 78, size: 16, color: '#aaffcc', ringCount: 1 },
      { left: 20, top: 88, size: 12, color: '#ff9966', ringCount: 2 },
      { left: 75, top: 90, size: 15, color: '#ccddff', ringCount: 1 },
      { left: 12, top: 45, size: 10, color: '#ddffaa', ringCount: 1 },
      { left: 88, top: 30, size: 22, color: '#ffbb88', ringCount: 2 },
      { left: 50, top: 5, size: 13, color: '#aabbff', ringCount: 1 },
      { left: 45, top: 93, size: 11, color: '#ffccaa', ringCount: 2 },
    ];

    systems.forEach(sys => {
      const el = document.createElement('div');
      el.className = 'distant-system';
      el.style.left = sys.left + '%';
      el.style.top = sys.top + '%';
      el.style.width = sys.size + 'px';
      el.style.height = sys.size + 'px';
      el.style.animationDelay = (Math.random() * 8) + 's';

      const sun = document.createElement('div');
      sun.className = 'ds-sun';
      sun.style.background = sys.color;
      sun.style.boxShadow = `0 0 ${sys.size * 0.6}px ${sys.color}`;
      el.appendChild(sun);

      const ring1 = document.createElement('div');
      ring1.className = 'ds-ring';
      const r1Size = sys.size * 0.9;
      ring1.style.width = r1Size + 'px';
      ring1.style.height = r1Size + 'px';
      ring1.style.borderColor = sys.color;
      el.appendChild(ring1);

      if (sys.ringCount === 2) {
        const ring2 = document.createElement('div');
        ring2.className = 'ds-ring-2';
        const r2Size = sys.size * 0.6;
        ring2.style.width = r2Size + 'px';
        ring2.style.height = r2Size + 'px';
        ring2.style.borderColor = sys.color;
        el.appendChild(ring2);
      }

      container.appendChild(el);
    });

    skills.insertBefore(container, skills.firstChild);
  })();

  /* ---------- Solar system ---------- */
  const solarSystem = $('#solarSystem');
  const skillsData = [
    { name: 'HTML', icon: 'fab fa-html5', level: 90, color: '#e34f26', radius: 80, speed: 0.008 },
    { name: 'CSS', icon: 'fab fa-css3-alt', level: 85, color: '#1572b6', radius: 110, speed: 0.006 },
    { name: 'JavaScript', icon: 'fab fa-js', level: 75, color: '#f7df1e', radius: 140, speed: 0.005 },
         { name: 'Flutter', icon: 'flutter-logo', level: 75, color: '#02569b', radius: 170, speed: 0.004 },
    { name: 'Java', icon: 'fab fa-java', level: 70, color: '#007396', radius: 200, speed: 0.0035 },
    { name: 'SQL', icon: 'fas fa-database', level: 55, color: '#4479a1', radius: 230, speed: 0.003 },
    { name: 'Python', icon: 'fab fa-python', level: 50, color: '#3776ab', radius: 260, speed: 0.0025 },
    { name: 'Git', icon: 'fab fa-git-alt', level: 50, color: '#f05032', radius: 290, speed: 0.002 },
    { name: 'Data Structures', icon: 'fas fa-code', level: 50, color: '#6c63ff', radius: 320, speed: 0.0018 },
  ];

  const skillDescriptions = {
    'HTML': 'Building structured, semantic web pages with modern HTML5 standards.',
    'CSS': 'Crafting responsive, visually engaging layouts with CSS3 and animations.',
    'JavaScript': 'Adding interactivity and dynamic behavior to web applications.',
    'Flutter': 'Building cross-platform mobile apps with Dart and Flutter framework.',
    'Java': 'Developing robust applications with object-oriented Java programming.',
    'SQL': 'Querying and managing relational databases with SQL.',
    'Python': 'Scripting, automation, and backend development with Python.',
    'Git': 'Version control and collaborative development using Git.',
    'Data Structures': 'Understanding and implementing efficient data structures and algorithms.',
  };

  // Design-space metrics: everything computed at 680px, scaled to actual size.
  const DESIGN_SIZE = 680;

  // Scale factor from container width — CSS handles --orbit-scale for the rings,
  // JS uses the same number for planet positions.
  function getScaleFactor() {
    return solarSystem.clientWidth / DESIGN_SIZE;
  }

  const planets = [];

  skillsData.forEach((skill, i) => {
    const el = document.createElement('div');
    el.className = 'planet';
    el.dataset.skill = skill.name;
    el.dataset.icon = skill.icon;
    el.dataset.level = skill.level;
    el.dataset.color = skill.color;
    el.title = skill.name;
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${skill.name} — ${skill.level}% — open details`);
    const size = Math.max(28, 36 - i);
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    el.style.setProperty('--brand', skill.color);
    el.style.marginLeft = -(size / 2) + 'px';
    el.style.marginTop = -(size / 2) + 'px';
    const iconHtml = skill.icon === 'flutter-logo'
      ? `<svg viewBox="0 0 24 24" width="${size * 0.5}px" height="${size * 0.5}px" fill="${skill.color}" aria-hidden="true"><path d="M14.314 0L2.3 12 6.014 15.714 21.743 0zM14.314 11.143L8.13 17.328 14.314 23.514 21.743 23.514 15.543 17.328 21.743 11.143z"/></svg>`
      : `<i class="${skill.icon}" style="font-size:${size * 0.42}px;color:${skill.color}"></i>`;
    el.innerHTML = iconHtml;
    solarSystem.appendChild(el);

    planets.push({
      el,
      angle: (i / skillsData.length) * Math.PI * 2,
      ...skill,
      size,
    });
  });

  // Set --orbit-scale so CSS rings always match JS-computed planet orbits.
  function syncOrbitScale() {
    solarSystem.style.setProperty('--orbit-scale', getScaleFactor());
  }
  syncOrbitScale();
  window.addEventListener('resize', syncOrbitScale, { passive: true });

  /* Pause orbits when the section is off-screen or the tab is hidden */
  let orbitsRunning = false;
  let animId = null;

  function animatePlanets() {
    if (!orbitsRunning) { animId = null; return; }
    const scale = getScaleFactor();
    const c = { x: solarSystem.clientWidth / 2, y: solarSystem.clientWidth / 2 };
    planets.forEach(p => {
      p.angle += p.speed;
      const x = c.x + p.radius * Math.cos(p.angle) * scale;
      const y = c.y + p.radius * Math.sin(p.angle) * scale;
      p.el.style.left = x + 'px';
      p.el.style.top = y + 'px';
      p.el.style.zIndex = y < c.y ? 5 : 25;
    });
    animId = requestAnimationFrame(animatePlanets);
  }

  function startOrbits() {
    if (orbitsRunning || prefersReducedMotion) return;
    orbitsRunning = true;
    animId = requestAnimationFrame(animatePlanets);
  }

  function stopOrbits() {
    orbitsRunning = false;
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  if ('IntersectionObserver' in window) {
    const orbitObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => startOrbits());
      if (!entries.some(e => e.isIntersecting)) stopOrbits();
    }, { threshold: 0.05 });

    orbitObserver.observe(solarSystem);
  } else {
    startOrbits();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopOrbits();
    else {
      // restart only if the section is in view
      const rect = solarSystem.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) startOrbits();
    }
  });

  // Position planets once even if animations are disabled (reduced motion)
  function placePlanetsStatic() {
    const scale = getScaleFactor();
    const c = { x: solarSystem.clientWidth / 2, y: solarSystem.clientWidth / 2 };
    planets.forEach(p => {
      const x = c.x + p.radius * Math.cos(p.angle) * scale;
      const y = c.y + p.radius * Math.sin(p.angle) * scale;
      p.el.style.left = x + 'px';
      p.el.style.top = y + 'px';
    });
  }
  placePlanetsStatic();

  /* ---------- Skill popup ---------- */
  const popup = $('#skillPopup');
  const popupIcon = $('#popupIcon');
  const popupTitle = $('#popupTitle');
  const popupBarFill = $('#popupBarFill');
  const popupLevel = $('#popupLevel');
  const popupDesc = $('#popupDesc');
  let lastFocused = null;

  function openPopup(planet) {
    const skill = planet.dataset.skill;
    const icon = planet.dataset.icon;
    const level = parseInt(planet.dataset.level, 10);
    const color = planet.dataset.color;

    if (icon === 'flutter-logo') {
      popupIcon.className = '';
      popupIcon.innerHTML = '<svg viewBox="0 0 24 24" width="32px" height="32px" fill="#fff" aria-hidden="true"><path d="M14.314 0L2.3 12 6.014 15.714 21.743 0zM14.314 11.143L8.13 17.328 14.314 23.514 21.743 23.514 15.543 17.328 21.743 11.143z"/></svg>';
    } else {
      popupIcon.className = icon;
      popupIcon.innerHTML = '';
      popupIcon.style.color = '#fff';
    }
    $('.popup-icon-wrapper').style.setProperty('--popup-color', color);
    popupTitle.textContent = skill;
    popupLevel.textContent = level + '%';
    popupDesc.textContent = skillDescriptions[skill] || '';
    popupBarFill.style.width = '0%';
    popupBarFill.style.background = color;

    popup.classList.add('active');
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      popupBarFill.style.width = level + '%';
    });
  }

  function closePopup() {
    popup.classList.remove('active');
    document.body.style.overflow = '';
    if (lastFocused) {
      lastFocused.focus();
      lastFocused = null;
    }
  }

  planets.forEach(planet => {
    const el = planet.el;
    el.addEventListener('click', () => openPopup(el));

    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPopup(el);
      }
    });
  });

  $('.popup-close').addEventListener('click', closePopup);
  popup.addEventListener('click', e => {
    if (e.target === popup) closePopup();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && popup.classList.contains('active')) closePopup();
  });

  /* ---------- Skill list (readable companion to the orbit) ---------- */
  const skillListRoot = $('#skillList');
  if (skillListRoot) {
    const skillGroups = [
      { title: 'Frontend', items: ['HTML', 'CSS', 'JavaScript'] },
      { title: 'Mobile & backend', items: ['Flutter', 'Java'] },
      { title: 'Data & tooling', items: ['SQL', 'Python', 'Git', 'Data Structures'] },
    ];

    const skillNotes = {
      'HTML': 'Semantic, accessible markup',
      'CSS': 'Responsive layout and motion',
      'JavaScript': 'Interaction and app logic',
      'Flutter': 'Cross-platform mobile apps',
      'Java': 'Object-oriented systems',
      'SQL': 'Relational data modelling',
      'Python': 'Scripting and automation',
      'Git': 'Version control and workflow',
      'Data Structures': 'Algorithms and performance',
    };

    const levelWord = level => (level >= 85 ? 'Core' : level >= 70 ? 'Working' : 'Familiar');

    skillGroups.forEach(group => {
      const groupEl = document.createElement('div');
      groupEl.className = 'skill-group';

      const title = document.createElement('h3');
      title.className = 'skill-group-title';
      title.textContent = group.title;
      groupEl.appendChild(title);

      const list = document.createElement('ul');
      list.className = 'skill-items';

      group.items.forEach(name => {
        const skill = skillsData.find(s => s.name === name);
        if (!skill) return;

        const row = document.createElement('li');
        row.className = 'skill-row';
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.dataset.skill = skill.name;
        row.dataset.icon = skill.icon;
        row.dataset.level = skill.level;
        row.dataset.color = skill.color;
        row.setAttribute('aria-label', `${skill.name} — ${levelWord(skill.level)} — open details`);
        const markIcon = skill.icon === 'flutter-logo'
          ? `<svg viewBox="0 0 24 24" width="18px" height="18px" fill="${skill.color}" aria-hidden="true"><path d="M14.314 0L2.3 12 6.014 15.714 21.743 0zM14.314 11.143L8.13 17.328 14.314 23.514 21.743 23.514 15.543 17.328 21.743 11.143z"/></svg>`
          : `<i class="${skill.icon}"></i>`;
        row.innerHTML = `
          <span class="skill-mark" style="--mark:${skill.color}">${markIcon}</span>
          <span class="skill-body">
            <span class="skill-name">${skill.name}</span>
            <span class="skill-note">${skillNotes[skill.name] || ''}</span>
          </span>
          <span class="skill-tag">${levelWord(skill.level)}</span>`;

        const open = () => openPopup(row);
        row.addEventListener('click', open);
        row.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });

        list.appendChild(row);
      });

      groupEl.appendChild(list);
      skillListRoot.appendChild(groupEl);
    });
  }

  /* ---------- Counter animation ---------- */
  function animateCounter(element) {
    if (element.dataset.done) return;
    element.dataset.done = '1';
    let target = parseInt(element.dataset.target, 10);
    // Auto-counting years since a start year (e.g. 2024 -> current year).
    if (element.dataset.since) {
      const since = parseInt(element.dataset.since, 10);
      target = Math.max(1, new Date().getFullYear() - since);
    }
    const duration = 1500;
    const step = Math.ceil(target / (duration / 16));
    let current = 0;

    const timer = setInterval(() => {
      current += step;
      if (current >= target) {
        element.textContent = target + '+';
        clearInterval(timer);
      } else {
        element.textContent = current;
      }
    }, 16);
  }

  /* ---------- Hero parallax ---------- */
  const heroBg = $('.hero-bg');
  if (heroBg && !prefersReducedMotion) {
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (y < window.innerHeight) {
        heroBg.style.transform = `translateY(${y * 0.4}px) scale(1.05)`;
      }
    }, { passive: true });
  }

  /* ---------- Hero brush reveal (masked shot follows the cursor) ---------- */
  /* Disabled on touch/coarse pointers: pointermove fires during scroll and
     repaints the masked hero, causing jank on phones. */
  const heroSection = $('#hero');
  if (!isCoarsePointer && heroSection && $('.hero-bg', heroSection)) {
    const trackBrush = (e) => {
      const rect = heroSection.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      if (x < 0 || x > 100 || y < 0 || y > 100) return;
      heroSection.style.setProperty('--brush-x', x.toFixed(2) + '%');
      heroSection.style.setProperty('--brush-y', y.toFixed(2) + '%');
      heroSection.classList.add('brush-active');
    };

    const enterBrush = (e) => {
      heroSection.classList.add('brush-active');
      trackBrush(e);
    };

    heroSection.addEventListener('pointerenter', enterBrush);
    heroSection.addEventListener('pointermove', trackBrush, { passive: true });
    heroSection.addEventListener('pointerdown', enterBrush);
    heroSection.addEventListener('pointerleave', () => {
      heroSection.classList.remove('brush-active');
    });

    /* Brush size picker */
    const brushSizeButtons = $$('.brush-size-btn');
    brushSizeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        brushSizeButtons.forEach(other => {
          const isCurrent = other === btn;
          other.classList.toggle('is-active', isCurrent);
          other.setAttribute('aria-pressed', String(isCurrent));
        });
        heroSection.style.setProperty('--brush-r', `${btn.dataset.brushSize}px`);
      });
    });
  }

  /* ---------- Rocket back-to-top ---------- */
  if (rocketTop) {
    rocketTop.addEventListener('click', () => {
      rocketTop.classList.add('launched');
      if (lenis) lenis.scrollTo(0, { duration: prefersReducedMotion ? 0 : 1.1 });
      else window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      setTimeout(() => rocketTop.classList.remove('launched'), 800);
    });
  }

  /* ---------- Confetti ---------- */
  const CONFETTI_COLORS = ['#6c63ff', '#ff6b6b', '#a855f7', '#ffd700', '#4ade80', '#38bdf8'];

  function confettiBurst(count = 90) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti';
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      piece.style.animationDuration = (Math.random() * 2 + 2.2) + 's';
      piece.style.animationDelay = (Math.random() * 0.4) + 's';
      if (Math.random() > 0.5) {
        piece.style.borderRadius = '50%';
        piece.style.width = '8px';
        piece.style.height = '8px';
      }
      piece.addEventListener('animationend', () => piece.remove());
      document.body.appendChild(piece);
    }
  }

  /* ---------- Contact form → WhatsApp ---------- */
  const WHATSAPP_NUMBER = '255674499424';

  $('.contact-form').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    const name = $('#cfName').value.trim();
    const email = $('#cfEmail').value.trim();
    const message = $('#cfMessage').value.trim();

    const text =
      `Hello Moody! 👋\n\n` +
      `*Name:* ${name}\n` +
      `*Email:* ${email}\n\n` +
      `${message}`;

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener');

    confettiBurst(60);
    showToast('Opening WhatsApp… 🚀');
    form.reset();
  });

  /* ---------- Coming-soon social links ---------- */
  $$('.coming-soon').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const network = link.getAttribute('aria-label').replace(' \(coming soon\)', '');
      showToast(`${network} coming soon! 🕐`);
    });
  });

  /* ---------- Ongoing project links ---------- */
  $$('.ongoing-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      showToast('🚧 This project is still ongoing — links coming soon!');
    });
  });

  /* ---------- Konami-lite: type "hire" anywhere ---------- */
  let typedBuf = '';
  document.addEventListener('keydown', e => {
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      typedBuf = (typedBuf + e.key.toLowerCase()).slice(-4);
      if (typedBuf === 'hire') {
        confettiBurst(160);
        showToast('💼 Great choice! Scroll to the contact form 😄');
        if (lenis) lenis.scrollTo('#contact', { offset: -80, duration: prefersReducedMotion ? 0 : 1.1 });
        else $('#contact').scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        typedBuf = '';
      }
    }
  });

  /* ---------- Live site preview (sites that allow embedding) ---------- */
  const liveModal = $('#liveModal');

  if (liveModal) {
    const liveFrame = $('#liveFrame');
    const liveSnapshot = $('#liveSnapshot');
    const liveNote = $('#liveNote');
    const liveBadge = $('#liveBadge');
    const liveFrameWrap = $('.live-frame-wrap', liveModal);
    const liveUrlLabel = $('#liveModalUrl');
    const liveOpenLink = $('#liveModalOpen');
    const liveClose = $('.live-modal-close', liveModal);
    const sizeButtons = $$('.live-size', liveModal);
    const liveNoteDefault = liveNote.textContent;
    let liveTrigger = null;

    const setSize = size => {
      sizeButtons.forEach(b => b.classList.toggle('is-active', b.dataset.size === size));
      if (liveFrameWrap) liveFrameWrap.dataset.size = size;
    };

    const openLivePreview = trigger => {
      const url = trigger.dataset.liveUrl;
      if (!url) return;
      const isSnapshot = trigger.dataset.previewMode === 'snapshot';

      liveTrigger = trigger;
      liveUrlLabel.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      liveOpenLink.href = url;
      setSize('desktop');
      if (liveFrameWrap) liveFrameWrap.scrollTop = 0;

      if (isSnapshot) {
        // These sites send X-Frame-Options / frame-ancestors, so the hero is shown as captured.
        liveFrame.src = 'about:blank';
        liveFrame.hidden = true;
        liveSnapshot.src = trigger.dataset.snapshot || '';
        liveSnapshot.hidden = false;
        liveBadge.hidden = false;
        liveNote.textContent = 'Snapshot — this site blocks live embedding (X-Frame-Options), so a captured view of its homepage is shown here. Open it in a new tab for the real site.';
      } else {
        liveSnapshot.hidden = true;
        liveSnapshot.removeAttribute('src');
        liveBadge.hidden = true;
        liveFrame.hidden = false;
        liveFrame.src = url;
        liveNote.textContent = liveNoteDefault;
      }

      liveModal.hidden = false;
      document.body.style.overflow = 'hidden';
      liveClose.focus();
    };

    const closeLivePreview = () => {
      if (liveModal.hidden) return;
      liveModal.hidden = true;
      liveBadge.hidden = true;
      liveFrame.src = 'about:blank';
      liveSnapshot.removeAttribute('src');
      document.body.style.overflow = '';
      if (liveTrigger) {
        liveTrigger.focus();
        liveTrigger = null;
      }
    };

    $$('.live-view-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        openLivePreview(btn);
      });
    });

    liveClose.addEventListener('click', closeLivePreview);
    liveModal.addEventListener('click', e => {
      if (e.target === liveModal) closeLivePreview();
    });
    sizeButtons.forEach(btn => {
      btn.addEventListener('click', () => setSize(btn.dataset.size));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeLivePreview();
    });
  }

  /* ---------- Cursor spotlight, magnetic buttons, card tilt ---------- */
  const spotlight = $('#cursorSpotlight');

  // Spotlight follows a fine pointer with a soft lag.
  if (spotlight && !prefersReducedMotion && !isCoarsePointer) {
    let sx = window.innerWidth / 2;
    let sy = window.innerHeight / 2;
    let tx = sx;
    let ty = sy;
    let running = false;
    let activated = false;

    const renderSpot = () => {
      sx += (tx - sx) * 0.18;
      sy += (ty - sy) * 0.18;
      spotlight.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
      if (Math.abs(tx - sx) > 0.4 || Math.abs(ty - sy) > 0.4) {
        requestAnimationFrame(renderSpot);
      } else {
        running = false;
      }
    };

    window.addEventListener('pointermove', e => {
      tx = e.clientX;
      ty = e.clientY;
      if (!activated) {
        activated = true;
        spotlight.classList.add('is-active');
      }
      if (!running) {
        running = true;
        requestAnimationFrame(renderSpot);
      }
    }, { passive: true });
  }

  // Magnetic buttons lean toward the cursor.
  if (!prefersReducedMotion && !isCoarsePointer) {
    $$('.btn, .btn-small, .social-link, .nav-logo').forEach(el => {
      const pull = el.classList.contains('social-link') || el.classList.contains('nav-logo') ? 5 : 10;
      const move = e => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${dx / pull}px, ${dy / pull}px)`;
      };
      const reset = () => { el.style.transform = ''; };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', reset);
      el.addEventListener('blur', reset);
    });
  }

  // Project cards tilt in 3D — pointer on desktop, press on touch.
  $$('.project-card').forEach(card => {
    if (prefersReducedMotion) return;
    const max = 7;

    const tiltTo = (clientX, clientY) => {
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = Math.min(Math.max((clientX - r.left) / r.width, 0), 1);
      const py = Math.min(Math.max((clientY - r.top) / r.height, 0), 1);
      const rx = (0.5 - py) * max * 2;
      const ry = (px - 0.5) * max * 2;
      card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      card.classList.add('is-tilting');
      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
    };

    const resetTilt = () => {
      card.classList.remove('is-tilting');
      card.style.transform = '';
    };

    card.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      tiltTo(e.clientX, e.clientY);
    });
    card.addEventListener('pointerleave', e => {
      if (e.pointerType === 'touch') return;
      resetTilt();
    });

    card.addEventListener('touchstart', e => {
      const t = e.touches[0];
      if (t) tiltTo(t.clientX, t.clientY);
    }, { passive: true });
    card.addEventListener('touchend', resetTilt, { passive: true });
    card.addEventListener('touchcancel', resetTilt, { passive: true });
  });

  /* ---------- Custom cursor: one personality per section ---------- */
  const siteCursor = $('#heroCursor');
  const footerEl = document.getElementById('siteFooter');
  const turretBtn = document.getElementById('footerTurret');
  const turretBarrel = turretBtn ? $('.turret-barrel', turretBtn) : null;
  const turretHint = document.getElementById('turretLabel');
  const turretText = document.getElementById('turretText');
  let aiming = false;

  if (siteCursor && window.matchMedia('(pointer: fine)').matches) {
    document.body.classList.add('has-custom-cursor');
    const cursorDot = $('.hero-cursor-dot', siteCursor);
    const cursorRing = $('.hero-cursor-ring', siteCursor);
    const cursorLabel = $('.hero-cursor-label', siteCursor);
    const navEl = $('.navbar');
    let cx = -200;
    let cy = -200;
    let rx = -200;
    let ry = -200;
    let ringRaf = null;

    const renderRing = () => {
      const lag = siteCursor.dataset.mode === 'aim' ? 0.55 : (prefersReducedMotion ? 1 : 0.2);
      rx += (cx - rx) * lag;
      ry += (cy - ry) * lag;
      cursorRing.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      if (Math.abs(cx - rx) > 0.3 || Math.abs(cy - ry) > 0.3) {
        ringRaf = requestAnimationFrame(renderRing);
      } else {
        ringRaf = null;
      }
    };

    const modeFor = el => {
      if (!el || !el.closest) return '';
      const area = el.closest('#hero, #about, #skills, #projects, #experience, #contact, #siteFooter');
      if (!area) return '';
      if (area.id === 'siteFooter') return aiming ? 'aim' : 'footer';
      return area.id;
    };

    const modeLabels = {
      about: 'About',
      skills: 'Tools',
      projects: 'View',
      experience: 'Journey',
      contact: 'Say hi',
    };

    const moveCursor = e => {
      const navBottom = navEl ? navEl.getBoundingClientRect().bottom : 0;
      const target = e.target;
      const isForm = target && target.closest && target.closest('input, textarea, select');
      const mode = !isForm && e.clientY > navBottom ? modeFor(target) : '';
      if (!mode) {
        siteCursor.classList.remove('is-visible');
        return;
      }
      siteCursor.classList.add('is-visible');
      siteCursor.dataset.mode = mode;
      if (cursorLabel) cursorLabel.textContent = modeLabels[mode] || '';
      cx = e.clientX;
      cy = e.clientY;
      cursorDot.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
      if (!ringRaf) ringRaf = requestAnimationFrame(renderRing);
      const interactive = mode !== 'aim' && target && target.closest &&
        target.closest('a, button, .brush-control');
      siteCursor.classList.toggle('is-hover', !!interactive);
    };

    window.addEventListener('pointermove', moveCursor, { passive: true });
    window.addEventListener('pointerdown', moveCursor, { passive: true });
    document.addEventListener('mouseleave', () => siteCursor.classList.remove('is-visible'));

    document.addEventListener('turret-aim', () => {
      if (siteCursor.classList.contains('is-visible')) {
        siteCursor.dataset.mode = aiming ? 'aim' : 'footer';
        if (cursorLabel) cursorLabel.textContent = '';
      }
    });
  }

  /* ---------- Footer turret: aim and fire ---------- */
  if (turretBtn && footerEl) {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    let aimFrame = false;
    let lastAim = null;

    const aimAt = (clientX, clientY) => {
      if (!turretBarrel) return;
      const r = turretBtn.getBoundingClientRect();
      const pivotX = r.left + r.width / 2;
      const pivotY = r.top + r.height * 0.66;
      const angle = Math.atan2(clientY - pivotY, clientX - pivotX);
      turretBarrel.style.transform = `rotate(${(angle + Math.PI / 2).toFixed(3)}rad)`;
    };

    /* Power blast: heavy damage, recharges over 20 seconds. */
    const POWER_COOLDOWN = 20000;
    let powerReadyAt = 0;
    let cooldownRaf = null;
    let lastCooldownSec = -1;

    const setCharge = ratio => {
      if (!turretHint) return;
      turretHint.style.setProperty('--charge', `${Math.round(ratio * 100)}%`);
    };

    const updateHint = () => {
      if (!turretText) return;
      if (!aiming) {
        turretText.textContent = 'Click to play';
        return;
      }
      const now = performance.now();
      if (now < powerReadyAt) {
        turretText.textContent = `Blast ${Math.max(0, Math.ceil((powerReadyAt - now) / 1000))}s`;
      } else {
        turretText.textContent = finePointer ? 'L fire · R blast' : 'Tap fire · hold blast';
      }
    };

    const startCooldown = () => {
      powerReadyAt = performance.now() + POWER_COOLDOWN;
      footerEl.classList.add('is-cooling');
      lastCooldownSec = -1;
      setCharge(0);
      updateHint();
      if (cooldownRaf) cancelAnimationFrame(cooldownRaf);
      const tick = now => {
        const remain = powerReadyAt - now;
        const ratio = Math.min(1, Math.max(0, 1 - remain / POWER_COOLDOWN));
        setCharge(ratio);
        const secs = Math.max(0, Math.ceil(remain / 1000));
        if (secs !== lastCooldownSec) {
          lastCooldownSec = secs;
          updateHint();
        }
        if (remain > 0) {
          cooldownRaf = requestAnimationFrame(tick);
        } else {
          cooldownRaf = null;
          footerEl.classList.remove('is-cooling');
          setCharge(1);
          updateHint();
        }
      };
      cooldownRaf = requestAnimationFrame(tick);
    };

    footerEl.addEventListener('pointermove', e => {
      if (!aiming) return;
      lastAim = { x: e.clientX, y: e.clientY };
      if (aimFrame) return;
      aimFrame = true;
      requestAnimationFrame(() => {
        aimFrame = false;
        if (aiming && lastAim) aimAt(lastAim.x, lastAim.y);
      });
    }, { passive: true });

    const setAiming = value => {
      aiming = value;
      footerEl.classList.toggle('is-aiming', aiming);
      turretBtn.setAttribute('aria-pressed', aiming ? 'true' : 'false');
      updateHint();
      // While aiming, the hover brush is off — only shots damage the name.
      if (window.FooterSignature && window.FooterSignature.setArmed) {
        window.FooterSignature.setArmed(aiming);
      }
      document.dispatchEvent(new CustomEvent('turret-aim'));
    };

    const resetAim = () => {
      setAiming(false);
      if (turretBarrel) turretBarrel.style.transform = 'rotate(0rad)';
    };

    turretBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (aiming) resetAim();
      else setAiming(true);
    });

    const fire = (clientX, clientY, power = false) => {
      if (power && performance.now() < powerReadyAt) {
        if (turretHint) {
          turretHint.classList.remove('is-denied');
          void turretHint.offsetWidth;
          turretHint.classList.add('is-denied');
          setTimeout(() => turretHint.classList.remove('is-denied'), 320);
        }
        updateHint();
        return;
      }

      aimAt(clientX, clientY);
      if (prefersReducedMotion) return;

      // Turret audio lives in the game's synth engine; the click is the gesture.
      const audio = window.SpaceRunAudio;
      if (audio) {
        if (power) audio.blast();
        else audio.shot();
      }

      if (power) startCooldown();

      const r = turretBtn.getBoundingClientRect();
      const pivotX = r.left + r.width / 2;
      const pivotY = r.top + r.height * 0.66;
      const angle = Math.atan2(clientY - pivotY, clientX - pivotX);
      const dist = Math.hypot(clientX - pivotX, clientY - pivotY);
      const reach = Math.max(28, r.height * (power ? 0.58 : 0.5));
      const mx = pivotX + Math.cos(angle) * reach;
      const my = pivotY + Math.sin(angle) * reach;
      const powerClass = power ? ' is-power' : '';
      const flight = power ? 0.28 : 0.2;

      // Recoil
      footerEl.classList.remove('is-firing', 'is-power-firing');
      void footerEl.offsetWidth;
      footerEl.classList.add(power ? 'is-power-firing' : 'is-firing');
      setTimeout(() => footerEl.classList.remove('is-firing', 'is-power-firing'), power ? 420 : 220);

      // Muzzle flash
      const flash = document.createElement('span');
      flash.className = 'turret-flash' + powerClass;
      flash.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      flash.style.rotate = `${angle + Math.PI / 2}rad`;
      document.body.appendChild(flash);
      setTimeout(() => flash.remove(), power ? 280 : 220);

      // Tracer beam
      const tracer = document.createElement('span');
      tracer.className = 'turret-tracer' + powerClass;
      tracer.style.width = `${Math.max(20, dist)}px`;
      tracer.style.transform = `translate(${mx}px, ${my}px) rotate(${angle}rad)`;
      document.body.appendChild(tracer);
      setTimeout(() => tracer.remove(), power ? 300 : 240);

      // Bullet
      const shot = document.createElement('span');
      shot.className = 'turret-shot' + powerClass;
      shot.style.rotate = `${angle}rad`;
      shot.style.transitionDuration = `${flight}s`;
      shot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      document.body.appendChild(shot);
      void shot.offsetWidth;
      shot.style.transform = `translate(${clientX}px, ${clientY}px) translate(-50%, -50%)`;

      if (power) {
        const screen = document.createElement('span');
        screen.className = 'turret-screen-flash';
        screen.style.setProperty('--fx', `${(clientX / window.innerWidth) * 100}%`);
        screen.style.setProperty('--fy', `${(clientY / window.innerHeight) * 100}%`);
        document.body.appendChild(screen);
        setTimeout(() => screen.remove(), 400);
      }

      let landed = false;
      const impact = () => {
        if (landed) return;
        landed = true;
        shot.remove();
        if (window.FooterSignature && window.FooterSignature.fireAt) {
          window.FooterSignature.fireAt(clientX, clientY, power);
        }
        if (window.SpaceRunAudio) {
          if (power) window.SpaceRunAudio.boom(true);
          else window.SpaceRunAudio.hit();
        }

        const blast = document.createElement('span');
        blast.className = 'turret-impact' + powerClass;
        blast.style.transform = `translate(${clientX}px, ${clientY}px) translate(-50%, -50%)`;
        document.body.appendChild(blast);
        setTimeout(() => blast.remove(), power ? 800 : 540);

        // Metal sparks flying from the impact.
        const sparkCount = power ? 14 : 6;
        for (let i = 0; i < sparkCount; i++) {
          const spark = document.createElement('span');
          spark.className = 'turret-spark';
          spark.style.transform = `translate(${clientX}px, ${clientY}px) translate(-50%, -50%)`;
          document.body.appendChild(spark);
          const a = Math.random() * Math.PI * 2;
          const d = (power ? 40 : 26) + Math.random() * (power ? 110 : 54);
          requestAnimationFrame(() => {
            spark.style.transform = `translate(${clientX + Math.cos(a) * d}px, ${clientY + Math.sin(a) * d}px) translate(-50%, -50%) scale(0.2)`;
            spark.style.opacity = '0';
          });
          setTimeout(() => spark.remove(), 480);
        }
      };
      shot.addEventListener('transitionend', impact, { once: true });
      setTimeout(impact, power ? 340 : 260);
    };

    footerEl.addEventListener('contextmenu', e => {
      if (!aiming) return;
      e.preventDefault();
      fire(e.clientX, e.clientY, true);
    });

    footerEl.addEventListener('click', e => {
      if (!aiming) return;
      if (e.target.closest && e.target.closest('#footerTurret, #launchGame')) return;
      e.preventDefault();
      if (performance.now() - touchPowerAt < 700) return;
      fire(e.clientX, e.clientY, false);
    });

    // Touch devices have no right button: hold to charge the power blast.
    let touchPressTimer = null;
    let touchStart = null;
    let touchPowerAt = 0;

    footerEl.addEventListener('pointerdown', e => {
      if (!aiming || e.pointerType !== 'touch') return;
      if (e.target.closest && e.target.closest('#footerTurret')) return;
      if (performance.now() < powerReadyAt) return;
      touchStart = { x: e.clientX, y: e.clientY };
      clearTimeout(touchPressTimer);
      touchPressTimer = setTimeout(() => {
        touchPressTimer = null;
        touchPowerAt = performance.now();
        fire(touchStart.x, touchStart.y, true);
      }, 500);
    }, { passive: true });

    footerEl.addEventListener('pointermove', e => {
      if (!touchPressTimer || !touchStart) return;
      if (Math.hypot(e.clientX - touchStart.x, e.clientY - touchStart.y) > 12) {
        clearTimeout(touchPressTimer);
        touchPressTimer = null;
      }
    }, { passive: true });

    const endTouchPress = () => {
      clearTimeout(touchPressTimer);
      touchPressTimer = null;
    };
    footerEl.addEventListener('pointerup', endTouchPress, { passive: true });
    footerEl.addEventListener('pointercancel', endTouchPress, { passive: true });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && aiming) resetAim();
    });

    setCharge(1);
    updateHint();

    if (prefersReducedMotion) {
      turretBtn.hidden = true;
    }
  }

  /* ---------- Smooth scroll (Lenis) on desktop wheel; native touch on phones ---------- */
  if (typeof Lenis !== 'undefined' && !prefersReducedMotion) {
    try {
      lenis = new Lenis({
        duration: 1.15,
        easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 1,
        // Keep touch scrolling native. Lenis syncTouch is unstable on iOS
        // and replaces Safari's momentum with a short, heavy glide.
        syncTouch: false,
        touchMultiplier: 1,
      });
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);

      // Keep anchor jumps smooth and in sync with Lenis.
      $$('a[href^="#"]').forEach(link => {
        link.addEventListener('click', e => {
          const id = link.getAttribute('href');
          if (!id || id === '#') return;
          const target = document.querySelector(id);
          if (!target) return;
          e.preventDefault();
          lenis.scrollTo(target, { offset: -80, duration: 1.1 });
        });
      });
    } catch (e) {
      // Fall back to native smooth scroll.
    }
  }

  // Scroll control for full-screen modes (Space Run freezes the page).
  window.MHScroll = {
    stop: () => { if (lenis) lenis.stop(); },
    start: () => { if (lenis) lenis.start(); },
    resize: () => { if (lenis) lenis.resize(); },
  };

  /* ---------- Pause the TopoField loop when off-screen ---------- */
  const topoFrame = document.querySelector('#projects iframe');
  if (topoFrame && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        try {
          if (entry.isIntersecting) topoFrame.contentWindow.postMessage({ type: 'topo-resume' }, '*');
          else topoFrame.contentWindow.postMessage({ type: 'topo-pause' }, '*');
        } catch (e) { /* cross-origin guard */ }
      });
    }, { threshold: 0.05 });
    io.observe(document.getElementById('projects'));
  }

  /* ---------- Certificate viewer ---------- */
  const certModal = $('#certModal');
  if (certModal) {
    const certClose = $('.cert-modal-close', certModal);
    const certImage = $('#certImage');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hideTimer = null;

    const openCert = trigger => {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      const src = (trigger && trigger.dataset && trigger.dataset.cert) || 'images/certificate.jpg';
      if (certImage) certImage.src = src;
      certModal.hidden = false;
      // Force a reflow so the entrance transition runs.
      void certModal.offsetWidth;
      requestAnimationFrame(() => certModal.classList.add('is-open'));
      document.body.style.overflow = 'hidden';
      if (certClose) certClose.focus();
    };
    const closeCert = () => {
      if (certModal.hidden) return;
      certModal.classList.remove('is-open');
      document.body.style.overflow = '';
      if (hideTimer) clearTimeout(hideTimer);
      const delay = reducedMotion ? 0 : 450;
      hideTimer = window.setTimeout(() => {
        if (!certModal.classList.contains('is-open')) certModal.hidden = true;
        hideTimer = null;
      }, delay);
    };
    $$('.cert-view-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        openCert(btn);
      });
    });
    if (certClose) certClose.addEventListener('click', closeCert);
    // Deterrents against saving/copying the certificate image.
    const blockEvent = e => { e.preventDefault(); return false; };
    [certModal, certImage, $('#certBody')].forEach(el => {
      if (el) el.addEventListener('contextmenu', blockEvent);
    });
    if (certImage) {
      certImage.addEventListener('dragstart', blockEvent);
      certImage.addEventListener('copy', blockEvent);
      certImage.addEventListener('mousedown', e => { if (e.button === 2) blockEvent(e); });
    }
    document.addEventListener('copy', e => {
      if (!certModal.hidden && certModal.contains(e.target)) blockEvent(e);
    });
    certModal.addEventListener('click', e => {
      if (e.target === certModal) closeCert();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !certModal.hidden) closeCert();
    });
  }
})();
