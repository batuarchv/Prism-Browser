// The field catalog of the first launch (src/setup-catalog.cjs and its three parts): every site is a real https
// address said once, every field names sites, icons, features and colours Prism has, the words someone types find the
// right field (and not a wrong one), and what Apple Intelligence is handed fits the model on this Mac.
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/setup-catalog.cjs'),P=require('../src/setup-presets.js'),marks=require('../src/setup-marks.cjs'),base=require('../src/setup-icons.js');
const LANGS=['tr','es','pt','fr','uk'];

test('every site is a plain, single, safe entry',()=>{
 assert.deepEqual(C.problems,[]);const keys=Object.keys(C.SITES),urls=new Set();assert.ok(keys.length>1500,'about 1,800 sites');
 for(const key of Object.keys(P.SITES))assert.deepEqual({title:C.SITES[key].title,url:C.SITES[key].url,color:C.SITES[key].color},P.SITES[key],'an everyday site stays as it was: '+key);
 for(const key of keys){const s=C.SITES[key];assert.match(key,/^[a-z0-9]+$/);const u=new URL(s.url);assert.equal(u.protocol,'https:',key);assert.equal(u.username+u.password+u.port,'',key);assert.ok(!urls.has(s.url),'same address twice: '+key);urls.add(s.url);
  assert.ok(s.title&&s.title.length<=26&&s.title===s.title.trim(),key+': '+s.title);assert.match(s.color,/^#[0-9a-f]{6}$/,key);assert.ok(s.note&&s.note.length<=64,key+' needs a short note');assert.doesNotMatch(s.title+s.note,/[<>{}|"\\]|—/,key);}
 // Nothing that lives off other people's work without paying them.
 for(const bad of ['scihub','libgen','annasarchive','nyaa','zlibrary','fitgirl','1337x','thepiratebay'])assert.equal(C.site(bad),null);
 assert.ok(!keys.some(k=>/sci-?hub|libgen|annas-archive|nyaa\.|z-lib|piratebay|1337x/.test(C.SITES[k].url)));
 assert.equal(C.site('__proto__'),null);assert.equal(C.site('constructor'),null);assert.equal(C.site(5),null);assert.equal(C.field('toString'),null);});

test('every field uses only what Prism has',()=>{
 const used=new Set(),ids=new Set();assert.ok(C.FIELDS.length>120);
 for(const f of C.FIELDS){assert.match(f.id,/^[a-z0-9]+$/);assert.ok(!ids.has(f.id));ids.add(f.id);assert.ok(f.name&&f.name.length<=48,f.id);assert.ok(P.PURPOSES[f.like],f.id);assert.ok(P.ACCENTS.includes(f.accent),f.id);
  assert.ok(P.ICONS.includes(f.space.icon),f.id);if(f.second)assert.ok(P.ICONS.includes(f.second.icon),f.id);assert.equal(f.features.length,3,f.id);for(const k of f.features)assert.ok(P.FEATURES[k],f.id+': '+k);
  assert.ok(f.sites.length>=6,f.id+' has too few sites');assert.equal(new Set(f.sites).size,f.sites.length,f.id+' names a site twice');for(const k of [...f.sites,...Object.values(f.local).flat()]){assert.ok(C.SITES[k],f.id+' names an unknown site: '+k);used.add(k);}
  for(const o of f.over)assert.ok(C.field(o),f.id+' steps over an unknown field: '+o);assert.ok(f.words.length,f.id);for(const w of f.words)assert.ok(w.parts.length&&w.parts.every(Boolean),f.id);}
 for(const key of Object.keys(C.SITES))assert.ok(used.has(key)||P.SITES[key],'no field uses '+key);
 // The model reads the fields as one short list.
 const lines=C.fieldLines();assert.equal(lines.length,C.FIELDS.length);assert.ok(JSON.stringify(lines).length<9000,'the list fits the on-device model');for(const l of lines)assert.match(l,/^[a-z0-9]+: \S/);});

test('the words someone types find their field',()=>{
 const is=(text,...ids)=>assert.deepEqual(C.match(text),ids,text);
 // Games.
 is('gamer','gamer');is('oyuncu','gamer');is('game developer','gamedev');is('oyun geliştirici','gamedev');is('competitive valorant player','esports','valorant');is('League of Legends','lol');is('twitch streamer','streamer');is('yayıncı','streamer');
 is('speedrunner','speedrun');is('satranç','chess');is('sim racer','simracing');is('vtuber','vtuber');is('D&D dungeon master','tabletop');is('donanım meraklısı','pchardware');is('football fan','football');is('anime','anime');
 // Making things.
 is('graphic designer','graphic');is('grafik tasarımcı','graphic');is('UX designer','uiux');is('ui/ux','uiux');is('product designer','uiux');is('designer','designer');is('дизайнер','designer');is('tasarımcı','designer');is('creative director','designer');is('art director','graphic');
 is('illustrator','illustrator');is('çizer','illustrator');is('concept artist','illustrator');is('3D artist','artist3d');is('vfx artist','artist3d');is('makeup artist','beauty');is('motion designer','motion');is('video editor','videoeditor');is('film editor','videoeditor');is('colorist','videoeditor');
 is('filmmaker','filmmaker');is('yönetmen','filmmaker');is('film director','filmmaker');is('photographer','photographer');is('fotoğrafçı','photographer');is('düğün fotoğrafçısı','photographer');is('wedding planner','events');is('music producer','producer');is('beatmaker','producer');is('DJ','dj');is('müzisyen','musician');
 is('journalist','journalist');is('gazeteci','journalist');is('copywriter','copywriter');is('çevirmen','translator');is('mimar','architect');is('iç mimar','interior');is('fashion designer','fashion');is('youtuber','creator');is('içerik üreticisi','creator');is('sound designer','producer');is('ses mühendisi','producer');
 is('industrial designer','industrialdesign');is('web designer','webdesign');is('senarist','screenwriter');is('pixel artist','pixelart');is('actor','actor');is('marangoz','woodworking');is('seramik','ceramics');is('kuaför','hair');
 // Work.
 is('developer','developer');is('yazılım mühendisi','developer');is('software engineer','developer');is('frontend developer','frontend');is('iOS developer','mobiledev');is('data scientist','datascience');is('AI researcher','datascience');is('devops','devops');is('IT','itadmin');is('siber güvenlik uzmanı','security');
 is('elektronik mühendisi','electronics');is('makine mühendisi','engineer');is('MÜHENDİS','engineer');is('PhD student','researcher');is('biologist','biology');is('doktor','doctor');is('aile hekimi','doctor');is('tıp öğrencisi','medstudent');is('hemşire','nurse');is('eczacı','pharmacist');is('diş hekimi','dentist');
 is('psikolojik danışman','psychologist');is('emlak danışmanı','realestate');is('avukat','lawyer');is('abogada','lawyer');is('stajyer avukat','lawyer');is('mali müşavir','accountant');is('borsa','investor');is('kripto','crypto');is('insan kaynakları','hr');is('danışman','consultant');is('girişimci','founder');is('CEO','founder');
 is('product manager','pm');is('dijital pazarlama','marketer');is('SEO','seo');is('sosyal medya uzmanı','social');is('e-ticaret','ecommerce');is('aşçı','chef');is('barista','barista');is('pilot','aviation');is('manager','business');is('director','business');is('memur','public');
 // Teaching and study.
 is('öğretmen','teacher');is('matematik öğretmeni','mathteacher');is('english teacher','esl');is('sınıf öğretmeni','primaryteacher');is('fen bilimleri öğretmeni','scienceteacher');is('school teacher','teacher');is('okul müdürü','teacher');is('Lise öğrencisi','student');is('university','student');is('kpss','examprep');is('étudiant','student');
 // Said as what they do, not what they are.
 is('I build mobile games and stream on weekends','gamedev','streamer');is('oyun yapıyorum','gamedev');is('I make games','gamedev');is('I stream','streamer');is('I play games','gamer');
 is('I shoot weddings and edit the films myself','photographer','filmmaker');is('wedding photographer who also edits video','photographer','videoeditor');is('we make films','filmmaker');is('I love films','film');
 // Shops and local trades: the owner's tools, not a startup's and not an online seller's.
 is('shop owner','shop');is('esnaf','shop');is('florist','shop');is('çiçekçi','shop');is('butik sahibi','shop');is('dükkânım var','shop');is('kasap','shop');is('small business owner','shop');is('I work in retail','shop');is('I run a small bakery by the sea','shop');is('baker','chef');
 is('tengo una tienda','shop');is('tenho uma loja','shop');is('commerçante','shop');is('маю магазин','shop');is('tienda online','ecommerce');is('loja online','ecommerce');is('boutique en ligne','ecommerce');is('інтернет-магазин','ecommerce');is('online mağaza','ecommerce');is('I sell on Etsy','ecommerce');
 // "I run a small …" names a shop only when nothing else in the words names a field.
 is('I run a small farm','shop');is('we run a small design studio','designer');is('I run a small cafe','restaurant');is('I run a small YouTube channel','creator');is('I run a small team','business');is('startup founder','founder');is('restaurant owner','restaurant');
 // A shop in Türkiye gets its own tax office and invoices, and no card reader that is not sold there.
 assert.deepEqual(C.pool(['shop'],['tr'],8),['googlebusiness','instagram','whatsapp','parasut','gibdijital','earsiv','trendyolpartner','kosgeb']);assert.deepEqual(C.pool(['shop'],[],8),['googlebusiness','instagram','whatsapp','canva','square','faire','metabusiness','quickbooks']);assert.ok(!C.pool(['shop'],['fr'],30).includes('square'));
 // Two things at once: the first said leads, a subject follows its teacher or student, and freelance never leads.
 is('developer and gamer','developer','gamer');is('student and gamer','student','gamer');is('tarih öğretmeni','teacher','humanities');is('music teacher','teacher','musician');is('biology student','student','biology');is('hukuk öğrencisi','student','lawyer');is('freelance illustrator','illustrator','freelancer');
 // Words that only look alike find nothing, or not the wrong thing.
 for(const text of ['','   ','koyun','quidam','güvenlik görevlisi','security guard','I like it','bi şeyler','j’ai faim','intern'])is(text);is('evde spor','sports');
 is('aircraft engineer','engineer');is('tipografi öğrencisi','student','graphic');is('it guy','itadmin');
 assert.deepEqual(C.match('x '.repeat(500)),[],'long nonsense is cut, not chewed');assert.deepEqual(C.match(null),[]);assert.deepEqual(C.match({}),[]);
 // The examples the empty field shows in turn are roles Prism really knows, in every language it speaks.
 require('../src/setup-locales.js');const {translate}=require('../src/locales.js'),fields=['gamer','photographer','producer','illustrator','streamer','architect','filmmaker','artist3d','lawyer','chef'];assert.equal(P.EXAMPLES.length,fields.length);
 for(const lang of ['en',...LANGS])P.EXAMPLES.forEach((phrase,i)=>{const {word}=P.split(translate(lang,phrase));assert.ok(word&&word.length<=24,lang+': '+word);is(word,fields[i]);});
 // What is left over tells setup-plan.cjs when to ask the model as well.
 assert.equal(C.read('gamer').rest,0);assert.equal(C.read('I am a nurse').rest,0,'small words say nothing more');assert.ok(C.read('wedding photographer who also likes hiking a lot').rest>=3);});

test('a field’s sites come in its own order, local ones where the person is',()=>{
 assert.deepEqual(C.pool(['gamer'],[],6),['steam','discord','twitch','youtube','steamdb','isthereanydeal']);
 assert.deepEqual(C.pool(['gamer'],['tr'],6),['steam','discord','twitch','donanimhaber','technopat','youtube']);
 assert.deepEqual(C.pool(['lawyer'],['tr'],4),['uyap','mevzuat','yargitay','emsal']);
 // Law, tax and property are local: once the person's own sites are known, another country's are left out.
 assert.ok(C.pool(['lawyer'],[],30).includes('pacer'));assert.ok(!C.pool(['lawyer'],['tr'],30).includes('pacer'));assert.ok(C.pool(['lawyer'],['tr'],30).includes('hudoc'));assert.ok(C.pool(['lawyer'],['pt'],30).includes('pacer')===false);
 assert.ok(C.pool(['realestate'],['pt'],30).includes('zillow')===false);assert.ok(C.pool(['accountant'],['uk'],30).includes('irs')===false);assert.ok(C.pool(['gamer'],['tr'],30).includes('steam'));
 for(const f of C.FIELDS)for(const key of f.bound)assert.ok(f.sites.includes(key),f.id+' binds a site it does not list: '+key);
 const two=C.pool(['gamer','streamer'],[],9);assert.deepEqual(two.slice(0,3),['steam','discord','twitchdash'].slice(0,2).concat([C.fieldSites('streamer')[0]]));assert.equal(new Set(two).size,two.length);
 assert.ok(C.pool(['teacher'],[],30).length<=30);assert.deepEqual(C.pool(['nope'],[],8),[]);assert.deepEqual(C.pool([],[],8),[]);
 assert.deepEqual(C.localesOf('en','',''),[]);assert.deepEqual(C.localesOf('tr','',''),['tr']);assert.deepEqual(C.localesOf('en','tr',''),['tr']);assert.deepEqual(C.localesOf('en','','öğrenci'),['tr']);assert.deepEqual(C.localesOf('en','BR','студентка з Києва і її їжа'),['pt','uk']);});

test('drawn icons are self-contained pictures of sites in the catalog',()=>{
 assert.ok(marks.KEYS.length>200);for(const key of marks.KEYS){assert.ok(C.SITES[key],key);assert.ok(!base.KEYS.includes(key),key+' already has a drawn icon');const src=marks.src(key),svg=decodeURIComponent(src.replace('data:image/svg+xml,',''));
  assert.match(src,/^data:image\/svg\+xml,/);assert.match(svg,/^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='#[0-9a-f]{6}'\/><path fill='#(111|fff)' transform='translate\(14 14\)scale\(1\.5\)' d='[MmZzLlHhVvCcSsQqTtAa0-9eE .,+-]+'\/><\/svg>$/,key);}
 assert.equal(marks.src('nope'),'');assert.equal(marks.src('__proto__'),'');});

test('the parts stay out of the window',()=>{
 const fs=require('node:fs'),path=require('node:path'),html=fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8');
 assert.doesNotMatch(html,/setup-catalog|setup-marks/,'the catalog is for the main process only');
 for(const lang of LANGS)assert.ok(C.FIELDS.some(f=>f.local[lang]?.length),'local sites for '+lang);});
