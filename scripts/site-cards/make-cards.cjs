// Renders the website's share cards from card.html with Playwright (Chromium), at 1200×630.
//   node scripts/site-cards/make-cards.cjs
const path = require('path'), { chromium } = require('playwright');
const out = path.join(__dirname, '..', '..', 'site', 'assets');
const cards = [
  { file: 'og-card.png', kicker: 'See the web in a new', title: 'light' },
  { file: 'og-releases.png', kicker: 'Every version', title: 'Release notes', size: 80 },
  { file: 'og-privacy.png', kicker: 'No analytics', title: 'Privacy', size: 100 },
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const c of cards) {
    const url = 'file://' + path.join(__dirname, 'card.html') + '?' + new URLSearchParams({ kicker: c.kicker, title: c.title, size: c.size || '' });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, c.file) });
    console.log(c.file);
  }
  await browser.close();
})();
