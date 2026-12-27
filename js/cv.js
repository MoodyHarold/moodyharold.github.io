/* ============================================================
   Moody Harold — one-click CV download
   Builds a clean, text-based A4 PDF with jsPDF (loaded on demand).
   ============================================================ */

(() => {
  'use strict';

  const JSPDF_SRC = 'js/vendor/jspdf.umd.min.js?v=1';
  const JSZIP_SRC = 'js/vendor/jszip.min.js?v=1';
  // SHA-256 hash of the CV access token. Change this to change the token.
  const CV_TOKEN_HASH = '916b9151868a6a7de02006ae0371e9dcbf03923ed37331b50c066bebceb04b34';
  const UNLOCK_KEY = 'mh-cv-unlock-v1';
  const CERT_PATH = 'images/certificate.jpg';
  const TRANSCRIPT_PATH = 'images/transcript.jpg';

  let jsPdfPromise = null;
  let jsZipPromise = null;

  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) {
      return Promise.resolve(window.jspdf.jsPDF);
    }
    if (jsPdfPromise) return jsPdfPromise;

    jsPdfPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = JSPDF_SRC;
      script.async = true;
      script.onload = () => {
        if (window.jspdf && window.jspdf.jsPDF) resolve(window.jspdf.jsPDF);
        else reject(new Error('jsPDF did not load.'));
      };
      script.onerror = () => reject(new Error('jsPDF failed to load.'));
      document.head.appendChild(script);
    }).catch(error => {
      jsPdfPromise = null;
      throw error;
    });

    return jsPdfPromise;
  }

  function loadJsZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (jsZipPromise) return jsZipPromise;

    jsZipPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = JSZIP_SRC;
      script.async = true;
      script.onload = () => {
        if (window.JSZip) resolve(window.JSZip);
        else reject(new Error('JSZip did not load.'));
      };
      script.onerror = () => reject(new Error('JSZip failed to load.'));
      document.head.appendChild(script);
    }).catch(error => {
      jsZipPromise = null;
      throw error;
    });

    return jsZipPromise;
  }

  function normalizeToken(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  async function sha256Hex(text) {
    if (!window.crypto || !window.crypto.subtle) {
      const error = new Error('Secure crypto is not available.');
      error.userMessage = 'Open the site over HTTPS to unlock the CV.';
      throw error;
    }
    const data = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)]
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function fetchBinary(path) {
    let response;
    try {
      response = await fetch(path, { cache: 'force-cache' });
    } catch (error) {
      response = null;
    }
    if (!response || !response.ok) {
      const error = new Error('Missing file: ' + path);
      error.userMessage = 'The file ' + path + ' is missing. Add it, then try again.';
      throw error;
    }
    return response.arrayBuffer();
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  const CV_SHARED = {
    name: 'Moody Harold Mndewa',
    location: 'Moshi, Kilimanjaro, Tanzania',
    email: 'moodharold@gmail.com',
    phone: '+255 616 569 905',
    phoneLink: 'tel:+255616569905',
    github: 'github.com/MoodyHarold',
    githubLink: 'https://github.com/MoodyHarold',
    site: 'moodyharold.github.io',
    siteLink: 'https://moodyharold.github.io/',
    projects: [
      {
        title: 'Team Raha — Kilimanjaro Treks',
        url: 'https://teamrahakilimanjaro.com/',
        stack: 'PHP · MySQL · Tailwind CSS · SEO · Admin panel',
        desc: 'Live booking website for a Moshi-based Kilimanjaro trekking operator, with route and safari pages, a booking system, a blog, SEO structured data and a full admin dashboard.',
      },
      {
        title: 'Tamega Safaris & 4x4 Rentals',
        url: 'https://tamegasafari.com/',
        stack: 'PHP · MySQL · Tailwind CSS · Admin panel',
        desc: 'Live safari tour and 4x4 Land Cruiser rental platform for a Moshi-based operator, with tour and fleet pages, MySQL-backed content, JSON fallback storage and an admin panel.',
      },
      {
        title: 'JOREHA Homes — Serviced Apartments',
        url: 'https://jorehahomes.com/',
        stack: 'Web app · Booking system · Payments · SEO',
        desc: 'Live direct-booking website for a serviced apartment residence in Dodoma, with live availability search, reservation requests, guest booking lookup and mobile-money payment confirmation.',
      },
      {
        title: 'Portfolio Website',
        url: 'https://moodyharold.github.io/',
        stack: 'HTML · CSS · JavaScript',
        desc: 'Modern, responsive personal portfolio with interactive animations, a WebGL nebula and a built-in browser game.',
      },
    ],
    education: {
      title: 'Degree in Computer Science',
      institution: 'Jordan University College (JUCo)',
      date: '2023 — 2026',
      desc: 'Three-year degree programme, focused on software engineering, algorithms and system design. Completed in 2026.',
    },
  };

  const CV_VARIANTS = {
    'web-developer': {
      key: 'web-developer',
      label: 'Web Developer',
      role: 'Web Developer',
      file: 'Moody-Harold-CV-Web-Developer.pdf',
      profile: 'Web developer who builds booking systems, business websites and web apps for real clients. Core skills: PHP, MySQL, HTML, CSS and JavaScript. I take projects from the first line of code to a live site with real users. I also work with Flutter, Java, Python and Git. Open to full-time web developer roles.',
      availability: 'Available for full-time web developer roles.',
      experience: {
        title: 'Freelance Web Developer',
        date: '2025 — Present',
        place: 'Freelance · Tanzania',
        bullets: [
          'Build and ship booking systems, business websites and web apps with PHP, MySQL, HTML, CSS and JavaScript.',
          'Take each project from the first line of code to a live site with real users.',
          'Work across the frontend, backend, databases and admin dashboards.',
        ],
      },
      skills: [
        ['Core', 'PHP, MySQL, HTML, CSS, JavaScript'],
        ['Additional', 'Flutter, Java, Python, Git, Tailwind CSS'],
        ['Tools', 'GitHub, SEO, admin panels'],
        ['Foundations', 'Data structures, algorithms, system design'],
      ],
    },
    'full-stack': {
      key: 'full-stack',
      label: 'Full-Stack Developer',
      role: 'Full-Stack Developer',
      file: 'Moody-Harold-CV-Full-Stack.pdf',
      profile: 'Full-stack developer who builds booking systems, business websites and web apps for real clients. I take projects from the first line of code to a live site with real users. Computer Science graduate with a focus on software engineering, algorithms and system design. Open to full-time software engineering roles.',
      availability: 'Available for full-time software engineering roles.',
      experience: {
        title: 'Freelance Full-Stack Developer',
        date: '2025 — Present',
        place: 'Freelance · Tanzania',
        bullets: [
          'Build and ship booking systems, business websites and web apps for small businesses and travel operators.',
          'Take each project from the first line of code to a live site with real users.',
          'Work across the frontend, backend and databases, including admin dashboards.',
        ],
      },
      skills: [
        ['Frontend', 'HTML, CSS, JavaScript, Tailwind CSS, Flutter'],
        ['Backend', 'PHP, Python, Java, SQL, MySQL'],
        ['Tools', 'Git, GitHub, SEO'],
        ['Foundations', 'Data structures, algorithms, system design'],
      ],
    },
  };

  const CV_VARIANT_ORDER = ['web-developer', 'full-stack'];
  const DEFAULT_VARIANT = 'web-developer';

  function getCvVariant(key) {
    const variant = CV_VARIANTS[key] || CV_VARIANTS[DEFAULT_VARIANT];
    return Object.assign({}, CV_SHARED, variant, { variantKey: variant.key });
  }

  function buildCvPdf(jsPDF, variantKey) {
    const CV = getCvVariant(variantKey);
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });

    const PAGE_W = 210;
    const M = 18;
    const CW = PAGE_W - M * 2;
    const INK = [17, 24, 39];
    const BODY = [55, 65, 81];
    const MUTED = [100, 116, 139];
    const ACCENT = [79, 70, 229];
    const RULE = [209, 213, 219];

    doc.setProperties({
      title: `${CV.name} — ${CV.role} CV`,
      author: CV.name,
      subject: `${CV.role} CV`,
      keywords: `${CV.name}, ${CV.role}, PHP, MySQL, HTML, CSS, JavaScript, Flutter, Tanzania`,
      creator: 'moodyharold.github.io',
    });

    // Accent bar at the top of the page.
    doc.setFillColor(...ACCENT);
    doc.rect(0, 0, PAGE_W, 3.5, 'F');

    // ---------- Header ----------
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(23);
    doc.setTextColor(...INK);
    doc.text(CV.name, M, 20);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...ACCENT);
    doc.text(CV.role, M, 27.4);

    function drawParts(parts, x, y, size) {
      let cursor = x;
      parts.forEach((part, index) => {
        doc.setFont('helvetica', part.bold ? 'bold' : 'normal');
        doc.setFontSize(part.size || size);
        doc.setTextColor(...(part.color || MUTED));
        if (part.link) doc.textWithLink(part.text, cursor, y, { url: part.link });
        else doc.text(part.text, cursor, y);
        cursor += doc.getTextWidth(part.text);
        if (index < parts.length - 1) cursor += part.gap != null ? part.gap : 1.6;
      });
      return cursor;
    }

    const SEP = { text: '·', color: RULE, gap: 1.6 };
    drawParts([
      { text: CV.location, color: BODY },
      SEP,
      { text: CV.email, color: ACCENT, link: `mailto:${CV.email}` },
      SEP,
      { text: CV.phone, color: ACCENT, link: CV.phoneLink },
    ], M, 34.6, 8.7);

    drawParts([
      { text: 'GitHub: ', color: BODY, bold: true },
      { text: CV.github, color: ACCENT, link: CV.githubLink },
      { text: '   ', color: RULE },
      { text: 'Portfolio: ', color: BODY, bold: true },
      { text: CV.site, color: ACCENT, link: CV.siteLink },
    ], M, 40.2, 8.7);

    // ---------- Helpers ----------
    function sectionHeading(title, y) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.6);
      doc.setTextColor(...ACCENT);
      doc.setCharSpace(0.45);
      doc.text(title.toUpperCase(), M, y);
      doc.setCharSpace(0);
      doc.setDrawColor(...RULE);
      doc.setLineWidth(0.3);
      doc.line(M, y + 2.1, M + CW, y + 2.1);
      return y + 8;
    }

    function paragraph(text, x, y, width, size, color, leading) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, width);
      doc.text(lines, x, y);
      return y + lines.length * leading;
    }

    function bulletList(items, x, y, width, size, leading) {
      items.forEach(item => {
        doc.setFillColor(...ACCENT);
        doc.circle(x + 1, y - 1.15, 0.55, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(size);
        doc.setTextColor(...BODY);
        const lines = doc.splitTextToSize(item, width - 4.5);
        doc.text(lines, x + 4.2, y);
        y += lines.length * leading + 0.9;
      });
      return y;
    }

    function rightText(text, y, size, color, style) {
      doc.setFont('helvetica', style || 'normal');
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const width = doc.getTextWidth(text);
      doc.text(text, M + CW - width, y);
    }

    // ---------- Profile ----------
    let y = sectionHeading('Profile', 51);
    y = paragraph(CV.profile, M, y, CW, 9.4, BODY, 4.6);

    // ---------- Experience ----------
    y = sectionHeading('Experience', y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.4);
    doc.setTextColor(...INK);
    doc.text(CV.experience.title, M, y);
    rightText(CV.experience.date, y, 8.8, MUTED);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...MUTED);
    doc.text(CV.experience.place, M, y);
    y += 5;
    y = bulletList(CV.experience.bullets, M, y, CW, 9.1, 4.4);

    // ---------- Selected Projects ----------
    y = sectionHeading('Selected Projects', y + 4.4);
    const PROJECT_LEAD = 8.5;
    CV.projects.forEach(project => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.8);
      doc.setTextColor(...INK);
      doc.text(project.title, M, y);

      const linkLabel = project.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...ACCENT);
      const linkWidth = doc.getTextWidth(linkLabel);
      doc.textWithLink(linkLabel, M + CW - linkWidth, y, { url: project.url });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(...MUTED);
      doc.setCharSpace(0.18);
      doc.text(project.stack.toUpperCase(), M, y + 3.9);
      doc.setCharSpace(0);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.9);
      doc.setTextColor(...BODY);
      const lines = doc.splitTextToSize(project.desc, CW);
      doc.text(lines, M, y + PROJECT_LEAD);
      y += PROJECT_LEAD + (lines.length - 1) * 4.2 + 5.4;
    });

    // ---------- Education ----------
    y = sectionHeading('Education', y + 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.4);
    doc.setTextColor(...INK);
    doc.text(CV.education.title, M, y);
    rightText(CV.education.date, y, 8.8, MUTED);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...MUTED);
    doc.text(CV.education.institution, M, y);
    y += 5;
    y = paragraph(CV.education.desc, M, y, CW, 9.1, BODY, 4.5);

    // ---------- Skills ----------
    y = sectionHeading('Technical Skills', y + 5.4);
    const LABEL_W = 30;
    CV.skills.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...INK);
      doc.text(label, M, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(...BODY);
      const lines = doc.splitTextToSize(value, CW - LABEL_W);
      doc.text(lines, M + LABEL_W, y);
      y += Math.max(1, lines.length) * 4.4 + 1.1;
    });

    // ---------- Footer ----------
    const footerY = 286;
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.25);
    doc.line(M, footerY - 5.6, M + CW, footerY - 5.6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(CV.availability, M, footerY);
    rightText(CV.site, footerY, 8, ACCENT);

    return doc;
  }

  function addImagePage(doc, imageBuffer, pageW, pageH) {
    const bytes = imageBuffer instanceof Uint8Array ? imageBuffer : new Uint8Array(imageBuffer);
    const props = doc.getImageProperties(bytes);
    const margin = 10;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const scale = Math.min(maxW / props.width, maxH / props.height);
    const w = props.width * scale;
    const h = props.height * scale;
    const x = (pageW - w) / 2;
    const y = (pageH - h) / 2;
    doc.addPage('a4', 'portrait');
    doc.addImage(bytes, 'JPEG', x, y, w, h, undefined, 'FAST');
  }

  // CV page first, then the certificate and transcript as full pages.
  function buildCvPackagePdf(jsPDF, variantKey, certificate, transcript) {
    const doc = buildCvPdf(jsPDF, variantKey);
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    addImagePage(doc, certificate, pageW, pageH);
    addImagePage(doc, transcript, pageW, pageH);
    return doc;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function shortUrl(url) {
    return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }

  function renderPreviewHtml(variantKey) {
    const CV = getCvVariant(variantKey);
    const projects = CV.projects.map(project => `
      <article class="cv-pv-project">
        <div class="cv-pv-row">
          <h5 class="cv-pv-item-title">${escapeHtml(project.title)}</h5>
          <a class="cv-pv-project-link" href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortUrl(project.url))}</a>
        </div>
        <p class="cv-pv-stack">${escapeHtml(project.stack)}</p>
        <p class="cv-pv-project-desc">${escapeHtml(project.desc)}</p>
      </article>`).join('');

    const bullets = CV.experience.bullets
      .map(item => `<li>${escapeHtml(item)}</li>`).join('');

    const skills = CV.skills
      .map(([label, value]) => `<div class="cv-pv-skill"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
      .join('');

    return `
      <div class="cv-preview-sheet">
        <div class="cv-preview-accent" aria-hidden="true"></div>
        <div class="cv-preview-inner">
          <header class="cv-pv-header">
            <h3 class="cv-pv-name">${escapeHtml(CV.name)}</h3>
            <p class="cv-pv-role">${escapeHtml(CV.role)}</p>
            <p class="cv-pv-contact">
              <span>${escapeHtml(CV.location)}</span>
              <a href="mailto:${escapeHtml(CV.email)}">${escapeHtml(CV.email)}</a>
              <a href="${escapeHtml(CV.phoneLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(CV.phone)}</a>
            </p>
            <p class="cv-pv-contact cv-pv-links">
              <span><strong>GitHub:</strong> <a href="${escapeHtml(CV.githubLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(CV.github)}</a></span>
              <span><strong>Portfolio:</strong> <a href="${escapeHtml(CV.siteLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(CV.site)}</a></span>
            </p>
          </header>

          <section class="cv-pv-section">
            <h4 class="cv-pv-heading">Profile</h4>
            <p class="cv-pv-text">${escapeHtml(CV.profile)}</p>
          </section>

          <section class="cv-pv-section">
            <h4 class="cv-pv-heading">Experience</h4>
            <div class="cv-pv-row">
              <h5 class="cv-pv-item-title">${escapeHtml(CV.experience.title)}</h5>
              <span class="cv-pv-date">${escapeHtml(CV.experience.date)}</span>
            </div>
            <p class="cv-pv-place">${escapeHtml(CV.experience.place)}</p>
            <ul class="cv-pv-list">${bullets}</ul>
          </section>

          <section class="cv-pv-section">
            <h4 class="cv-pv-heading">Selected Projects</h4>
            ${projects}
          </section>

          <section class="cv-pv-section">
            <h4 class="cv-pv-heading">Education</h4>
            <div class="cv-pv-row">
              <h5 class="cv-pv-item-title">${escapeHtml(CV.education.title)}</h5>
              <span class="cv-pv-date">${escapeHtml(CV.education.date)}</span>
            </div>
            <p class="cv-pv-place">${escapeHtml(CV.education.institution)}</p>
            <p class="cv-pv-text">${escapeHtml(CV.education.desc)}</p>
          </section>

          <section class="cv-pv-section">
            <h4 class="cv-pv-heading">Technical Skills</h4>
            <dl class="cv-pv-skills">${skills}</dl>
          </section>

          <footer class="cv-pv-footer">
            <span>${escapeHtml(CV.availability)}</span>
            <span class="cv-pv-footer-site">${escapeHtml(CV.site)}</span>
          </footer>
        </div>
      </div>`;
  }

  window.MHCV = { buildCvPdf, buildCvPackagePdf, renderPreviewHtml, variants: CV_VARIANT_ORDER };

  function initCv() {
    const downloadButtons = [...document.querySelectorAll('.cv-download-btn')];
    const openButtons = [...document.querySelectorAll('.cv-open-btn')];
    const variantButtons = [...document.querySelectorAll('.cv-variant')];
    const modal = document.getElementById('cvModal');
    const modalCard = modal ? modal.querySelector('.cv-modal-card') : null;
    const preview = document.getElementById('cvPreview');
    const modalCloseX = modal ? modal.querySelector('.cv-modal-close') : null;
    const modalCloseBtn = document.getElementById('cvModalCloseBtn');
    const unlockForm = document.getElementById('cvUnlockForm');
    const tokenInput = document.getElementById('cvTokenInput');
    const lockError = document.getElementById('cvLockError');
    if (!downloadButtons.length && !openButtons.length) return;

    const lockMarkup = preview ? preview.innerHTML : '';
    let busy = false;
    let modalTrigger = null;
    let currentVariant = DEFAULT_VARIANT;
    let unlocked = false;

    try {
      unlocked = sessionStorage.getItem(UNLOCK_KEY) === CV_TOKEN_HASH;
    } catch (error) {
      unlocked = false;
    }

    function persistUnlock() {
      try {
        sessionStorage.setItem(UNLOCK_KEY, CV_TOKEN_HASH);
      } catch (error) {
        // Private browsing may block storage. The tab stays unlocked in memory.
      }
    }

    function paintLockState() {
      if (modalCard) modalCard.classList.toggle('is-locked', !unlocked);
    }

    function showLock() {
      if (!preview) return;
      if (!preview.querySelector('.cv-lock') && lockMarkup) preview.innerHTML = lockMarkup;
      preview.scrollTop = 0;
      paintLockState();
      const input = document.getElementById('cvTokenInput');
      const error = document.getElementById('cvLockError');
      if (error) error.hidden = true;
      if (input) input.focus();
    }

    function paintVariantButtons() {
      variantButtons.forEach(btn => {
        const active = btn.dataset.cvVariant === currentVariant;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    function renderPreview() {
      if (!preview) return;
      preview.innerHTML = renderPreviewHtml(currentVariant);
      preview.scrollTop = 0;
    }

    function setVariant(key) {
      if (!CV_VARIANTS[key] || key === currentVariant) return;
      currentVariant = key;
      paintVariantButtons();
      renderPreview();
    }

    function openModal(trigger) {
      if (!modal) return;
      modalTrigger = trigger || null;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (window.MHScroll && window.MHScroll.stop) window.MHScroll.stop();
      paintVariantButtons();
      if (unlocked) {
        paintLockState();
        renderPreview();
        if (modalCloseX) modalCloseX.focus();
      } else {
        showLock();
      }
    }

    function closeModal() {
      if (!modal || modal.hidden) return;
      modal.hidden = true;
      document.body.style.overflow = '';
      if (window.MHScroll && window.MHScroll.start) window.MHScroll.start();
      if (modalTrigger) {
        modalTrigger.focus();
        modalTrigger = null;
      }
    }

    function setUnlockError(message) {
      const error = preview ? preview.querySelector('.cv-lock-error') : lockError;
      if (!error) return;
      error.textContent = message || '';
      error.hidden = !message;
    }

    async function tryUnlock(rawValue, options) {
      const opts = options || {};
      const normalized = normalizeToken(rawValue);
      if (!normalized) return false;

      const form = preview ? preview.querySelector('.cv-lock-form') : unlockForm;
      const submit = form ? form.querySelector('button[type="submit"]') : null;
      const original = submit ? submit.textContent : '';
      if (submit) {
        submit.disabled = true;
        submit.textContent = 'Checking…';
      }
      if (!opts.silent) setUnlockError('');

      try {
        const hash = await sha256Hex(normalized);
        if (hash !== CV_TOKEN_HASH) {
          if (!opts.silent) setUnlockError('Wrong token. Check the token and try again.');
          return false;
        }
        unlocked = true;
        persistUnlock();
        return true;
      } catch (error) {
        if (!opts.silent) {
          setUnlockError((error && error.userMessage) || 'Could not check the token. Try again.');
        }
        return false;
      } finally {
        if (submit) {
          submit.disabled = false;
          submit.textContent = original;
        }
      }
    }

    if (modal) {
      openButtons.forEach(button => {
        button.addEventListener('click', event => {
          event.preventDefault();
          openModal(button);
        });
      });
      variantButtons.forEach(button => {
        button.addEventListener('click', () => setVariant(button.dataset.cvVariant));
      });
      if (modalCloseX) modalCloseX.addEventListener('click', closeModal);
      if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
      modal.addEventListener('click', event => {
        if (event.target === modal) closeModal();
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !modal.hidden) closeModal();
      });
    }

    if (unlockForm) {
      unlockForm.addEventListener('submit', async event => {
        event.preventDefault();
        const input = document.getElementById('cvTokenInput');
        if (!input) return;
        const value = input.value;
        if (!normalizeToken(value)) {
          setUnlockError('Enter the access token.');
          input.focus();
          return;
        }
        const ok = await tryUnlock(value);
        if (ok) {
          input.value = '';
          paintLockState();
          paintVariantButtons();
          renderPreview();
          warm();
          showToast('CV unlocked.');
          if (modalCloseX) modalCloseX.focus();
        } else {
          input.select();
        }
      });
    }

    function downloadCv(button) {
      return async event => {
        event.preventDefault();
        if (busy) return;
        if (!unlocked) {
          showLock();
          return;
        }
        busy = true;
        const original = button.innerHTML;
        const variant = getCvVariant(currentVariant);
        const asPdf = button.dataset.cvDownload === 'pdf';

        downloadButtons.forEach(btn => {
          btn.disabled = true;
          btn.setAttribute('aria-busy', 'true');
        });
        button.textContent = asPdf ? 'Preparing PDF…' : 'Preparing ZIP…';

        try {
          if (asPdf) {
            const jsPDF = await loadJsPdf();
            const [certificate, transcript] = await Promise.all([
              fetchBinary(CERT_PATH),
              fetchBinary(TRANSCRIPT_PATH),
            ]);
            const doc = buildCvPackagePdf(jsPDF, currentVariant, certificate, transcript);
            downloadBlob(doc.output('blob'), variant.file.replace(/\.pdf$/i, '-Package.pdf'));
            showToast(`${variant.label} CV saved as a 3-page PDF.`);
          } else {
            const [jsPDF, JSZip] = await Promise.all([loadJsPdf(), loadJsZip()]);
            const [certificate, transcript] = await Promise.all([
              fetchBinary(CERT_PATH),
              fetchBinary(TRANSCRIPT_PATH),
            ]);
            const doc = buildCvPdf(jsPDF, currentVariant);
            const folderName = variant.file.replace(/\.pdf$/i, '');
            const zip = new JSZip();
            const folder = zip.folder(folderName);
            folder.file(variant.file, doc.output('arraybuffer'));
            folder.file('certificate.jpg', certificate);
            folder.file('transcript.jpg', transcript);
            const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
            downloadBlob(blob, folderName + '.zip');
            showToast(`${variant.label} CV package saved as ZIP.`);
          }
        } catch (error) {
          console.error('CV download failed:', error);
          showToast((error && error.userMessage) || 'Could not create the CV package. Please try again.');
        } finally {
          button.innerHTML = original;
          downloadButtons.forEach(btn => {
            btn.disabled = false;
            btn.removeAttribute('aria-busy');
          });
          busy = false;
        }
      };
    }

    downloadButtons.forEach(button => {
      button.addEventListener('click', downloadCv(button));
    });

    // Warm the libraries before the click so download and preview stay instant.
    const warm = () => Promise.all([
      loadJsPdf().catch(() => {}),
      loadJsZip().catch(() => {}),
    ]);
    [...openButtons, ...downloadButtons, ...variantButtons].forEach(button => {
      button.addEventListener('pointerenter', warm, { once: true });
      button.addEventListener('touchstart', warm, { once: true, passive: true });
    });
    if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 3500 });
    else window.addEventListener('load', () => setTimeout(warm, 1200), { once: true });

    paintVariantButtons();
    paintLockState();

    // Shareable link support: /?cv=TOKEN unlocks and opens the CV preview.
    (async () => {
      let raw = '';
      try {
        const params = new URLSearchParams(window.location.search);
        raw = params.get('cv') || params.get('token') || '';
      } catch (error) {
        raw = '';
      }
      if (!normalizeToken(raw)) return;
      const ok = await tryUnlock(raw, { silent: true });
      if (!ok) return;
      paintLockState();
      paintVariantButtons();
      if (modal && modal.hidden) openModal(openButtons[0] || null);
      warm();
    })();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initCv, { once: true });
    } else {
      initCv();
    }
  }
})();
