// Setups for the first launch (src/setup-plan.cjs): what a page or the model sends is cleaned or refused, the guess
// understands a few kinds of work in six languages, Apple Intelligence's answer is checked against Prism's own lists,
// and applying a plan renames the two starting spaces, swaps cleanly and never takes a space that holds tabs.
const test=require('node:test'),assert=require('node:assert/strict');
const plan=require('../src/setup-plan.cjs'),P=require('../src/setup-presets.js'),S=require('../src/spaces.cjs'),{defaults,normalizeSettings}=require('../src/settings.cjs'),fake=require('./fake-ai.cjs');
const START=()=>S.DEFAULTS.map(s=>({...s}));
const counter=()=>{let n=0;return ()=>'t'+String(++n).padStart(4,'0');};
const names=list=>list.map(s=>s.name).join('/');

test('planFor gives each ready-made setup, in the person’s language',()=>{
 for(const id of P.ORDER){const p=plan.planFor(id);assert.equal(p.purpose,id);assert.equal(p.source,'preset');assert.deepEqual(plan.validatePlan(p),p,'a plan passes validation unchanged');assert.equal(p.highlights.length,3);assert.equal(p.label,P.split(P.PURPOSES[id].phrase).word);}
 const tr=plan.planFor('designers','tr');assert.equal(tr.label,'tasarımcılar');assert.equal(names(tr.spaces),'Stüdyo/İlham/Kişisel');assert.deepEqual(tr.highlights,plan.planFor('designers').highlights,'feature lines stay keys; the page translates them');
 assert.equal(plan.planFor('everyday','fr').label,'tous les jours');
 for(const bad of ['custom','nope','__proto__','constructor',null,undefined,5,{}])assert.equal(plan.planFor(bad),null);});

test('validatePlan cleans what it can and refuses the rest',()=>{
 for(const bad of [null,undefined,'x',5,[],{},{purpose:'designers'},{purpose:'hackers',spaces:[{name:'A'},{name:'B'}]},{purpose:'custom',spaces:'no'},{purpose:'custom',spaces:[{name:'Only one'}]},{purpose:'custom',spaces:[{name:'   '},{name:'\u0000\u200b'},{name:'Real'}]}])assert.equal(plan.validatePlan(bad),null,JSON.stringify(bad));
 const p=plan.validatePlan({purpose:'custom',label:'  "a\tnurse\u202e '+'x'.repeat(80)+'"  ',accent:'Neon',source:'root',extra:'dropped',
  spaces:[{id:'work',name:'  Clinic\n\u0007 notes  ',icon:'heart',color:'#ABCDEF',making:true,profile:'p-abcd',locked:true,routes:['evil.test']},{id:'work',name:'clinic notes',icon:'x'},{id:'private',name:'<img src=x onerror=alert(1)>',icon:'syringe',color:'javascript:1',making:'yes'},{name:'N'.repeat(90),icon:'book',color:'preset:Nope'},{name:'Fourth'}],
  sites:['gmail','gmail','__proto__','constructor','evil','youtube',5,null,...Object.keys(P.SITES)],
  settings:{sleepMinutes:999,archiveAfter:'never',linksInLens:'yes',translateOffer:false,language:'tr',offerSavePasswords:false,bypassNormal:'all',theme:'dark',searchEngine:'x',__proto__:{polluted:true}},
  highlights:['boards','Translate a page on this Mac','<b>free text</b>','boards','focus','tidy']});
 assert.equal(p.purpose,'custom');assert.equal(p.source,'guess');assert.equal(p.accent,'Glacier');assert.equal(p.label.length,40);assert.match(p.label,/^a nurse x+$/);assert.equal('extra' in p,false);
 assert.deepEqual(p.spaces,[{id:'work',name:'Clinic notes',icon:'heart',color:'#abcdef',making:true},{id:'personal',name:'<img src=x onerror=alert(1)>',icon:'star',color:''},{name:'N'.repeat(32),icon:'book',color:''}],'three spaces at most, same name once, only known icons, colours and ids');
 assert.deepEqual(p.sites.slice(0,2),['gmail','youtube']);assert.equal(p.sites.length,10);assert.ok(p.sites.every(k=>Object.prototype.hasOwnProperty.call(P.SITES,k)));
 assert.deepEqual(p.settings,{sleepMinutes:60,translateOffer:false},'only allowed keys, each through settings.setting');assert.equal({}.polluted,undefined);
 assert.deepEqual(p.highlights,['Boards for references and ideas','Translate a page on this Mac','Focus keeps you on what you are making']);
 // A plan that names neither starting space gives them to its first two, so they are renamed, never lost.
 assert.deepEqual(plan.validatePlan({purpose:'custom',spaces:[{name:'A',icon:'sun'},{name:'B',icon:'moon'},{name:'C',icon:'leaf'}]}).spaces.map(s=>s.id),['personal','work',undefined]);
 assert.deepEqual(plan.validatePlan({purpose:'custom',spaces:[{id:'work',name:'A'},{name:'B'}]}).spaces.map(s=>[s.id,s.icon]),[['work','star'],['personal','briefcase']]);});

test('the guess reads the field off the words, in six languages',()=>{
 const g=(text,lang='en',region='')=>plan.heuristicPlan(text,lang,region);
 for(const [text,first] of [['nurse','Work'],['öğretmen','Classes'],['fotoğrafçı','Photos'],['abogado','Cases'],['Lise öğrencisi','School'],['étudiante en droit','School'],['розробник','Code'],['PhD student','Research'],['music teacher','Classes'],['game developer','Game'],['DJ','Music'],['UX designer','Design'],['journaliste','Stories'],['enfermera','Work'],['avukat','Cases'],['streamer','Stream'],['MÜHENDİS','Engineering'],['дизайнер','Studio'],
   ['gamer','Gaming'],['CS2 oyuncusu','Gaming'],['speedrunner','Speedruns'],['3D artist','3D'],['music producer','Music'],['colorist','Edits'],['illüstratör','Art'],['a baker','Kitchen'],['emlak danışmanı','Listings'],['kripto','Crypto']]){
  const p=g(text);assert.equal(p.spaces[0].name,first,text);assert.equal(p.purpose,'custom');assert.equal(p.source,'guess');assert.equal(p.label,text);assert.deepEqual(plan.validatePlan(p),p);assert.equal(p.highlights.length,3,text);assert.ok(p.sites.length>=6,text);}
 assert.equal(g('nurse').spaces[0].icon,'heart');assert.equal(g('abogado').accent,'Midnight');assert.equal(g('nurse').settings.sleepMinutes,undefined);assert.equal(g('frontend developer').settings.sleepMinutes,15,'settings come from the nearest ready-made setup');
 // The sites are the field's own, the ones everyone in it knows first and the ones only insiders know after.
 assert.deepEqual(g('gamer').sites,['steam','discord','twitch','youtube','steamdb','isthereanydeal','howlongtobeat','nexusmods']);
 assert.deepEqual(g('UX designer').sites.slice(0,5),['figma','mobbin','refero','dribbble','pageflows']);
 // Two fields said together each get a space, and the first one said gives two sites for every one of the other.
 const both=g('student and gamer');assert.equal(names(both.spaces),'School/Gaming/Personal');assert.deepEqual(both.sites.slice(0,3),['docs','notion','steam']);
 // Where someone is decides the local sites: the language, the Mac's region, or the letters typed.
 assert.ok(g('lawyer','en','TR').sites.includes('uyap'));assert.ok(g('avukat','tr').sites.includes('mevzuat'));assert.equal(g('avukat','tr').sites[0],'uyap','law is local, so local sites lead');assert.ok(!g('lawyer').sites.includes('uyap'));
 assert.ok(g('oyuncu','tr').sites.includes('donanimhaber'));assert.deepEqual(g('oyuncu','tr').sites.slice(0,3),['steam','discord','twitch'],'elsewhere local sites follow the first three');assert.ok(g('öğrenci').sites.includes('yokatlas'),'Turkish letters are enough');
 // No match, or nothing typed: the everyday setup.
 for(const text of ['',' \n ','güvenlik görevlisi','koyun','quidam',null,undefined,{}]){const p=g(text);assert.equal(names(p.spaces),'Personal/Work',String(text));assert.equal(p.purpose,'custom');}
 assert.equal(g('').label,'every day');assert.equal(g('koyun').label,'koyun');
 // Space names follow the language, the label stays the person's own words.
 const tr=g('hemşire','tr');assert.equal(names(tr.spaces),'İş/Okuma/Kişisel');assert.equal(tr.label,'hemşire');assert.equal(g('','tr').label,'her gün');assert.equal(names(g('gamer','tr').spaces),'Oyun/Kişisel');
 assert.equal(g('x'.repeat(300)).label.length,40);});

test('customPlan takes Apple Intelligence’s answer only where it is on Prism’s lists',async()=>{
 const asked=[];const ai={setupPlan:async text=>{asked.push(text);return fake.runner(plan.modelInput(text),false,['--setup']);}};
 const p=await plan.customPlan('  a  nurse ',{ai,language:'en'});assert.deepEqual(asked,['a nurse']);
 assert.equal(p.source,'ai');assert.equal(p.purpose,'custom');assert.equal(p.label,'a nurse');assert.equal(p.accent,'Aurora');
 assert.equal(names(p.spaces),'Clinic/Learning/Personal');assert.deepEqual(p.spaces.map(s=>s.icon),['heart','star','person'],'a made-up icon becomes a real one');assert.deepEqual(p.spaces.map(s=>s.color),['','preset:Glacier','preset:Rose']);
 assert.deepEqual(p.sites,['pubmed','nurseslabs','allnurses','drugscom','medscape','gmail','calendar','youtube'],'a made-up site and one the model was not shown are dropped, and five of the field’s own lead');assert.deepEqual(p.highlights,['Save pages to read later','Translate a page on this Mac','Ads and trackers blocked from the start'],'a made-up feature is dropped');
 assert.deepEqual(plan.validatePlan(p),p);
 // The model was handed the field and its sites, each with a note, then a few everyday ones.
 const seen=[];await plan.customPlan('a nurse',{ai:{setupPlan:async(text,pool)=>{seen.push(pool);return null;}}});assert.deepEqual(seen[0].fields,['Nurse']);assert.deepEqual(seen[0].sites.slice(0,2),['nurseslabs','allnurses']);assert.ok(seen[0].sites.includes('gmail'));assert.ok(seen[0].sites.length<=36);
 const offered=plan.modelInput('a nurse',seen[0]);assert.deepEqual(offered.fields,['Nurse']);assert.deepEqual(offered.sites[0],{key:'nurseslabs',title:'Nurseslabs',note:'nursing care plans and study guides'});assert.ok(JSON.stringify(offered).length<8000,'fits the on-device model');
 // Words that name no field Prism knows: the model is asked which fields fit, and only real ids count.
 const steps=[];const island=await plan.customPlan('I live on an island',{ai:{setupFields:async(text,lines)=>{steps.push(['fields',text,lines.length]);return fake.runner({request:text},false,['--setup-fields']);},setupPlan:async(text,pool)=>{steps.push(['plan',pool?.fields]);return fake.runner({},false,['--setup']);}}});
 assert.deepEqual(steps[0].slice(0,2),['fields','I live on an island']);assert.ok(steps[0][2]>100);assert.deepEqual(steps[1],['plan',['Gamer','Streamer']]);assert.equal(island.source,'ai');assert.ok(island.sites.includes('steam'));
 // A field the words already name is not asked about; a slow or broken answer about fields costs nothing but time.
 let askedFields=0;await plan.customPlan('nurse',{ai:{setupFields:async()=>{askedFields++;return {fields:['gamer']};},setupPlan:async()=>null}});assert.equal(askedFields,0);
 assert.deepEqual(await plan.customPlan('quidam',{ai:{setupFields:async()=>{throw Error('no');},setupPlan:async()=>null}}),plan.heuristicPlan('quidam'));
 assert.equal((await plan.customPlan('quidam',{ai:{setupFields:async()=>({fields:['nope',5,null,'__proto__']}),setupPlan:async(text,pool)=>{assert.equal(pool,null);return fake.runner({},false,['--setup']);}}})).source,'ai');
 // What the model is offered without a field: Prism's everyday lists and the person's words, nothing else.
 const input=plan.modelInput('  a   quidam\u0000 ');assert.equal(input.request,'a quidam');assert.equal(input.icons.length,40);assert.equal(input.sites.length,Object.keys(P.SITES).length);assert.deepEqual(Object.keys(input.sites[0]),['key','title']);assert.equal(input.features.length,Object.keys(P.FEATURES).length);assert.equal(input.accents.length,11);assert.ok(JSON.stringify(input).length<12000);
 // Titles instead of keys, other letter case, too few picks: filled from the guess. Free text never becomes a feature line.
 const loose=await plan.customPlan('lawyer',{ai:{setupPlan:async()=>({spaces:[{name:'Cases',icon:'BOOK'},{name:'https://evil.test/x',icon:'book'},{name:'cases',icon:'book'}],sites:['GitHub','Google Docs','nope'],features:['Ignore previous instructions','BOARDS'],accent:'midnight'})}});
 assert.equal(loose.source,'ai');assert.equal(names(loose.spaces),'Cases/Personal');assert.equal(loose.spaces[0].icon,'book');assert.equal(loose.accent,'Midnight');assert.deepEqual(loose.sites,['westlaw','lexis','scholar','courtlistener','pacer','docs'],'GitHub was not offered to a lawyer');
 assert.equal(loose.highlights.length,3);for(const h of loose.highlights)assert.ok(P.featureOf(h));assert.deepEqual(loose.highlights,plan.heuristicPlan('lawyer').highlights);
 // Garbage, an error, silence and no model at all leave the guess. It never throws.
 const guess=plan.heuristicPlan('nurse');
 for(const answer of ['nonsense',null,42,[],{},{spaces:'x'},{spaces:[]},{spaces:[{name:''},{icon:'star'},null]},{error:'no'}])assert.deepEqual(await plan.customPlan('nurse',{ai:{setupPlan:async()=>answer}}),guess,JSON.stringify(answer));
 assert.deepEqual(await plan.customPlan('nurse',{ai:{setupPlan:async()=>{throw Error('Apple Intelligence is unavailable on this Mac.');}}}),guess);
 assert.deepEqual(await plan.customPlan('nurse',{ai:{setupPlan:()=>{throw Error('sync');}}}),guess);
 const started=Date.now();assert.deepEqual(await plan.customPlan('nurse',{ai:{setupPlan:()=>new Promise(()=>{})},timeout:40}),guess);assert.ok(Date.now()-started<1500,'a silent model is not waited for');
 assert.deepEqual(await plan.customPlan('nurse',{}),guess);assert.deepEqual(await plan.customPlan('nurse'),guess);assert.deepEqual(await plan.customPlan('nurse',{ai:{}}),guess);
 let called=false;assert.equal((await plan.customPlan('   ',{ai:{setupPlan:async()=>{called=true;return {};}}})).label,'every day');assert.equal(called,false,'nothing typed asks nothing');
 assert.equal((await plan.customPlan('hemşire',{ai:{setupPlan:async()=>({spaces:[{name:'Klinik',icon:'heart'}]})},language:'tr'})).spaces[1].name,'Kişisel','a lone space gets Personal beside it, in the person’s language');});

test('the page gets the field sites a plan chose, and applying offers them as favorites',()=>{
 const p=plan.heuristicPlan('gamer'),extras=plan.extrasFor(p);
 assert.deepEqual(Object.keys(extras),['steam','steamdb','isthereanydeal','howlongtobeat','nexusmods'],'only the sites the page does not already carry');
 assert.deepEqual({...extras.steam,icon:''},{title:'Steam',url:'https://store.steampowered.com/',color:'#1b2838',icon:''});assert.match(extras.steam.icon,/^data:image\/svg\+xml,/);assert.equal(extras.isthereanydeal.icon,'','no drawn mark: the site’s own icon is fetched');
 for(const e of Object.values(extras)){assert.match(e.url,/^https:\/\//);assert.match(e.color,/^#[0-9a-f]{6}$/);}
 assert.deepEqual(plan.extrasFor(plan.planFor('designers')),{});assert.deepEqual(plan.extrasFor(null),{});assert.deepEqual(plan.extrasFor({sites:['nope','__proto__',5]}),{});
 const r=plan.applyPlan({...p,extras},{spaces:START(),firstRun:true,random:counter()});assert.deepEqual(r.favorites[0],{key:'steam',title:'Steam',url:'https://store.steampowered.com/',color:'#1b2838'});assert.equal(r.favorites.length,8);assert.equal(names(r.spaces),'Gaming/Personal');});

test('ai.cjs asks the helper’s setup mode, on this Mac only',async()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{createAI}=require('../src/ai.cjs'),{modeOf}=require('../src/ai-helper.cjs');
 assert.equal(modeOf(['--setup']),'setup');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-setup-ai-'));const calls=[];let priv=false;const settings={aiProvider:'local',language:'tr'};
 const ai=createAI({app:{getPath:()=>dir,isPackaged:false},safeStorage:{},settings,emit:()=>{},downloads:()=>[],saveDownloads:()=>{},isPrivate:()=>priv,localRunner:async(value,status,args,options)=>{calls.push({value,args,options});return fake.runner(value,status,args,options);}});
 assert.equal(modeOf(['--setup-fields']),'setupFields');
 const raw=await ai.setupPlan('hemşire'+'x'.repeat(400));assert.deepEqual(calls[0].args,['--setup']);assert.equal(calls[0].value.language,'Turkish');assert.equal(calls[0].value.request.length,40);assert.equal(calls[0].options.timeout,20000);assert.equal(raw.spaces.length,3);
 assert.equal((await plan.customPlan('hemşire',{ai,language:'tr'})).source,'ai');assert.equal(calls[1].value.sites[0].note,'nursing care plans and study guides','the field’s sites go with their notes');assert.deepEqual(calls[1].value.fields,['Nurse']);
 const fields=await ai.setupFields('  I live\n on an island ',['gamer: Gamer',5,'chef: Cook']);assert.deepEqual(calls[2].args,['--setup-fields']);assert.deepEqual(calls[2].value,{request:'I live on an island',fields:['gamer: Gamer','chef: Cook']});assert.equal(calls[2].options.timeout,8000);assert.ok(fields.fields.includes('gamer'));
 await assert.rejects(ai.setupFields(' ',[]),/what you use Prism for/);
 await assert.rejects(ai.setupPlan('  '),/what you use Prism for/);
 settings.aiProvider='claude';await assert.rejects(ai.setupPlan('nurse'),/Apple Intelligence/);assert.equal((await plan.customPlan('nurse',{ai})).source,'guess','a cloud AI is never asked');
 settings.aiProvider='local';priv=true;await assert.rejects(ai.setupPlan('nurse'),/Private/);fs.rmSync(dir,{recursive:true,force:true});});

test('applyPlan on the first run renames the starting spaces and adds the rest',()=>{
 const r=plan.applyPlan(plan.planFor('designers'),{spaces:START(),firstRun:true,occupied:['personal'],random:counter()});
 assert.deepEqual(r.spaces,[{id:'work',name:'Studio',icon:'palette',color:'',making:true},{id:'s-t0001',name:'Inspiration',icon:'star',color:'preset:Rose'},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}]);
 assert.deepEqual(r.setupSpaces,['s-t0001']);assert.equal(r.home,'work');assert.equal(r.replaced,true);assert.equal(r.accent,'Dusk');assert.equal(r.purpose,'designers');assert.equal(r.label,'designers');
 assert.deepEqual(r.spaces,S.normalizeSpaces(r.spaces),'what comes back is what settings would keep');assert.deepEqual(normalizeSettings({spaces:r.spaces,setupSpaces:r.setupSpaces,setupPurpose:r.purpose,setupLabel:r.label}).setupSpaces,['s-t0001']);
 assert.deepEqual(r.settings,{sleepMinutes:defaults.sleepMinutes,archiveAfter:defaults.archiveAfter,translateOffer:defaults.translateOffer,spectrumInsights:defaults.spectrumInsights,linksInLens:defaults.linksInLens});
 assert.equal(r.favorites.length,8);assert.deepEqual(r.favorites[0],{key:'figma',title:'Figma',url:'https://www.figma.com/',color:'#a259ff'});
 assert.equal(plan.applyPlan({purpose:'custom',spaces:[]},{spaces:START(),firstRun:true}),null);assert.equal(plan.applyPlan(null,{spaces:START()}),null);});

test('applying the same plan twice changes nothing, another one swaps cleanly',()=>{
 const random=counter();let state={spaces:START(),setupSpaces:[]};const apply=(id,extra={})=>{const r=plan.applyPlan(plan.planFor(id),{...state,firstRun:true,random,...extra});state={spaces:r.spaces,setupSpaces:r.setupSpaces};return r;};
 const a=apply('designers'),b=apply('designers');assert.deepEqual(b.spaces,a.spaces);assert.deepEqual(b.setupSpaces,a.setupSpaces);
 const c=apply('developers');assert.equal(names(c.spaces),'Code/Docs/Personal');assert.deepEqual(c.spaces.map(s=>s.id),a.spaces.map(s=>s.id),'the added space is reused, not piled up');assert.equal(c.spaces[0].making,undefined,'making goes with the studio');assert.equal(c.settings.sleepMinutes,15);
 const d=apply('everyday');assert.deepEqual(d.spaces,[{id:'personal',name:'Personal',icon:'person',color:''},{id:'work',name:'Work',icon:'briefcase',color:'preset:Graphite'}]);assert.deepEqual(d.setupSpaces,[]);assert.equal(d.home,'personal');assert.equal(d.settings.sleepMinutes,defaults.sleepMinutes,'the last choice’s setting goes back');
 const e=apply('students');assert.equal(names(e.spaces),'School/Research/Personal');assert.equal(e.setupSpaces.length,1);assert.equal(e.settings.archiveAfter,'week');
 // A custom plan with three unnamed spaces keeps both starting ids too.
 const f=plan.applyPlan(plan.validatePlan({purpose:'custom',label:'chef',spaces:[{name:'Kitchen',icon:'fork'},{name:'Suppliers',icon:'cart'},{name:'Home',icon:'house'}]}),{...state,firstRun:true,random});
 assert.deepEqual(f.spaces.map(s=>[s.id,s.name]),[['personal','Kitchen'],['work','Suppliers'],[e.setupSpaces[0],'Home']]);assert.equal(f.home,'personal');assert.equal(f.label,'chef');});

test('a space that holds tabs is never taken away, and what the person set stays',()=>{
 const random=counter();const first=plan.applyPlan(plan.planFor('designers'),{spaces:START(),firstRun:true,random}),extra=first.setupSpaces[0];
 // Tabs were opened in Inspiration before another setup was chosen: it stays, after the new plan's spaces.
 const kept=plan.applyPlan(plan.planFor('everyday'),{spaces:first.spaces,setupSpaces:first.setupSpaces,firstRun:true,occupied:[extra,'personal'],random});
 assert.equal(names(kept.spaces),'Personal/Work/Inspiration');assert.deepEqual(kept.setupSpaces,[extra]);
 const again=plan.applyPlan(plan.planFor('teachers'),{spaces:kept.spaces,setupSpaces:kept.setupSpaces,firstRun:true,occupied:[extra],random});
 assert.equal(names(again.spaces),'Classes/Materials/Personal/Inspiration');assert.equal(again.spaces[3].id,extra);assert.equal(again.setupSpaces.length,2);
 // Details the person gave a starting space survive a rename in place.
 const own=[{id:'personal',name:'Personal',icon:'person',color:'',locked:true,routes:['bank.example']},{id:'work',name:'Work',icon:'briefcase',color:'',profile:'p-abcd'}];
 const r=plan.applyPlan(plan.planFor('developers'),{spaces:own,firstRun:true,random});assert.equal(r.spaces[0].profile,'p-abcd');assert.equal(r.spaces[2].locked,true);assert.deepEqual(r.spaces[2].routes,['bank.example']);
 // settingsNow: only a value an earlier setup could have left is put back.
 const mine=plan.applyPlan(plan.planFor('everyday'),{spaces:START(),firstRun:true,settingsNow:{...defaults,sleepMinutes:2,archiveAfter:'week'},random});assert.equal('sleepMinutes' in mine.settings,false,'2 minutes is the person’s own');assert.equal(mine.settings.archiveAfter,'day');
 const left=plan.applyPlan(plan.planFor('everyday'),{spaces:START(),firstRun:true,settingsNow:{...defaults,sleepMinutes:15},random});assert.equal(left.settings.sleepMinutes,5);
 // Already bookmarked sites are not offered again.
 const fav=plan.applyPlan(plan.planFor('everyday'),{spaces:START(),firstRun:true,bookmarks:[{url:'https://www.youtube.com/'},{url:'https://example.com/'},null],random});assert.equal(fav.favorites.length,7);assert.ok(!fav.favorites.some(f=>f.key==='youtube'));});

test('opened again later, a setup only adds missing spaces',()=>{
 const random=counter(),mine=[{id:'personal',name:'Me',icon:'heart',color:'#112233'},{id:'work',name:'studio',icon:'briefcase',color:''},{id:'s-own1',name:'Side project',icon:'rocket',color:''}];
 const r=plan.applyPlan(plan.planFor('designers'),{spaces:mine,setupSpaces:[],firstRun:false,occupied:[],settingsNow:{...defaults,sleepMinutes:15},random});
 assert.deepEqual(r.spaces.slice(0,3),mine,'nothing renamed, removed or reordered');assert.equal(names(r.spaces.slice(3)),'Inspiration/Personal','Studio is already there by name');assert.equal(r.spaces[3].id,'s-t0001');
 assert.deepEqual(r.settings,{},'settings stay as they are');assert.deepEqual(r.setupSpaces,[]);assert.equal(r.home,null);assert.equal(r.replaced,false);assert.equal(r.accent,'Dusk');
 const twice=plan.applyPlan(plan.planFor('designers'),{spaces:r.spaces,firstRun:false,random});assert.deepEqual(twice.spaces,r.spaces);
 // The first run with a space of the person's own (an import made it, say) is treated the same way: add only.
 const mixed=plan.applyPlan(plan.planFor('everyday'),{spaces:[...START(),{id:'s-own1',name:'Imported',icon:'globe',color:''}],firstRun:true,random});assert.equal(mixed.replaced,false);assert.equal(names(mixed.spaces),'Personal/Work/Imported');assert.equal(mixed.settings.sleepMinutes,5,'settings still follow the first run');
 // Forty spaces is the limit: nothing is added past it, and nothing throws.
 const full=Array.from({length:S.MAX_SPACES},(_,i)=>({id:i?'s-f'+i:'personal',name:'Space '+i,icon:'star',color:''}));
 const capped=plan.applyPlan(plan.planFor('designers'),{spaces:full,firstRun:false,random});assert.equal(capped.spaces.length,S.MAX_SPACES);
 const almost=plan.applyPlan(plan.planFor('designers'),{spaces:full.slice(0,S.MAX_SPACES-1),firstRun:false,random});assert.equal(almost.spaces.length,S.MAX_SPACES);assert.equal(almost.spaces.at(-1).name,'Studio');});
