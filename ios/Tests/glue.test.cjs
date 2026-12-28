// The phone's JavaScript layer, run the way JavaScriptCore runs it: a bare context with only the __ functions.
// Sync is checked against the Mac app's real createICloudSync, over a shared folder. Run: node --test ios/Tests/
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const root = path.join(__dirname, '../..'), read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
function phone(files = {}) {
  const events = [], context = vm.createContext({
    __source: name => { try { return read('src', name); } catch { return null; } },
    __parseURL: s => { try { const u = new URL(s); return JSON.stringify({href: u.href, protocol: u.protocol, hostname: u.hostname}); } catch { return null; } },
    __sha256: text => crypto.createHash('sha256').update(text).digest('base64url'),
    __setTimeout: () => 1, __clearTimeout: () => {}, __load: name => files[name] ?? null, __save: (name, text) => { files[name] = text; }, __event: (name, text) => events.push([name, text]),
  });
  vm.runInContext(read('ios/Prism/Support/runtime.js'), context);
  return {files, events, load: file => { vm.runInContext(read('ios/Prism', file), context); return context; }};
}

test('Spectrum: the day, chapters and hours come out of the Mac engine', () => {
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  const at = (h, m) => noon.getTime() + ((h - 12) * 60 + m) * 60000, day = noon.getFullYear() + '-' + (noon.getMonth() + 1) + '-' + noon.getDate();
  const p = phone({'day.json': JSON.stringify({day, segments: [{from: at(0, 1), to: at(0, 31), host: 'figma.com', space: 'A'}, {from: at(0, 31), to: at(0, 41), host: 'youtube.com', space: 'B'}], moments: [], habits: {}, history: []})});
  const {PrismDay} = p.load('Model/day.js'), all = JSON.parse(PrismDay.view('', '[]')), a = JSON.parse(PrismDay.view('A', '[]'));
  assert.equal(all.active, 40 * 60000); assert.equal(a.active, 30 * 60000);
  assert.deepEqual(all.glance.kinds.map(k => k.kind), ['work', 'video']); assert.equal(all.glance.hours.length, 24); assert.equal(all.week.length, 7); assert.equal(all.chapters.length, 1);
  PrismDay.clear(); assert.equal(JSON.parse(PrismDay.view('', '[]')).active, 0); assert.equal(p.files['day.json'], 'null');
});
test('Spectrum: private pages are never counted', () => {
  const p = phone(), {PrismDay} = p.load('Model/day.js');
  PrismDay.presence('https://example.com/', 'private', 'secret'); PrismDay.moment(JSON.stringify([{url: 'https://example.com/', space: 'private', title: 'secret'}])); PrismDay.flush();
  assert.ok(!p.files['day.json'].includes('example'));
});
test('Focus: starts, extends, ends and reads what people type', () => {
  const p = phone(), {PrismDay} = p.load('Model/day.js');
  PrismDay.startFocus(25, 'www.figma.com', 'A'); let f = JSON.parse(PrismDay.focus()); assert.equal(f.length, 25 * 60000); assert.equal(f.host, 'figma.com');
  PrismDay.extendFocus(10); f = JSON.parse(PrismDay.focus()); assert.ok(f.length >= 35 * 60000 - 1000);
  PrismDay.stopFocus(); assert.equal(PrismDay.focus(), 'null'); assert.equal(JSON.parse(PrismDay.ask('odak 50')).minutes, 50); assert.equal(PrismDay.ask('focus group'), 'null'); assert.ok(p.events.length);
});

const {createICloudSync} = require('../../src/icloud-sync.cjs');
async function pair() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-sync-')), folder = path.join(dir, 'Prism', 'Sync'); fs.mkdirSync(folder, {recursive: true});
  const clock = {t: Date.now()}, mac = {bookmarks: [{id: 'm1', title: 'Figma', url: 'https://www.figma.com/', folder: 'Work', favorite: true, icon: 'custom'}, {id: 'm2', title: 'News', url: 'https://news.ycombinator.com/', folder: '', favorite: false}], folders: ['Work']};
  const sync = createICloudSync({root: folder, stateFile: path.join(dir, 'state.json'), read: () => mac, write: next => { mac.bookmarks = next.bookmarks; mac.folders = next.folders; }, tabs: () => [{title: 'Leica', url: 'https://leica-camera.com/'}], deviceName: async () => 'MacBook', now: () => clock.t});
  const {PrismSync} = phone().load('Continuity/sync.js'), device = {id: crypto.randomUUID(), name: 'iPhone'}, own = path.join(folder, device.id + '.json');
  const ios = {state: null, bookmarks: [], folders: [], devices: [], tabs: [{title: 'Prism', url: 'https://en.wikipedia.org/wiki/Prism'}], removed: []};
  ios.sync = () => { const docs = fs.readdirSync(folder).filter(f => f !== path.basename(own)).map(f => JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')));
    const out = JSON.parse(PrismSync.pass(JSON.stringify({device, state: ios.state, bookmarks: ios.bookmarks, folders: ios.folders, removed: ios.removed, docs, tabs: ios.tabs, now: clock.t})));
    Object.assign(ios, {state: out.state, bookmarks: out.bookmarks, folders: out.folders, devices: out.devices, removed: []}); fs.writeFileSync(own, JSON.stringify(out.doc)); };
  return {mac, ios, sync, tick: () => { clock.t += 60000; }};
}
test('Sync: bookmarks, folders and tabs go both ways with the Mac', async () => {
  const {mac, ios, sync, tick} = await pair();
  await sync.syncNow(); tick(); ios.sync();
  assert.deepEqual(ios.bookmarks.map(b => b.id), ['m1', 'm2']); assert.equal(ios.bookmarks[0].icon, 'custom'); assert.deepEqual(ios.folders, ['Work']); assert.equal(ios.devices[0].name, 'MacBook'); assert.equal(ios.devices[0].tabs[0].title, 'Leica');
  ios.bookmarks.push({id: 'p1', title: 'Leica', url: 'https://leica-camera.com/', folder: '', favorite: true}); ios.bookmarks[1].title = 'Hacker News'; tick(); ios.sync(); tick(); await sync.syncNow();
  assert.deepEqual(mac.bookmarks.map(b => b.title), ['Figma', 'Hacker News', 'Leica']); assert.equal(sync.remoteTabs()[0].name, 'iPhone'); assert.equal(sync.remoteTabs()[0].tabs[0].title, 'Prism');
});
test('Sync: a phone that lost its data never deletes on the Mac; a deletion on the phone does', async () => {
  const {mac, ios, sync, tick} = await pair();
  await sync.syncNow(); tick(); ios.sync(); ios.bookmarks = []; ios.folders = []; tick(); ios.sync();
  assert.equal(ios.bookmarks.length, 2); tick(); await sync.syncNow(); assert.equal(mac.bookmarks.length, 2);
  ios.removed = ['m2']; ios.bookmarks = ios.bookmarks.filter(b => b.id !== 'm2'); tick(); ios.sync(); tick(); await sync.syncNow(); assert.deepEqual(mac.bookmarks.map(b => b.id), ['m1']);
  mac.bookmarks = []; tick(); await sync.syncNow(); tick(); ios.sync(); assert.equal(ios.bookmarks.length, 0);
});

test('Turkish: every text in the app has one translation, from the Mac list or the phone\'s own', () => {
  // Two lines with the same key in a Swift dictionary stop the app at launch.
  const own = [...read('ios/Prism/Support/L10n.swift').matchAll(/^\s*"((?:[^"\\]|\\.)*)":/gm)].map(m => m[1]);
  assert.deepEqual(own.filter((k, i) => own.indexOf(k) !== i), []);
  const context = vm.createContext({}); vm.runInContext(read('src/locales.js'), context);
  const mac = new Set(JSON.parse(vm.runInContext('JSON.stringify(Object.keys(PrismLanguages.catalog).filter(k => PrismLanguages.catalog[k].tr))', context)));
  const files = fs.readdirSync(path.join(root, 'ios/Prism'), {recursive: true}).filter(f => f.endsWith('.swift') && !f.endsWith('L10n.swift'));
  const missing = files.flatMap(f => [...read('ios/Prism', f).matchAll(/\bTF?\("((?:[^"\\]|\\.)*)"/g)].map(m => m[1])).filter(k => !mac.has(k) && !own.includes(k));
  assert.deepEqual([...new Set(missing)], []);
});
test('Translate and Password Checkup use the Mac modules as they are', () => {
  const context = phone().load('Model/day.js'), run = code => vm.runInContext(code, context);
  assert.match(run("String(require('page-translate.cjs').pageSide)"), /^function pageSide\(\)\{[^]*window\.__prismT=/);
  const weak = (p, u, o) => run(`require('password-health.cjs').strength(${JSON.stringify(p)},{username:${JSON.stringify(u)},origin:${JSON.stringify(o)}}).weak`);
  assert.equal(weak('galatasaray1905', '', ''), true); assert.equal(weak('github-2024-x', 'me', 'https://github.com'), true); assert.equal(weak('vR7#qLm2!xTz9Kp', 'me', 'https://github.com'), false);
});
