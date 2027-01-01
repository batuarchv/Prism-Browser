// The Prism Handbook's words (handbook-content.js, handbook-locales.js). A page of the book is small and fixed, so
// the copy has to keep its shape: short titles, one to three sentences, keys that exist, a Try it that only opens
// something, a Settings path that is really there, and all of it in six languages.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','src',name),'utf8');
const api=require('../src/locales.js'),inBase=new Set(Object.keys(api.catalog));   // what locales.js has by itself
const book=require('../src/handbook-content.js'),added=require('../src/handbook-locales.js');
const keys=require('../src/shortcut-keys.js'),discover=require('../src/discover.cjs');
const {CHAPTERS,RULES,BOOK,CHROME,TRY}=book,CODES=['tr','es','pt','fr','uk'],ID=/^[a-z0-9-]+$/;
const commandIds=new Set(keys.COMMANDS.map(c=>c.id)),defaults=keys.current({});
const sentences=text=>(text.match(/[.?](?=\s|$)/g)||[]).length;

// Every string a person reads, with the kind of place it sits in (the kind decides how long it may be).
const strings=new Map(),say=(text,kind)=>{if(!strings.has(text))strings.set(text,kind);};
for(const [,title] of CHAPTERS)say(title,'label');
for(const r of RULES){say(r.title,'title');say(r.text,'text');if(r.note)say(r.note,'note');if(r.where)say(r.where,'label');
 for(const k of r.keys)if(!commandIds.has(k)&&/[a-z]{2}/.test(k))say(k,'label');}
for(const s of [BOOK.title,BOOK.edition,BOOK.by,BOOK.titlePage,BOOK.titleSub,BOOK.keysTitle,BOOK.end.title,BOOK.end.link[0],...BOOK.keys.map(k=>k[0]),...CHROME])say(s,'label');
say(BOOK.rule0.title,'title');for(const s of [...BOOK.preface,BOOK.rule0.text,BOOK.end.text])say(s,'text');
// A string's five translations: from handbook-locales.js, or from locales.js when Prism already had the words.
const rowOf=text=>added[text]||(inBase.has(text)?api.catalog[text]:null);

test('the book has its pages: seven chapters, the rules in their order, the keys and a last page',()=>{
 assert.equal(CHAPTERS.length,7);assert.equal(new Set(CHAPTERS.map(c=>c[0])).size,7);for(const [id,title] of CHAPTERS){assert.match(id,ID);assert.ok(title);}
 assert.ok(RULES.length>=34&&RULES.length<=40,'34 to 40 rules, got '+RULES.length);
 // Rules come chapter by chapter, in the order of the contents page, and no chapter is empty.
 const order=CHAPTERS.map(c=>c[0]),seen=[...new Set(RULES.map(r=>r.chapter))];assert.deepEqual(seen,order);
 assert.deepEqual(RULES.map(r=>order.indexOf(r.chapter)),RULES.map(r=>order.indexOf(r.chapter)).sort((a,b)=>a-b),'a chapter’s rules sit together');
 assert.equal(BOOK.title,'Prism Handbook');assert.match(BOOK.by,/small glass pyramid/);assert.ok(BOOK.edition&&BOOK.titlePage&&BOOK.titleSub&&BOOK.keysTitle);
 assert.equal(BOOK.preface.length,2);assert.ok(BOOK.rule0.title&&BOOK.rule0.text);assert.ok(sentences(BOOK.rule0.text)<=3&&BOOK.rule0.text.length<=230);
 assert.ok(BOOK.end.title&&BOOK.end.text);assert.equal(BOOK.end.link[1],'https://github.com/batuarchv/Prism-Browser');assert.equal(book.URL,'prism-notes://handbook');
 for(const s of ['What’s inside','Preface','Rule','Try it','See it larger','Chapters','Page','Next page','Previous page','Close','Back cover','Open the Prism Handbook','Oh. You found me.'])assert.ok(CHROME.includes(s),s);
 assert.equal(new Set(CHROME).size,CHROME.length);});

test('every rule fits its page',()=>{
 const fields=['id','chapter','title','text','keys','where','note','shot','doodle','try'],chapters=new Set(CHAPTERS.map(c=>c[0]));
 for(const r of RULES){
  for(const f of ['id','chapter','title','text','shot','doodle'])assert.equal(typeof r[f],'string',r.id+' '+f);
  for(const f of Object.keys(r))assert.ok(fields.includes(f),r.id+' has an unknown field: '+f);
  assert.ok(chapters.has(r.chapter),r.id+' chapter');for(const f of ['id','shot','doodle'])assert.match(r[f],ID,r.id+' '+f);
  const words=r.title.split(/\s+/);assert.ok(words.length>=2&&words.length<=5,r.id+': a title is two to five words');assert.ok(r.title.length<=34,r.id+' title is long');
  assert.match(r.title,/^[A-Z]/,r.id);assert.doesNotMatch(r.title,/[.:]$/,r.id);
  // Sentence case: after the first word only Prism's own names keep a capital.
  for(const w of words.slice(1))assert.ok(!/^[A-Z]/.test(w)||['Beam','Shield'].includes(w),r.id+': sentence case, not “'+w+'”');
  assert.ok(r.text.length<=230,r.id+' text is '+r.text.length);assert.ok(sentences(r.text)>=1&&sentences(r.text)<=3,r.id+': one to three sentences');
  assert.ok(Array.isArray(r.keys)&&r.keys.length<=3,r.id+' keys');
  if('note' in r)assert.ok(r.note&&r.note.length<=60,r.id+' note');
  if('where' in r)assert.match(r.where,/^(Settings|View)( → [A-Z][A-Za-z &]+){1,2}$/,r.id+' where');}
 for(const f of ['id','shot','doodle','title','text'])assert.equal(new Set(RULES.map(r=>r[f])).size,RULES.length,'every '+f+' is its own');
 const notes=RULES.filter(r=>r.note).length;assert.ok(notes>=RULES.length/4&&notes<=RULES.length/2,'about a third of the rules carry a note, got '+notes);});

test('the pyramid speaks plainly',()=>{
 for(const file of ['handbook-content.js','handbook-locales.js'])assert.doesNotMatch(read(file),/[—―]/,file+' has an em-dash');
 for(const text of strings.keys()){
  assert.doesNotMatch(text,/[!¡]/,text);assert.doesNotMatch(text,/["']/,'typographic quotes, as in the rest of Prism: '+text);
  assert.doesNotMatch(text,/\b(seamless|powerful|blazing|revolutionary|effortless|supercharge|next-gen|game-chang|cutting-edge|unleash|delight)/i,text);}});

test('every key in the book is a real one',()=>{
 const main=read('main.cjs'),menuKey=label=>keys.display(new RegExp("label:'"+label+"',accelerator:'([^']+)'").exec(main)?.[1]||'',true);
 // What is not a command of Settings → Keyboard is written out, and has to be true some other way.
 const written={'⇧ click':true,'⌃ 1–9':keys.RESERVED.includes('Control+1')&&keys.RESERVED.includes('Control+9')&&main.includes("accelerator:'Control+'+(i+1)"),
  [menuKey('Translate Page')]:true,[menuKey('Add to Reading List')]:true};
 assert.ok(written['⌥⌘T']&&written['⇧⌘D'],'Translate Page and Add to Reading List keep their menu keys');
 for(const r of RULES)for(const k of r.keys){
  if(ID.test(k)){assert.ok(commandIds.has(k),r.id+': no command called '+k);assert.ok(defaults[k],r.id+': '+k+' has no key until a person gives it one');assert.ok(keys.label({},k),k);}
  else assert.ok(written[k],r.id+': '+k+' is not a key Prism has');}
 assert.ok(BOOK.keys.length>=12&&BOOK.keys.length<=18);assert.equal(new Set(BOOK.keys.map(k=>k[0])).size,BOOK.keys.length);assert.equal(new Set(BOOK.keys.map(k=>k[1])).size,BOOK.keys.length);
 for(const [label,id] of BOOK.keys){assert.ok(label,id);assert.ok(commandIds.has(id),'no command called '+id);assert.ok(defaults[id],id+' has no key by default');}
 // A key a person cleared shows nothing, so the page can leave that chip out.
 assert.equal(keys.label({beam:''},'beam'),'');assert.equal(keys.label({},'⇧ click'),'⇧ click');});

test('Try it only opens something',()=>{
 assert.ok(TRY.length);for(const cmd of TRY)assert.ok(discover.COMMANDS.includes(cmd),cmd+' is not a command a Prism page may run');
 const tried=RULES.filter(r=>r.try);assert.ok(tried.length>=3);for(const r of tried)assert.ok(TRY.includes(r.try),r.id+': '+r.try);});

test('every “where” is a place that exists',()=>{
 const prefs=read('prefs-ui.js'),main=read('main.cjs'),groups=new Map();
 for(const [,name,tabs] of prefs.matchAll(/\{id:'[\w-]+',name:'([^']+)',icon:'[\w-]+',tabs:\[((?:\['[\w-]+','[^']+'\],?)+)\]\}/g))groups.set(name,[...tabs.matchAll(/\['[\w-]+','([^']+)'\]/g)].map(m=>m[1]));
 assert.ok(groups.size>=8,'Settings changed shape');
 const places=RULES.filter(r=>r.where);assert.ok(places.length>=12,'rules about a choice say where it lives');
 for(const r of places){const [root,group,tab]=r.where.split(' → ');
  // The View menu's Design Tools submenu is built in design-tools.cjs (appMenu) and placed by main.cjs.
  if(root==='View'){assert.ok(/\{label:'View',submenu:\[.*designTools\.appMenu\(\)/s.test(main)&&read('design-tools.cjs').includes("appMenu(){return {label:'"+group+"'"),r.id+': no '+r.where);continue;}
  assert.ok(groups.has(group),r.id+': Settings has no '+group);if(tab)assert.ok(groups.get(group).includes(tab),r.id+': '+group+' has no '+tab);}});

test('every string reads in Turkish, Spanish, Portuguese, French and Ukrainian',()=>{
 const limit={text:300,title:40,note:70,label:60},holes=text=>(text.match(/\{\w+\}/g)||[]).sort().join();
 assert.ok(strings.size>140);
 for(const [text,kind] of strings){const row=rowOf(text);assert.ok(row,'no translations for: '+text);
  for(const code of CODES){const said=row[code];assert.ok(said&&said.trim()===said,code+': '+text);
   assert.ok(said.length<=limit[kind],code+' is '+said.length+' long: '+said);assert.equal(holes(said),holes(text),code+': '+text);
   assert.doesNotMatch(said,/[—―!¡"']/,code+': '+said);}}
 // No two strings may come out the same in one language: a copied row is the usual way a translation goes missing.
 for(const code of CODES){const from=new Map();for(const text of strings.keys()){const said=rowOf(text)[code];assert.ok(!from.has(said),code+': “'+said+'” stands for both “'+from.get(said)+'” and “'+text+'”');from.set(said,text);}}
 // The file holds the book's strings and nothing else, each with all five, and none that locales.js already has.
 for(const [text,row] of Object.entries(added)){assert.ok(strings.has(text),'not in the book: '+text);assert.deepEqual(Object.keys(row),CODES,text);assert.ok(!inBase.has(text),'locales.js already has: '+text);}
 for(const text of strings.keys())assert.ok(api.catalog[text],'the catalog has: '+text);});

test('the translations use Prism’s own names',()=>{
 // The window's catalog (every locale file index.html loads) is where Settings and the menus get their names.
 globalThis.PrismLanguages=api;try{for(const [,file] of read('index.html').matchAll(/<script src="([\w-]+-locales\.js)">/g))require('../src/'+file);}finally{delete globalThis.PrismLanguages;}
 const t=api.translate,fold=(s,code)=>s.toLocaleLowerCase(code).replace(/…$/,'');
 // A path is the same names Settings and the menu bar show, in the same order.
 for(const r of RULES)if(r.where)for(const code of CODES)assert.equal(added[r.where][code],r.where.split(' → ').map(part=>t(code,part)).join(' → '),code+': '+r.where);
 // A feature keeps the name it has everywhere else. In Turkish the Beam is Işın, never Beam.
 const named={beam:['Beam'],tidy:['Tidy Tabs','Archived'],spectrum:['Spectrum'],focus:['Focus','Spectrum'],glass:['Liquid Glass','Clear','Tinted','Page light'],layout:['Favorites','Clear view'],
  'site-look':['Erase elements'],reader:['Reader','Translate Page','Reading List'],'color-fonts':['Pick Color','Inspect Fonts'],preview:['Device Preview','Mockup Overlay','Send Image To'],
  shield:['Privacy Report'],private:['Stay signed in','Bypass censorship'],passwords:['Password Checkup'],extensions:['Agents'],play:['Picture in Picture']};
 for(const [id,names] of Object.entries(named)){const r=RULES.find(r=>r.id===id);assert.ok(r,id);
  for(const name of names)for(const code of CODES){const theirs=t(code,name);assert.ok(theirs!==name||api.catalog[name],'Prism has no '+code+' name for '+name);
   assert.ok(fold(rowOf(r.title)[code]+' '+rowOf(r.text)[code],code).includes(fold(theirs,code)),code+' '+id+': “'+name+'” is “'+theirs+'” in Prism');}}
 for(const text of strings.keys())assert.doesNotMatch(rowOf(text).tr,/\bBeam\b/,'Işın in Turkish: '+text);
 assert.equal(rowOf('Ask the Beam').tr,'Işın’a sor');assert.equal(t('tr','Prism Handbook'),'Prism El Kitabı');});
