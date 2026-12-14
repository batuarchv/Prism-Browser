// 0.64 first run: its strings (src/first-run-locales.js) cover every language, and only fill keys the main catalog
// doesn't have, so a translation in locales.js always wins.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/first-run-locales.js'),'utf8');
test('first-run strings cover each language and never replace the main catalog',()=>{
 const catalog={'Continue':{tr:'KEEP',es:'x',pt:'x',fr:'x',uk:'x'}};const context={PrismLanguages:{catalog}};context.globalThis=context;vm.runInNewContext(source,context);
 assert.equal(catalog.Continue.tr,'KEEP');assert.ok(Object.keys(catalog).length>40);
 for(const [key,row] of Object.entries(catalog))for(const lang of ['tr','es','pt','fr','uk'])assert.equal(typeof row[lang],'string',key+':'+lang);
 for(const key of ['Bring your things','Make it yours','Pick your favorites','You’re all set','Add {n} Favorites'])assert.ok(catalog[key],key);
 assert.match(catalog['Add {n} Favorites'].tr,/\{n\}/);});
test('every string the first run shows has a translation',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../src/onboarding.js'),'utf8');const catalog={};const context={PrismLanguages:{catalog}};context.globalThis=context;vm.runInNewContext(source,context);
 const {catalog:main}=require('../src/locales.js');const used=[...ui.matchAll(/frT\('([^']+)'\)/g),...ui.matchAll(/(?:title|sub|next):'([^']+)'/g)].map(m=>m[1]);
 for(const key of used)assert.ok(catalog[key]||main[key],'missing translation: '+key);});
