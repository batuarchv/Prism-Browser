// The phone's JavaScript layer, run the way JavaScriptCore runs it: a bare context with only the __ functions.
// Sync is checked against the Mac app's real createICloudSync, over a shared folder. Run: node --test ios/Tests/
const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const root = path.join(__dirname, '../..'), read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
function phone(files = {}) {
  const events = [], context = vm.createContext({
    // The app's bundle is flat: the Mac's files from src and the phone's own (Support) sit side by side.
    __source: name => { for (const dir of ['src', 'ios/Prism/Support']) try { return read(dir, name); } catch {} return null; },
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
test('Spectrum: the day of the Mac joins this one, by the name of the space, and leaves with the Mac', () => {
  const noon = new Date(); noon.setHours(0, 5, 0, 0); const at = m => noon.getTime() + m * 60000, day = noon.getFullYear() + '-' + (noon.getMonth() + 1) + '-' + noon.getDate();
  const p = phone({'day.json': JSON.stringify({day, segments: [{from: at(0), to: at(10), host: 'figma.com', space: 'AB-1'}], moments: [], habits: {}, history: []})}), {PrismDay} = p.load('Model/day.js');
  PrismDay.names(JSON.stringify({'AB-1': 'İş'})); const own = JSON.parse(JSON.parse(PrismDay.records('11111111-2222-3333-4444-555555555555'))[0]); assert.deepEqual(own.segments, [[at(0), at(10), 'figma.com', 'İş', 0]]);
  PrismDay.setOther('00000000-0000-0000-0000-000000000000', JSON.stringify({day, segments: [[at(10), at(30), 'github.com', 'Work', 0], [at(30), at(40), 'x.com', 'Personal', 0]], days: []}));
  assert.equal(JSON.parse(PrismDay.view('AB-1', '[]')).active, 30 * 60000); assert.equal(JSON.parse(PrismDay.view('', '[]')).active, 40 * 60000); assert.equal(JSON.parse(PrismDay.records('1')).length, 2);
  PrismDay.forgetOthers(); assert.equal(JSON.parse(PrismDay.view('', '[]')).active, 10 * 60000);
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

test('Sync over Wi-Fi: scan, trade, and go quiet once both sides have everything', async () => {
  const {createIntegrations} = require('../../src/integrations.cjs'), {ask, readCode, raw} = require('../../test/phone-client.cjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-link-'));
  const lib = {bookmarks: [{id: 'm1', title: 'Figma', url: 'https://www.figma.com/', folder: 'Work', favorite: true, icon: 'custom'}], folders: ['Work']};
  const mac = createIntegrations({app: {}, userData: dir, settings: () => ({}), readLibrary: () => structuredClone(lib), writeLibrary: next => Object.assign(lib, next), platform: 'darwin', tabs: () => [{title: 'Leica', url: 'https://leica-camera.com/', space: 'personal'}],
    signing: {current: () => ({signed: false}), check: async () => {}}, syncRoot: path.join(dir, 'Drive', 'Prism', 'Sync'), name: async () => 'MacBook'});
  await mac.start(); const code = await readCode(() => mac.action('integration-phone-code')); await new Promise(r => setTimeout(r, 50));
  const {PrismSync} = phone().load('Continuity/sync.js'), device = {id: crypto.randomUUID(), name: 'iPhone'}, link = await ask(+code.p, raw(code.i), raw(code.k), {op: 'link', device});
  const ios = {state: null, bookmarks: [{id: 'p1', title: 'Phone', url: 'https://phone.example/', folder: '', favorite: false}], folders: [], removed: [], docs: [], have: '', sent: ''}, bare = d => JSON.stringify({...d, at: 0});
  // As MacSync.swift does it: work out the phone's list, trade, join what came back.
  const round = async () => {
    const now = Date.now(), pass = () => JSON.parse(PrismSync.pass(JSON.stringify({device, state: ios.state, bookmarks: ios.bookmarks, folders: ios.folders, removed: ios.removed, docs: ios.docs, tabs: [], now})));
    let out = pass(); const doc = bare(out.doc) === ios.sent ? null : out.doc, r = await ask(+code.p, raw(link.id), raw(link.key), {op: 'sync', have: ios.have, doc}); if (doc) ios.sent = bare(doc);
    if (r.docs) { ios.docs = r.docs; ios.have = r.have; out = pass(); } Object.assign(ios, {state: out.state, bookmarks: out.bookmarks, folders: out.folders, removed: []}); return {doc: !!doc, docs: !!r.docs};
  };
  try {
    assert.deepEqual(await round(), {doc: true, docs: true}); assert.deepEqual(ios.bookmarks.map(b => b.id).sort(), ['m1', 'p1']); assert.equal(ios.bookmarks.find(b => b.id === 'm1').icon, 'custom'); assert.deepEqual(lib.bookmarks.map(b => b.id).sort(), ['m1', 'p1']);
    await round(); assert.deepEqual(await round(), {doc: false, docs: false}, 'nothing new, nothing sent');
    ios.removed = ['m1']; ios.bookmarks = ios.bookmarks.filter(b => b.id !== 'm1'); await round(); assert.deepEqual(lib.bookmarks.map(b => b.id), ['p1']);
    lib.bookmarks[0].title = 'Renamed on the Mac'; await mac.action('integration-sync-now'); await round(); assert.equal(ios.bookmarks[0].title, 'Renamed on the Mac');
  } finally { mac.stop(); }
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

test('Passkeys: pages see the same thing on the phone as on the Mac', () => {
  const mac = read('src/page-preload.cjs'), start = mac.indexOf('executeJavaScript(`(()=>{const c=navigator.credentials,P=') + 'executeJavaScript('.length, end = mac.indexOf('`)', start) + 1;
  assert.equal(read('ios/Prism/Web/passkeys-page.js').replace(/^(\/\/.*\n)+/, '').trim(), vm.runInNewContext(mac.slice(start, end)).trim());
});
test('Cards and contacts: the Mac\'s form code runs in the phone\'s engine', () => {
  const context = phone().load('Model/day.js'), script = payload => vm.runInContext(`require('autofill-fields.cjs').fillScript(${JSON.stringify(payload)})`, context);
  for (const payload of [{probe: true}, {kind: 'card', allowNumber: true, data: {number: '4111111111111111'}}, {kind: 'contact', data: {name: 'Ada'}}]) assert.doesNotThrow(() => new vm.Script(script(payload)));
});
test('Passwords: a site is told apart the way the Mac does it, with the Public Suffix List', () => {
  const context = phone().load('Model/day.js'), site = host => vm.runInContext(`require('site-key.cjs').siteKey(${JSON.stringify(host)})`, context);
  assert.equal(vm.runInContext("require('site-key.cjs').listed", context), true, 'the list is in the app');
  for (const [host, is] of [['www.apple.com', 'apple.com'], ['appleid.apple.com', 'apple.com'], ['ada.github.io', 'ada.github.io'], ['bob.github.io', 'bob.github.io'], ['shop.example.com.tr', 'example.com.tr'], ['www.bbc.co.uk', 'bbc.co.uk'],
    ['a.pythonanywhere.com', 'a.pythonanywhere.com'], ['b.pythonanywhere.com', 'b.pythonanywhere.com'], ['one.pages.dev', 'one.pages.dev'], ['two.web.app', 'two.web.app'], ['localhost', 'localhost'], ['192.168.1.1', '192.168.1.1'], ['Login.Example.COM', 'example.com']]) assert.equal(site(host), is, host);
  // The phone asks this file for every host; Passwords.swift no longer has a rule of its own.
  const swift = read('ios/Prism/Model/Passwords.swift'); assert.match(swift, /require\('site-key\.cjs'\)\.siteKey/); assert.doesNotMatch(swift, /parts\.suffix\(2\)/);
  assert.match(read('ios/project.yml'), /src\/site-key\.cjs/);
  // Passkeys ask the same file whether a name is one that other people register under.
  const shared = host => vm.runInContext(`require('site-key.cjs').publicSuffix(${JSON.stringify(host)})`, context);
  for (const host of ['co.uk', 'github.io', 'com']) assert.equal(shared(host), true, host);
  for (const host of ['bbc.co.uk', 'ada.github.io', 'apple.com']) assert.equal(shared(host), false, host);
  assert.match(read('ios/Prism/Model/Passkeys.swift'), /host\.hasSuffix\("\." \+ rpId\) && !PasswordVault\.publicSuffix\(rpId\)/);
});
test('Passwords: a login is only put into a secure page of the site it was asked for', () => {
  const swift = read('ios/Prism/Model/Passwords.swift'), script = read('ios/Prism/Web/passwords-page.js');
  assert.match(swift, /static let script = JSRuntime\.resource\("passwords-page\.js"\)/);
  const page = (protocol, hostname, focused = true) => { let value = ''; const listeners = {};
    class HTMLInputElement {} Object.defineProperty(HTMLInputElement.prototype, 'value', {set(v) { value = v; }, get() { return value; }, configurable: true});
    const scope = {querySelectorAll: q => q === 'input[type=password]' ? [field] : []}, field = Object.assign(new HTMLInputElement(), {type: 'password', name: '', id: '', isConnected: true, dispatchEvent() {}, getAttribute: () => null, closest: () => null,
      getRootNode: () => scope, getClientRects: () => [1], getBoundingClientRect: () => ({width: 200, height: 30})});
    const context = vm.createContext({location: {protocol, hostname}, HTMLInputElement, HTMLTextAreaElement: class {}, Event: class {}, Node: {DOCUMENT_POSITION_FOLLOWING: 4}, getComputedStyle: () => ({visibility: 'visible', opacity: '1'}), addEventListener: (name, run) => { listeners[name] = run; }});
    vm.runInContext('var window=globalThis;' + script, context); if (focused) listeners.focusin({composedPath: () => [field]});
    return {fill: (...a) => vm.runInContext(`__prismFill(${a.map(x => JSON.stringify(x)).join(',')})`, context), value: () => value}; };
  let p = page('https:', 'login.example.com'); p.fill('ada', 'secret', 'login.example.com'); assert.equal(p.value(), 'secret');
  p = page('https:', 'other.example.net'); p.fill('ada', 'secret', 'login.example.com'); assert.equal(p.value(), '', 'the frame has moved on');
  p = page('http:', 'login.example.com'); p.fill('ada', 'secret', 'login.example.com'); assert.equal(p.value(), '', 'not a secure page');
  p = page('https:', 'login.example.com', false); p.fill('ada', 'secret', 'login.example.com'); assert.equal(p.value(), '', 'nobody is in a field');
  // The site a message is about comes from WebKit's frame, and a page that is not https gets no offer.
  assert.match(swift, /frame\.securityOrigin/); assert.match(swift, /origin\.protocol == "https"/); assert.doesNotMatch(swift, /m\["host"\]/);
  assert.match(swift, /evaluateJavaScript\([^\n]*in: frame, in: Self\.world\)/);
});
test('Your Mac: a page can\'t offer a Mac to sync with, and a linked Mac stays until it is disconnected', () => {
  assert.match(read('ios/Prism/Web/TabSession.swift'), /handleOpenURL\(url, fromPage: true\)/);
  assert.match(read('ios/Prism/Model/BrowserStore.swift'), /case "link": if !fromPage \{/);
  const offer = /func offer\(_ url: URL\) async \{([^]*?)\n    \}/.exec(read('ios/Prism/Continuity/MacSync.swift'))[1];
  assert.ok(offer.indexOf('saved.link, problem != .unknownLink') > 0 && offer.indexOf('saved.link, problem != .unknownLink') < offer.indexOf('Dialogs.confirm'), 'checked before anything is asked');
});

test('Sign-ins: the phone names sites the way the Mac does', () => {
  const swift = read('ios/Prism/Continuity/SignIns.swift'), list = JSON.parse('[' + /\[("com"[^\]]+)\]/.exec(swift)[1] + ']');
  const {site} = require('../../src/direct-sync.cjs');
  for (const second of list) assert.equal(site(`www.shop.${second}.tr`), `shop.${second}.tr`);
  assert.equal(site('www.shop.example.tr'), 'example.tr');
});

test('the iPhone and the Mac share one app icon, with its own clear and tinted look', () => {
  const files = dir => fs.readdirSync(path.join(root, dir, 'Assets')).sort().map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, dir, 'Assets', f))).digest('hex')]);
  assert.deepEqual(files('ios/Prism/AppIcon.icon'), files('assets/Prism-current.icon'));
  assert.equal(read('ios/Prism/AppIcon.icon/icon.json'), read('assets/Prism-current.icon/icon.json'));
  const layer = JSON.parse(read('assets/Prism-current.icon/icon.json')).groups[0].layers[0];
  assert.ok(layer['image-name-specializations'].some(s => s.appearance === 'tinted'), 'Clear and Tinted use the white pyramid');
});
