/* Prism site interactions: the lander, liquid glass lenses, the slides and their dots, the features that follow the scroll. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  // Scroll reveals.
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: .18 });
  $$('.reveal').forEach(el => io.observe(el));
  
  // The logo: Prism's own live glass pyramid (js/prism-live.js, the same file the app draws its logos with). At rest it
  // is the still render for the page's theme; it turns when dragged, a click switches the light, it leans to the pointer.
  const root = document.documentElement, still = $('#logo-still');
  const paintStill = () => { const src = `assets/prism-glass-${root.dataset.theme === 'dark' ? 'dark' : 'light'}.png`; if (!still.src.endsWith(src)) still.src = src; };
  paintStill();
  new MutationObserver(paintStill).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  let logo = null;
  const startLogo = () => {
    if (logo || !window.PrismLive) return;
    logo = window.PrismLive.attach(still, { frame: 'large', light: true, drag: true, hover: $('#top'), intro: !reduced });
    if (logo) { const stage = $('#logo-stage'); stage.classList.add('hinting'); setTimeout(() => stage.classList.remove('hinting'), 4200); }
  };

  // Intro: the dark page shows only "light."; at 0.5 s the prism wakes in the dark, half a second later the page
  // fills with light and the rest of it arrives.
  if (root.classList.contains('intro')) {
    setTimeout(() => { root.classList.add('prism'); startLogo(); }, 500);
    setTimeout(() => { root.classList.remove('intro'); root.dataset.theme = window.prismTheme?.() || 'light'; }, 1260);
  } else {
    root.classList.add('prism');
    if (still.complete) startLogo(); else still.addEventListener('load', startLogo, { once: true });
  }

  // A specular highlight on whichever glass surface the pointer is over.
  if (fine) {
    addEventListener('pointermove', e => {
      const g = e.target.closest?.('.glass');
      if (g) { const r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
    }, { passive: true });
  }

  // Slide dots: a rail on the right. The bead rests on the dot of the slide in view and slides down to the next one
  // as that slide scrolls in, so it follows the scroll the whole way down.
  // Without a film in config.js its slide stays out, and the slides after it count from 02.
  if (!window.PrismSite?.film) {
    root.classList.add('no-film');
    $$('.slide-no').slice(2).forEach((el, i) => { el.firstChild.textContent = '0' + (i + 2) + ' '; });
  }
  const dots = $$('#dots a').filter(d => d.hash !== '#film-slide' || !root.classList.contains('no-film')), rail = $('#dots'), slides = dots.map(d => $(d.hash));
  const bead = document.createElement('span'); bead.className = 'dots-bead'; bead.setAttribute('aria-hidden', 'true'); rail.append(bead);
  let lastY = 0, beadFrame = 0, settle = 0;
  const placeBead = () => {
    beadFrame = 0;
    const mid = scrollY + innerHeight / 2, tops = slides.map(s => s.getBoundingClientRect().top + scrollY);
    let i = 0; while (i < tops.length - 1 && tops[i + 1] <= mid) i++;
    const last = i === tops.length - 1;
    const start = tops[i], end = last ? start + slides[i].offsetHeight : tops[i + 1];
    // A tall slide (the features) holds the bead for most of its length; it moves in the last stretch before the next.
    const raw = Math.min(1, Math.max(0, (mid - start) / Math.max(1, end - start)));
    const hold = (end - start) > innerHeight * 1.5 ? .88 : .5, k = last ? 0 : Math.max(0, (raw - hold) / (1 - hold));
    const a = dots[i].parentElement.offsetTop, b = (dots[i + 1] || dots[i]).parentElement.offsetTop, y = a + (b - a) * k;
    bead.style.setProperty('--y', y.toFixed(1) + 'px');
    if (!reduced) bead.style.setProperty('--stretch', Math.min(12, Math.abs(y - lastY) * 2).toFixed(1) + 'px');
    lastY = y;
    dots.forEach((d, n) => d.classList.toggle('on', n === (k > .5 ? i + 1 : i)));
    clearTimeout(settle); settle = setTimeout(() => bead.style.setProperty('--stretch', '0px'), 140);
  };
  addEventListener('scroll', () => { if (!beadFrame) beadFrame = requestAnimationFrame(placeBead); }, { passive: true });
  addEventListener('resize', placeBead); addEventListener('load', placeBead); placeBead();

  // The window leans a little toward the pointer.
  const device = $('#device');
  if (fine && !reduced) {
    device.addEventListener('pointermove', e => { const r = device.getBoundingClientRect(); device.style.setProperty('--ry', (((e.clientX - r.left) / r.width - .5) * 4).toFixed(2) + 'deg'); device.style.setProperty('--rx', (((e.clientY - r.top) / r.height - .5) * -3).toFixed(2) + 'deg'); });
    device.addEventListener('pointerleave', () => { device.style.setProperty('--ry', '0deg'); device.style.setProperty('--rx', '0deg'); });
  }

  // Light / Dark / Top bar.
  const sw = $('.look-switch'), thumb = $('.look-thumb');
  const placeThumb = () => { const b = $('button[aria-selected="true"]', sw); thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft}px)`; };
  sw.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', sw).forEach(x => x.setAttribute('aria-selected', x === b));
    $$('.shot').forEach(img => img.classList.toggle('is-on', img.dataset.look === b.dataset.look));
    placeThumb();
  });
  addEventListener('resize', placeThumb); document.fonts?.ready.then(placeThumb); placeThumb();
  // The switches are tab lists: the arrow keys move between their choices, as a keyboard user expects.
  $$('.look-switch').forEach(list => list.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tabs = $$('button', list), next = tabs[(tabs.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    if (next) { e.preventDefault(); next.focus(); next.click(); }
  }));
  // In dark mode the window starts in its dark appearance too.
  if (window.prismTheme?.() === 'dark') $('button[data-look="dark"]', sw).click();

  // Every day, every idea: the switch trades one set of floating words for the other.
  const room = $('#chips-room'), ms = $('.mode-switch');
  if (room && ms) {
    const mthumb = $('.look-thumb', ms);
    let auto = !reduced, seen = false;
    const placeM = () => { const b = $('button[aria-selected="true"]', ms); mthumb.style.width = b.offsetWidth + 'px'; mthumb.style.transform = `translateX(${b.offsetLeft}px)`; };
    const pick = mode => { $$('button', ms).forEach(x => x.setAttribute('aria-selected', x.dataset.mode === mode)); room.dataset.mode = mode; placeM(); };
    ms.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick(b.dataset.mode); auto = false; } });
    addEventListener('resize', placeM); document.fonts?.ready.then(placeM); placeM();
    // Until the visitor picks one, the room switches on its own every few seconds while it is in view.
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: .4 }).observe(room);
    setInterval(() => { if (auto && seen && !document.hidden) pick(room.dataset.mode === 'everyday' ? 'creative' : 'everyday'); }, 5200);
  }

  // Build it with us: the last word cycles through the people Prism could be made for.
  const who = $('#who-word');
  if (who && !reduced) {
    const words = ['designers', 'students', 'musicians', 'doctors', 'teachers', 'writers', 'architects', 'developers', 'photographers', 'lawyers', 'you'];
    let w = 0, whoSeen = false;
    new IntersectionObserver(([e]) => { whoSeen = e.isIntersecting; }, { threshold: .3 }).observe(who);
    setInterval(() => {
      if (!whoSeen || document.hidden) return;
      who.classList.add('out');
      setTimeout(() => { w = (w + 1) % words.length; who.textContent = words[w]; who.classList.remove('out'); }, 360);
    }, 1900);
  }

  // The film: hidden until config.js names a video.
  const filmSrc = window.PrismSite?.film, film = $('#film'), filmVideo = $('#film-video');
  if (filmSrc && film?.showModal) {
    filmVideo.src = filmSrc; if (window.PrismSite.filmPoster) filmVideo.poster = window.PrismSite.filmPoster;
    const close = () => { filmVideo.pause(); film.close(); };
    $$('[data-film]').forEach(b => { b.hidden = false; b.addEventListener('click', () => { film.showModal(); filmVideo.play().catch(() => {}); }); });
    $('.film-close', film).addEventListener('click', close);
    film.addEventListener('click', e => { if (e.target === film) close(); });
    film.addEventListener('close', () => filmVideo.pause());
  }

  // The film slide: the silent copy plays only while the slide is on screen, and the header and dots turn white over it.
  // With reduced motion or Save-Data the poster stays.
  const filmSlide = $('#film-slide'), loop = $('#film-loop');
  if (filmSrc) {
    const calm = reduced || navigator.connection?.saveData;
    let onScreen = false;
    if (window.PrismSite.filmPoster) loop.poster = window.PrismSite.filmPoster;
    const play = () => {
      if (calm || !onScreen || film?.open) { loop.pause(); return; }
      if (!loop.src) loop.src = window.PrismSite.filmLoop || filmSrc;
      loop.play().catch(() => {});
    };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; play(); }, { threshold: .15 }).observe(filmSlide);
    new IntersectionObserver(([e]) => root.classList.toggle('over-film', e.isIntersecting), { rootMargin: '-50% 0px -50% 0px' }).observe(filmSlide);
    film?.addEventListener('close', play);
    $$('[data-film]').forEach(b => b.addEventListener('click', play));
  }

  // Features: the stage stays put and the scroll picks the feature, one screen each. A click scrolls to that feature.
  const section = $('#features'), list = $$('.feature'), shots = $$('.fshot');
  const title = $('#feature-title'), tag = $('#feature-tag'), count = $('#feature-count'), meter = $('#feature-meter');
  const dot = $('.spec-dot', title), frame = $('#feature-frame');
  $$('.feature-step').forEach(m => m.style.setProperty('--s', m.dataset.step));
  let current = -1, featFrame = 0;
  const show = i => {
    if (i === current) return; current = i;
    const li = list[i], c = getComputedStyle(li).getPropertyValue('--c');
    list.forEach((x, k) => { x.classList.toggle('is-on', k === i); $('button', x).setAttribute('aria-pressed', k === i); });
    shots.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.classList.toggle('is-past', k < i); });
    title.firstChild.textContent = $('button', li).textContent;
    tag.textContent = li.dataset.tag;
    count.textContent = (i + 1) + ' / ' + list.length;
    dot.style.background = c; frame.style.setProperty('--glow', c); meter.style.setProperty('--meter', c);
    // Load the next screenshot ahead of time so it is ready when the scroll gets there.
    $$('img', shots[i + 1] || shots[i]).forEach(img => { img.loading = 'eager'; });
  };
  const follow = () => {
    featFrame = 0;
    const span = section.offsetHeight - innerHeight, y = Math.min(span, Math.max(0, scrollY - section.offsetTop));
    const f = span > 0 ? y / innerHeight : 0, i = Math.min(list.length - 1, Math.floor(f + .5));
    show(i);
    meter.style.setProperty('--p', Math.min(1, Math.max(0, y / Math.max(1, span))).toFixed(4));
  };
  addEventListener('scroll', () => { if (!featFrame) featFrame = requestAnimationFrame(follow); }, { passive: true });
  addEventListener('resize', follow);
  list.forEach((li, k) => $('button', li).addEventListener('click', () => scrollTo({ top: section.offsetTop + k * innerHeight, behavior: reduced ? 'auto' : 'smooth' })));
  follow();

  // Liquid glass lenses (Chromium only: it is the one engine that runs SVG filters in backdrop-filter). Each glass
  // surface gets a displacement map shaped like its own rounded rectangle: the backdrop bends near the rim like a thick
  // lens, and red, green and blue bend by slightly different amounts, so edges pick up a faint spectrum.
  const chromium = !!navigator.userAgentData?.brands?.some(b => /Chromium/.test(b.brand));
  if (!chromium || reduced) return;
  const defs = $('#lens-defs');
  const mapFor = (w, h, radius, bezel) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    const r = Math.min(radius, w / 2, h / 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // Signed distance to the rounded rectangle and its outward normal.
      const px = x + .5 - w / 2, py = y + .5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      let dist, nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dist = l - r; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { dist = qx - r; nx = 1; ny = 0; } else { dist = qy - r; nx = 0; ny = 1; }
      nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
      const inside = Math.max(0, -dist), k = inside < bezel ? Math.pow(1 - inside / bezel, 2.2) : 0;
      const i = (y * w + x) * 4;
      d[i] = 128 + nx * k * 127; d[i + 1] = 128 + ny * k * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c.toDataURL();
  };
  let n = 0;
  const lens = el => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 8 || h < 8) return;
    const key = w + 'x' + h; if (el.dataset.lensKey === key) return; el.dataset.lensKey = key;
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const id = el.dataset.lensId || (el.dataset.lensId = 'lens' + n++);
    const scale = Math.min(70, Math.max(26, Math.min(w, h) * .55)), bezel = Math.min(28, Math.min(w, h) * .32);
    const href = mapFor(w, h, radius, bezel);
    const channel = (c, s) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/><feColorMatrix in="d${c}" type="matrix" values="${c === 'r' ? '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0' : c === 'g' ? '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0' : '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0'} 0 0 0 1 0" result="c${c}"/>`;
    let f = document.getElementById(id);
    if (!f) { f = document.createElementNS('http://www.w3.org/2000/svg', 'filter'); f.id = id; defs.append(f); }
    f.setAttribute('x', 0); f.setAttribute('y', 0); f.setAttribute('width', w); f.setAttribute('height', h);
    f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('primitiveUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = `<feImage href="${href}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>${channel('r', -scale)}${channel('g', -scale * .92)}${channel('b', -scale * .84)}<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen"/>`;
    el.style.setProperty('--lens', `url(#${id})`);
  };
  const lensed = $$('[data-lens]');
  const ro = new ResizeObserver(entries => entries.forEach(e => lens(e.target)));
  lensed.forEach(el => ro.observe(el));
  document.documentElement.classList.add('lens-on');
})();
