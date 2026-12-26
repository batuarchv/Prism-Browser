/* Shared by every page: project links from config.js, and Download buttons that point straight at the newest DMG. */
(() => {
  const site = window.PrismSite || {};
  for (const a of document.querySelectorAll('[data-link]')) { const href = site[a.dataset.link]; if (href) a.href = href; }

  // The latest release, fetched once per visit. Until it arrives (or if GitHub can't be reached) Download opens the
  // latest release page, which always works.
  const KEY = 'prism-latest-release';
  const apply = (rel) => {
    const dmg = rel.assets?.find((x) => /\.dmg$/i.test(x.name));
    const version = rel.tag_name.replace(/^v/, '');
    // The public name can differ from the build number: a release titled "Prism 0.1 Beta" shows as 0.1 Beta.
    const label = /^Prism (\d[\d.]* Beta)\b/i.exec(rel.name || '')?.[1] || version;
    for (const a of document.querySelectorAll('[data-link="download"]')) {
      if (dmg) { a.href = dmg.browser_download_url; a.setAttribute('download', ''); }
      a.title = `Prism ${label} for Mac`;
    }
    // Once the public release is the beta, the "coming soon" notes go away.
    if (/Beta/i.test(label)) for (const el of document.querySelectorAll('[data-prebeta]')) el.hidden = true;
    for (const el of document.querySelectorAll('[data-version]')) el.textContent = el.dataset.version.replace('{v}', label);
  };
  let cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
  if (cached?.tag_name) apply(cached);
  else if (site.api) fetch(`${site.api}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rel) => { const slim = { name: rel.name, tag_name: rel.tag_name, assets: rel.assets.map(({ name, browser_download_url }) => ({ name, browser_download_url })) };
      try { sessionStorage.setItem(KEY, JSON.stringify(slim)); } catch {}
      apply(slim); })
    .catch(() => {});
})();
