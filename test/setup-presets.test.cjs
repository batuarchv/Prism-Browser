// The ready-made setups of the first launch (src/setup-presets.js) and their strings (src/setup-locales.js): every
// setup only uses icons, colours, accents, sites, settings and features Prism really has, and every string a person
// can see is there in all six languages.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const P=require('../src/setup-presets.js'),S=require('../src/spaces.cjs'),{prismPresets}=require('../src/theme-presets.js'),{setting,defaults}=require('../src/settings.cjs'),keys=require('../src/shortcut-keys.js');
const added=require('../src/setup-locales.js'),{catalog,translate}=require('../src/locales.js');const LANGS=['tr','es','pt','fr','uk'];

test('the lists match the rest of Prism',()=>{
 assert.deepEqual(P.ICONS,S.ICONS,'same 40 icons as spaces.cjs');assert.deepEqual(P.ACCENTS,prismPresets.map(p=>p.name));
 assert.deepEqual(P.ORDER,['everyday','designers','developers','students','teachers']);assert.deepEqual(Object.keys(P.PURPOSES),P.ORDER);
 const urls=new Set();for(const [key,s] of Object.entries(P.SITES)){assert.match(key,/^[a-z0-9]+$/);const u=new URL(s.url);assert.equal(u.protocol,'https:',key);assert.ok(!urls.has(s.url),key);urls.add(s.url);assert.ok(s.title&&s.title.length<=24,key);assert.match(s.color,/^#[0-9a-f]{6}$/,key);}
 assert.ok(urls.size>=40&&urls.size<=60);
 // The twelve everyday sites the favorites page has always offered are all here, with the same addresses.
 const ui=fs.readFileSync(path.join(__dirname,'../src/onboarding.js'),'utf8'),old=[...ui.matchAll(/\['([^']+)','(https:[^']+)','#[0-9a-f]{6}'\]/g)].map(m=>m[2]);
 for(const url of old)assert.ok(urls.has(url),url);
 for(const [key,f] of Object.entries(P.FEATURES)){assert.match(key,/^[a-z-]+$/);assert.ok(f.label.length<=52,f.label);if(f.command)assert.ok(keys.COMMANDS.some(c=>c.id===f.command),key+': '+f.command);if(f.accel)assert.equal(keys.normalizeAccel(f.accel),f.accel,key);}});

test('sites on one address keep their own drawn icons',()=>{
 const icons=require('../src/setup-icons.js'),keyOf=url=>Object.keys(P.SITES).find(k=>P.SITES[k].url===url),shared=P.sharedSites();
 assert.deepEqual(shared.map(keyOf).sort(),['docs','google','maps','sheets','slides']);
 const art=shared.map(url=>icons.src(keyOf(url)));assert.ok(art.every(Boolean));assert.equal(new Set(art).size,art.length,'each one looks different');
});

test('every ready-made setup is valid',()=>{
 for(const id of P.ORDER){const p=P.PURPOSES[id];assert.equal(p.id,id);
  assert.ok(p.spaces.length>=2&&p.spaces.length<=3,id);const names=new Set(),ids=[];
  for(const s of p.spaces){assert.ok(S.ICONS.includes(s.icon),id+' icon '+s.icon);assert.equal(S.spaceColor(s.color),s.color,id+' colour');assert.ok(s.name&&s.name.length<=32);assert.ok(!names.has(s.name));names.add(s.name);if(s.id)ids.push(s.id);if('making' in s)assert.equal(s.making,true);}
  assert.deepEqual([...ids].sort(),['personal','work'],id+' keeps both starting spaces');
  assert.ok(prismPresets.some(x=>x.name===p.accent),id+' accent');
  assert.ok(p.sites.length>=6&&p.sites.length<=10,id);assert.equal(new Set(p.sites).size,p.sites.length);for(const k of p.sites)assert.ok(P.SITES[k],id+' site '+k);
  for(const [k,v] of Object.entries(p.settings)){assert.equal(setting(k,v),v,id+' setting '+k);assert.notEqual(v,defaults[k],id+' '+k+' differs from the default');assert.doesNotMatch(k,/pass|bypass|priva|shield|theme|language|search|offer(Save)/i);}
  assert.equal(p.highlights.length,3,id);assert.equal(new Set(p.highlights).size,3);for(const h of p.highlights)assert.ok(P.featureOf(h),id+': '+h);}
 assert.equal(P.PURPOSES.designers.spaces[0].making,true,'the studio counts as making in Spectrum');});

test('phrases have one changing word and split in any language',()=>{
 assert.deepEqual(P.split('for {designers}'),{before:'for ',word:'designers',after:''});
 assert.deepEqual(P.split('{tasarımcılar} için'),{before:'',word:'tasarımcılar',after:' için'});
 assert.deepEqual(P.split('pour les {étudiants}'),{before:'pour les ',word:'étudiants',after:''});
 assert.deepEqual(P.split('plain'),{before:'',word:'plain',after:''});assert.deepEqual(P.split('a {b} {c}'),{before:'',word:'a {b} {c}',after:''});assert.deepEqual(P.split(undefined),{before:'',word:'',after:''});
 for(const phrase of [...P.ORDER.map(id=>P.PURPOSES[id].phrase),P.CUSTOM_PHRASE]){
  assert.equal((phrase.match(/\{[^{}]+\}/g)||[]).length,1,phrase);assert.match(phrase,/^for \{/);
  for(const lang of LANGS){const t=translate(lang,phrase);assert.notEqual(t,phrase,phrase+':'+lang);assert.equal((t.match(/\{[^{}]+\}/g)||[]).length,1,t);const parts=P.split(t);assert.ok(parts.word&&(parts.before||parts.after),t);}}
 for(const lang of LANGS)assert.equal(P.split(translate(lang,P.CUSTOM_PHRASE)).word,'…');});

test('every string a setup can show is translated, and only fills the catalog',()=>{
 const shown=new Set([P.CUSTOM_PHRASE,...P.EXAMPLES,...Object.values(P.FEATURES).map(f=>f.label)]);for(const p of Object.values(P.PURPOSES)){shown.add(p.phrase);for(const s of p.spaces)shown.add(s.name);for(const h of p.highlights)shown.add(h);}
 // The fields a setup can be made for (setup-catalog.cjs) name their own spaces.
 for(const f of require('../src/setup-catalog.cjs').FIELDS){shown.add(f.space.name);if(f.second)shown.add(f.second.name);}
 for(const key of shown){assert.ok(catalog[key],'missing: '+key);for(const lang of LANGS){assert.equal(typeof catalog[key][lang],'string',key+':'+lang);assert.ok(catalog[key][lang].trim(),key+':'+lang);}}
 for(const [key,row] of Object.entries(added)){assert.ok(shown.has(key),'unused string: '+key);for(const lang of LANGS){assert.equal(typeof row[lang],'string',key+':'+lang);assert.doesNotMatch(row[lang],/—|\s-\s/,'no dashes: '+row[lang]);}}
 // A translation the main catalog already has wins.
 const mine={'Studio':{tr:'KEEP',es:'x',pt:'x',fr:'x',uk:'x'}},context={PrismLanguages:{catalog:mine}};context.globalThis=context;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/setup-locales.js'),'utf8'),context);
 assert.equal(mine.Studio.tr,'KEEP');assert.ok(Object.keys(mine).length>40);
 assert.equal(translate('tr','for {designers}'),'{tasarımcılar} için');assert.match(translate('tr','Open, find or ask from one box'),/tek kutudan/);});

test('copy follows the house rules',()=>{
 for(const text of [...Object.values(P.FEATURES).map(f=>f.label),...Object.values(P.PURPOSES).flatMap(p=>p.spaces.map(s=>s.name))]){assert.doesNotMatch(text,/—|!|\.$/,text);assert.notEqual(text,text.toUpperCase(),text);assert.doesNotMatch(text,/seamless|unlock|game-chang|powerful|supercharge/i,text);}
 for(const row of Object.values(added))assert.doesNotMatch(row.tr,/\bBeam\b/,'Beam is Işın in Turkish');});

test('in a window it is the global PrismSetup, with nothing from Node or the page',()=>{
 const context={};context.globalThis=context;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/setup-presets.js'),'utf8'),context);
 assert.deepEqual(JSON.parse(JSON.stringify(context.PrismSetup.ORDER)),P.ORDER);assert.equal(context.PrismSetup.featureOf('boards').command,'board');assert.equal(context.PrismSetup.featureOf('Translate a page on this Mac').accel,'CmdOrCtrl+Alt+T');assert.equal(context.PrismSetup.featureOf('nope'),null);});
