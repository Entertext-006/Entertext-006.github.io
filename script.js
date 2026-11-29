'use strict';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector, parent = document) => parent.querySelector(selector);

function setupNavigation() {
  const themeButton = $('#theme-toggle');
  const themeColor = $('meta[name="theme-color"]');

  function syncTheme() {
    const light = root.dataset.theme === 'light';
    themeButton.setAttribute('aria-pressed', String(light));
    themeColor.content = light ? '#fbf5fa' : '#100d17';
  }

  syncTheme();
  themeButton.hidden = false;
  themeButton.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    syncTheme();
    try { localStorage.setItem('portfolio-theme', root.dataset.theme); } catch {}
  });

  const nav = $('.nav');
  const menu = $('#menu-toggle');
  const links = $('#nav-links');
  const mobile = matchMedia('(max-width: 700px)');
  nav.classList.add('has-menu');
  menu.hidden = false;

  function toggleMenu(open) {
    links.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
  }

  menu.addEventListener('click', () => toggleMenu(!links.classList.contains('is-open')));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) toggleMenu(false);
  });
  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && links.classList.contains('is-open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  mobile.addEventListener('change', () => toggleMenu(false));

  const sections = [...document.querySelectorAll('main section[id]')];
  const navLinks = [...document.querySelectorAll('.nav a[href^="#"]')];
  let frame = 0;

  function updateScroll() {
    frame = 0;
    const max = root.scrollHeight - innerHeight;
    root.style.setProperty('--progress', max > 0 ? Math.min(1, scrollY / max) : 0);
    const threshold = nav.offsetHeight + 44;
    let current = sections[0].id;

    for (const section of sections) {
      if (section.getBoundingClientRect().top > threshold) break;
      current = section.id;
    }
    for (const link of navLinks) {
      if (link.hash === '#' + current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(updateScroll);
  }

  addEventListener('scroll', scheduleUpdate, { passive: true });
  addEventListener('resize', scheduleUpdate);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleUpdate).observe($('#main'));
  updateScroll();
}

function setupProjects() {
  const grid = $('#project-grid');
  const filters = $('#project-filters');
  const countLabel = $('#project-count');
  const cards = Array.from(grid.querySelectorAll('.project-card'), card => ({
    card,
    category: $('.project-card__meta', card).textContent.trim(),
  }));

  if (!cards.length) return;

  const categories = [...new Set(cards.map(entry => entry.category))];
  const buttons = new Map();

  function setFilter(category) {
    let count = 0;
    for (const entry of cards) {
      const visible = category === null || entry.category === category;
      entry.card.hidden = !visible;
      if (visible) count += 1;
    }
    for (const [key, button] of buttons) {
      button.setAttribute('aria-pressed', String(key === category));
    }
    countLabel.textContent = count + (count === 1 ? ' project' : ' projects');
  }

  for (const category of [null, ...categories]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'filter';
    button.textContent = category ?? 'All';
    button.setAttribute('aria-controls', 'project-grid');
    button.addEventListener('click', () => setFilter(category));
    filters.append(button);
    buttons.set(category, button);
  }

  setFilter(null);
  $('#project-tools').hidden = false;
}

function setupReveals() {
  if (!('IntersectionObserver' in window) || reducedMotion.matches) return;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { threshold: .08 });

  for (const element of document.querySelectorAll('.reveal')) {
    if (element.getBoundingClientRect().top < innerHeight) continue;
    element.classList.add('is-ready');
    observer.observe(element);
  }
}

function setupHeroArt() {
  const art = $('#hero-art');
  const canvas = $('#hero-canvas');
  const toggle = $('#motion-toggle');
  const context = canvas.getContext('2d');
  if (!context) return;

  // Wrap a dotted tube around a torus knot. The tube is calculated once, then rotated in 3D.
  const points = [];
  const tau = Math.PI * 2;
  const bands = [[], [], [], [], [], [], [], []];
  const colors = bands.map((_, i) => 'hsla(' + (284 + i * 6) + ', 94%, ' + (57 + i * 5) + '%, ' + (.25 + i * .1) + ')');

  for (let step = 0; step < 210; step += 1) {
    const t = tau * step / 210;
    const major = 2 * t;
    const minor = 3 * t;
    const cx = Math.cos(major);
    const cy = Math.sin(major);
    const radius = 1.58 + .64 * Math.cos(minor);
    const elevation = .64 * Math.sin(minor);

    for (let strand = 0; strand < 10; strand += 1) {
      const angle = tau * (strand + (step % 2) * .5) / 10;
      const tube = radius + Math.cos(angle) * .215;
      points.push([tube * cx, tube * cy, elevation + Math.sin(angle) * .215]);
    }
  }

  let width = 0;
  let height = 0;
  let phase = 0;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = 0;
  let tiltY = 0;
  let frame = 0;
  let last = 0;
  let paused = false;
  let visible = true;
  art.classList.add('has-canvas');

  function draw() {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);

    const roll = -.34 + Math.sin(phase) * .2;
    const pitch = .63 + tiltY * .5;
    const yaw = .2 + tiltX * .55 + Math.sin(phase * .75) * .42;
    const [cosR, sinR, cosP, sinP, cosY, sinY] = [Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)];
    const scale = Math.min(width / 6.05, height / 5.25);
    for (const band of bands) band.length = 0;

    for (const [x, y, z] of points) {
      const lifted = y * cosP - z * sinP;
      const depth = y * sinP + z * cosP;
      const shifted = x * cosY + depth * sinY;
      const distance = depth * cosY - x * sinY;
      const perspective = 7 / (7 - distance);
      const screenX = width * .5 + (shifted * cosR - lifted * sinR) * perspective * scale;
      const screenY = height * .5 + (shifted * sinR + lifted * cosR) * perspective * scale;
      const band = Math.min(7, Math.max(0, Math.floor((distance + 2.5) * 1.65)));
      bands[band].push(screenX, screenY);
    }

    const dot = Math.max(.7, Math.min(1.5, scale * .015));
    for (let band = 0; band < bands.length; band += 1) {
      context.beginPath();
      const size = dot * (.7 + band * .1);

      for (let i = 0; i < bands[band].length; i += 2) {
        const x = bands[band][i];
        const y = bands[band][i + 1];
        context.moveTo(x + size, y);
        context.arc(x, y, size, 0, tau);
      }

      context.fillStyle = colors[band];
      context.fill();
    }
  }

  function resize() {
    width = art.clientWidth;
    height = art.clientHeight;
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * density;
    canvas.height = height * density;
    context.setTransform(density, 0, 0, density, 0, 0);
    draw();
  }

  function tick(now) {
    const elapsed = now - last;
    if (elapsed >= 31) {
      phase += Math.min(elapsed, 50) * .00048;
      tiltX += (pointerX - tiltX) * .12;
      tiltY += (pointerY - tiltY) * .12;
      draw();
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    const animate = visible && !document.hidden && !paused && !reducedMotion.matches;
    toggle.hidden = reducedMotion.matches;
    toggle.textContent = paused ? 'Play animation' : 'Pause animation';

    if (!animate && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (animate && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  art.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !frame) return;
    const box = art.getBoundingClientRect();
    pointerX = (event.clientX - box.left) / box.width - .5;
    pointerY = (event.clientY - box.top) / box.height - .5;
  });
  art.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });
  toggle.addEventListener('click', () => { paused = !paused; syncMotion(); });
  reducedMotion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(art);
  else addEventListener('resize', resize);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    }).observe(art);
  }

  resize();
  syncMotion();
}

function setupContactForm() {
  const form = $('#contact-form');
  const button = $('button[type="submit"]', form);
  const status = $('#form-status');
  const fallback = $('#email-fallback');
  const fields = ['name', 'email', 'subject', 'message'].map(id => form.elements.namedItem(id));
  const endpoint = new URL(form.action);
  endpoint.pathname = '/ajax' + endpoint.pathname;
  form.noValidate = true;

  function validate(field) {
    const error = $('#' + field.id + '-error');
    let message = '';

    if (!field.value.trim()) message = 'Please enter your ' + field.name + '.';
    else if (field.validity.typeMismatch) message = 'Please enter a valid email address.';
    else if (!field.validity.valid) message = field.validationMessage;

    error.textContent = message;
    error.hidden = !message;

    if (message) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', error.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }

    return !message;
  }

  function showStatus(message, state) {
    status.textContent = message;
    status.dataset.state = state;
  }

  function showEmailFallback(data) {
    const recipient = $('#direct-email').getAttribute('href');
    const body = data.message + '\n\nFrom: ' + data.name + ' (' + data.email + ')';
    fallback.href = recipient + '?subject=' + encodeURIComponent(data.subject) + '&body=' + encodeURIComponent(body);
    fallback.hidden = false;
  }

  for (const field of fields) {
    field.addEventListener('input', () => {
      if (field.hasAttribute('aria-invalid')) validate(field);
      if (!fallback.hidden) showEmailFallback(Object.fromEntries(new FormData(form)));
    });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;

    fallback.hidden = true;
    showStatus('', '');
    const invalidFields = fields.filter(field => !validate(field));

    if (invalidFields.length) {
      invalidFields[0].focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    for (const field of fields) {
      data[field.name] = data[field.name].trim();
      field.readOnly = true;
    }

    button.disabled = true;
    button.textContent = 'Sending…';
    showStatus('Sending your message…', 'pending');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal,
      });

      const result = await response.json();
      if (/\b(?:activat|confirm|verif)/i.test(String(result.message))) {
        showStatus('The form is awaiting activation. You can email this message directly.', 'error');
        showEmailFallback(data);
      } else if (response.ok && (result.success === true || result.success === 'true')) {
        form.reset();
        showStatus('Thanks! Your message was submitted.', 'success');
      } else {
        throw new Error('Submission failed');
      }
    } catch {
      showStatus('I couldn’t confirm your message was submitted. Try again or send it by email.', 'error');
      showEmailFallback(data);
    } finally {
      clearTimeout(timeout);
      for (const field of fields) field.readOnly = false;
      button.disabled = false;
      button.textContent = 'Send message';
    }
  });
}

setupNavigation();
setupProjects();
setupReveals();
setupContactForm();
setupHeroArt();