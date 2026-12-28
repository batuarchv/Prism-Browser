// One sync pass on iPhone, with the Mac's own rules (src/icloud-sync.cjs): every device writes only its own file in
// iCloud Drive/Prism/Sync and reads the others; for each bookmark the newest change wins.
// The phone is more careful about removals than a Mac: something missing here is never taken as deleted. Only what the
// person deleted on the phone (`removed`) leaves a tombstone, so a phone that lost its data can't empty the Macs.
globalThis.PrismSync = (() => {
  const {track, merge, apply, cleanBookmark, cleanTabs, VERSION} = require('icloud-sync.cjs');
  const DEVICE = /^[0-9a-f-]{36}$/;
  function pass({device, state, bookmarks, folders, removed = [], docs = [], tabs = [], now}) {
    const gone = new Set(removed), others = docs.filter(d => d?.v === VERSION && DEVICE.test(d.device?.id || '') && d.device.id !== device.id);
    const withKept = (entries, index) => {
      const have = new Set(entries.map(([key]) => key));
      return [...entries, ...Object.entries(index || {}).filter(([key, r]) => !r.deleted && !have.has(key) && !gone.has(key)).map(([key, r]) => [key, r.data])];
    };
    const mine = bookmarks.map(cleanBookmark).filter(Boolean).filter(b => !gone.has(b.id));
    const own = track(state?.bookmarks, withKept(mine.map(b => [b.id, b]), state?.bookmarks), now);
    const merged = merge(own, others.map(d => d.bookmarks));
    const result = apply(mine, merged, {keyOf: b => b.id, same: b => b.url + '\0' + (b.folder || '')});
    const ownFolders = track(state?.folders, withKept(folders.filter(f => typeof f === 'string' && f).map(f => [f, f]), state?.folders), now);
    const mergedFolders = merge(ownFolders, others.map(d => d.folders));
    const resultFolders = apply(folders, mergedFolders, {keyOf: f => f});
    for (const b of result) if (b.folder && !resultFolders.includes(b.folder)) resultFolders.push(b.folder);
    // Bookmarks that duplicate one already here are retired by the next pass on a Mac, never by the phone.
    const listed = [...result.map(b => [b.id, b]), ...Object.entries(merged).filter(([key, r]) => !r.deleted && !result.some(b => b.id === key)).map(([key, r]) => [key, r.data])];
    const next = {bookmarks: track(merged, listed, now), folders: track(mergedFolders, resultFolders.map(f => [f, f]), now)};
    return {
      state: next, bookmarks: result, folders: resultFolders,
      doc: {v: VERSION, device, bookmarks: next.bookmarks, folders: next.folders, passwords: {}, tabs: cleanTabs(tabs), at: now},
      devices: others.map(d => ({id: d.device.id, name: String(d.device.name || 'Mac').slice(0, 80), at: Number(d.at) || 0, tabs: cleanTabs(d.tabs)})).sort((a, b) => b.at - a.at),
    };
  }
  return {pass: input => JSON.stringify(pass(JSON.parse(input)))};
})();
