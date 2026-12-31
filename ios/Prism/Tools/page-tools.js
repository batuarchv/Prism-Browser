// What Prism's page tools ask the page on iPhone. Runs in Prism's own content world, so the page can't see it, and
// only reads. Points and boxes are in page coordinates (the whole document), which don't change with zoom or scroll.
// /*SOURCES*/ is filled in with the same function the Mac app uses, from src/image-pick.cjs.
const PrismTools = (() => {
  /*SOURCES*/
  const toClient = (x, y) => [x - scrollX, y - scrollY];
  const box = el => { const r = el.getBoundingClientRect(); return {x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height}; };

  const SYSTEM = {'serif': 'Serif', 'sans-serif': 'Sans-serif', 'monospace': 'Monospace', 'cursive': 'Cursive', 'system-ui': 'SF Pro',
    '-apple-system': 'SF Pro', 'blinkmacsystemfont': 'SF Pro', 'ui-sans-serif': 'SF Pro', 'ui-serif': 'New York', 'ui-monospace': 'SF Mono', 'ui-rounded': 'SF Pro Rounded'};
  const families = value => (String(value || '').match(/"[^"]*"|'[^']*'|[^,]+/g) || []).map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  // A family counts when the page loaded it or the phone has it (it draws differently from two fallbacks).
  function has(family) {
    try { for (const f of document.fonts) if (f.status === 'loaded' && f.family.replace(/^["']|["']$/g, '').toLowerCase() === family.toLowerCase()) return true; } catch {}
    const c = document.createElement('canvas').getContext('2d'), text = 'mmmmmmmmmlli1WQ@#Ö';
    const width = font => { c.font = '72px ' + font; return c.measureText(text).width; };
    return ['monospace', 'serif'].some(base => Math.abs(width(base) - width(`"${family.replace(/"/g, '')}", ${base}`)) > 0.5);
  }
  function rendered(list) {
    for (const f of list) { const system = SYSTEM[f.toLowerCase()]; if (system) return system; if (has(f)) return f; }
    return list[list.length - 1] || 'Default';
  }
  // The element that owns the text at a point, looking a little around the finger too.
  function textAt(px, py) {
    for (const [dx, dy] of [[0, 0], [0, -10], [0, 10], [-12, 0], [12, 0]]) {
      let el = document.elementFromPoint(px + dx, py + dy);
      while (el && el !== document.body && el !== document.documentElement) {
        if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return el;
        el = el.parentElement;
      }
    }
    return null;
  }
  function font(x, y) {
    const el = textAt(...toClient(x, y)); if (!el) return null;
    const s = getComputedStyle(el), size = parseFloat(s.fontSize), round = v => Math.round(v * 100) / 100;
    return {box: box(el), family: rendered(families(s.fontFamily)), stack: s.fontFamily, weight: parseInt(s.fontWeight, 10) || 400,
      italic: /italic|oblique/.test(s.fontStyle), size: round(size), lineHeight: s.lineHeight === 'normal' ? round(size * 1.2) : round(parseFloat(s.lineHeight)),
      letterSpacing: s.letterSpacing === 'normal' ? 0 : round(parseFloat(s.letterSpacing)), color: s.color};
  }

  // The picture under a point, through the transparent layers sites put on top.
  function pictureAt(px, py) {
    for (const el of document.elementsFromPoint(px, py)) {
      if (el instanceof HTMLImageElement && (el.currentSrc || el.src)) return el;
      if (el instanceof HTMLVideoElement && el.poster) return el;
      if (el instanceof SVGImageElement) return el;
      const r = el.getBoundingClientRect(), bg = urlOf(getComputedStyle(el).backgroundImage);
      if (bg && !/^data:image\/svg/.test(bg) && r.width >= 48 && r.height >= 48) return el;
      const img = el.querySelector?.(':scope > img, :scope > picture > img');
      if (img) { const b = img.getBoundingClientRect(); if (px >= b.left && px <= b.right && py >= b.top && py <= b.bottom) return img; }
    }
    return null;
  }
  async function image(x, y, candidates) {
    const el = pictureAt(...toClient(x, y)); if (!el) return null;
    const list = sources(el);
    for (const c of list) if (c.url.startsWith('blob:')) {
      try {
        const blob = await (await fetch(c.url)).blob();
        c.url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      } catch {}
    }
    return {box: box(el), urls: candidates({candidates: list}), alt: String(el.alt || el.title || el.getAttribute?.('aria-label') || '').slice(0, 120)};
  }

  // The page's main text, for summaries.
  function text(limit) {
    const pick = [...document.querySelectorAll('article,main,[role=main]')].map(e => e.innerText || '').sort((a, b) => b.length - a.length)[0] || '';
    return (pick.length > 600 ? pick : document.body?.innerText || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, limit);
  }
  return {font, image, text};
})();
