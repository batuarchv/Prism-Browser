// Renders the website's share cards from card.html with Playwright (Chromium), at 1200×630, and the picture GitHub
// shows when the repository is shared (.github/social-preview.png, 1280×640: upload it in the repository's
// Settings → General → Social preview, GitHub has no other way to set it).
//   node scripts/site-cards/make-cards.cjs
const path = require('path'), { chromium } = require('playwright');
const out = path.join(__dirname, '..', '..', 'site', 'assets');
const cards = [
  { file: 'og-card.png', kicker: 'See the web in a new', title: 'light' },
  { file: 'og-releases.png', kicker: 'Every version', title: 'Release notes', size: 80 },
  { file: 'og-privacy.png', kicker: 'No analytics', title: 'Privacy', size: 100 },
  { file: path.join('..', '..', '.github', 'social-preview.png'), kicker: 'See the web in a new', title: 'light', width: 1280, height: 640 },
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const c of cards) {
    const url = 'file://' + path.join(__dirname, 'card.html') + '?' + new URLSearchParams({ kicker: c.kicker, title: c.title, size: c.size || '' });
    // A card of another size is the same drawing on a wider sheet, scaled to the new height.
    const w = c.width || 1200, h = c.height || 630;
    await page.setViewportSize({ width: w, height: h });
    await page.goto(url, { waitUntil: 'networkidle' });
    if (c.width) await page.addStyleTag({ content: `html,body{width:${Math.round(w * 630 / h)}px} html{zoom:${h / 630}}` });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, c.file) });
    console.log(path.basename(c.file));
  }
  await browser.close();
})();
