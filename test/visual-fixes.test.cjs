// The visual fixes of January 2027 (real-app checks: PRISM_TEST_FLOW=visual-fixes-flow.cjs). Here, the parts that can be
// checked without the app: the own-page rule, the menu's macOS items, and that no menu or command name lacks a translation.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','src',name),'utf8');
const {ownPage,addressText}=require('../src/ui-logic.js');
// The catalog as the main process has it (every locale file some .cjs requires) and as the window has it (the ones
// index.html loads). Each is built afresh, so a name is judged by what that side really loads.
const srcDir=path.join(__dirname,'..','src');
function catalogOf(files,inWindow){for(const key of Object.keys(require.cache))if(/locales\.js$/.test(key))delete require.cache[key];
 const api=require('../src/locales.js');if(inWindow)globalThis.PrismLanguages=api;try{for(const f of files)require('../src/'+f);}finally{delete globalThis.PrismLanguages;}return api;}
const mainFiles=[...new Set(fs.readdirSync(srcDir).filter(f=>f.endsWith('.cjs')).flatMap(f=>[...read(f).matchAll(/require\('\.\/([\w-]+-locales\.js)'\)/g)].map(m=>m[1])))];
const windowFiles=[...read('index.html').matchAll(/<script src="([\w-]+-locales\.js)">/g)].map(m=>m[1]);
const inWindow=catalogOf(windowFiles,true),{catalog,translate}=catalogOf(mainFiles,false);
const roles=require('../src/menu-roles.cjs'),CODES=['tr','es','pt','fr','uk'];
const menuSource=()=>{const s=read('main.cjs'),i=s.indexOf('function setupMenu()');return s.slice(i,s.indexOf('\n}\n',i));};

test('Prism’s own pages are named, never printed as an address',()=>{
 for(const url of ['prism-notes://discover','prism-notes://release','prism-notes://arc','PRISM-NOTES://discover']){assert.ok(ownPage(url),url);assert.equal(addressText(url),'Prism');assert.equal(addressText(url,true),'','empty while typing, so the placeholder shows');}
 for(const url of ['https://example.com/a','http://prism-notes.example/','prism://new-tab','about:blank']){assert.ok(!ownPage(url),url);assert.equal(addressText(url),url);assert.equal(addressText(url,true),url);}
 assert.equal(addressText(undefined),'');assert.equal(addressText(null,true),'');assert.ok(!ownPage(''));});

test('every macOS item in the menu bar has a name in each language',()=>{
 const used=[...menuSource().matchAll(/\{role:'(\w+)'\}/g)].map(m=>m[1].toLowerCase());assert.ok(used.length>=14,'the menu template changed shape');
 for(const role of used){assert.ok(roles.NAMES[role],'no names for the '+role+' item');for(const code of CODES)assert.ok(roles.name(role,code).label,role+' in '+code);}
 for(const [role,row] of Object.entries(roles.NAMES)){assert.equal(row.length,5,role);assert.ok(row.every(s=>s&&s.trim()===s),role);}
 assert.deepEqual(roles.name('cut','en'),{},'English is left to macOS');assert.deepEqual(roles.name('windowMenu','tr'),{});assert.deepEqual(roles.name(undefined,'tr'),{});
 assert.equal(roles.name('selectAll','tr').label,'Tümünü Seç');assert.equal(roles.name('zoom','tr').label,'Büyüt','the window’s Zoom, not the page’s');});

test('every named menu item and every command has its five translations',()=>{
 const shown=[...menuSource().matchAll(/label:'((?:[^'\\]|\\.)+)'/g)].map(m=>m[1]).filter(l=>l!=='Prism'&&l!=='Tab ');
 const commands=require('../src/shortcut-keys.js').COMMANDS.map(c=>c.label);assert.ok(shown.length>40&&commands.length>20);
 // translate() ignores capitals (menus say "Reopen Closed Tab", Settings "Reopen closed tab"), so ask it, not the catalog's keys.
 const has=(api,label,code)=>api.translate(code,label)!==label||!!api.catalog[label]?.[code];
 assert.deepEqual([...new Set([...shown,...commands])].filter(label=>CODES.some(code=>!has({catalog,translate},label,code))),[],'the menu bar');
 // Settings → Keyboard lists the same commands in the window, which loads its own set of locale files.
 assert.deepEqual(commands.filter(label=>CODES.some(code=>!has(inWindow,label,code))),[],'Settings → Keyboard');
 for(const code of CODES)assert.notEqual(catalog['Clear View'][code],'Clear view','Clear view has a name in '+code);});

test('the catch-up strings: five translations each, the same placeholders, none already in the catalog file',()=>{
 const {add}=require('../src/catchup-locales.js'),base=read('locales.js');
 for(const [key,row] of Object.entries(add)){assert.equal(row.length,5,key);assert.ok(row.every(s=>s&&s.trim()===s),key);assert.ok(!base.includes('\n '+JSON.stringify(key)+': {'),'already in locales.js: '+key);
  for(const p of key.match(/\{\w+\}/g)||[])for(const text of row)assert.ok(text.includes(p),key+' → '+text);}
 // Shield has one name per language, wherever it is mentioned.
 for(const [key,value] of Object.entries(catalog))if(/\bShield\b/.test(key))for(const code of CODES)assert.ok(!/\bShield\b/.test(value[code]),code+': '+key);});

test('the Privacy Report and the theme notes are in the catalog, not in a Turkish-only table',()=>{
 const ui=read('privacy-report-ui.js');assert.ok(!/const TR=\{/.test(ui));
 // Every text handed to t(), also the two sides of t(one?'1 tracker':'{n} trackers').
 const used=[...ui.matchAll(/\bt\(((?:[^()]|\([^()]*\))*)\)/g)].flatMap(m=>[...m[1].matchAll(/'((?:[^'\\]|\\.)+)'/g)].map(q=>q[1])).filter(k=>/[A-Za-z]{3}/.test(k));assert.ok(used.length>=20,'found '+used.length);
 assert.deepEqual(used.filter(k=>!inWindow.catalog[k]),[]);
 const notes=[...read('theme-presets.js').matchAll(/note:'([^']+)'/g)].map(m=>m[1]);assert.ok(notes.length>=11);assert.deepEqual(notes.filter(n=>!inWindow.catalog[n]),[]);});

test('the window loads what these fixes need',()=>{
 const html=read('index.html');for(const file of ['design-locales.js','catchup-locales.js','own-pages.js'])assert.ok(html.includes(`<script src="${file}"></script>`),file);
 assert.ok(html.indexOf('own-pages.js')>html.indexOf('onboarding.js'),'own-pages.js wraps the icon rule that onboarding.js sets');
 const css=read('style.css');
 // A popover shows its list: Settings' own headings, cards and notes in the same pane stay out of it.
 assert.ok(css.includes('#preferences:not([data-mode=settings]) :is([data-pane=downloads],[data-pane=extensions])>:is(h3,.settings-group,.section-description){display:none}'));
 assert.ok(css.includes('img.site-icon[data-tone][src*="prism-glass"]{filter:none}'));
 // The Settings list scrolls inside the sidebar; the sidebar itself never does.
 assert.match(read('prefs.css'),/#prefs-nav \.prefs-cats\{[^}]*overflow-y:auto/);
 // The Tint label never shrinks or ends in an ellipsis.
 assert.match(read('controls.css'),/\.site-tint-row \.site-name\{overflow:visible;text-overflow:clip\}/);});
