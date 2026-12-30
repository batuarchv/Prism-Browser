// Setups for the first launch (main process). A plan says what "Prism for …" brings: two or three spaces, an accent,
// favorite sites to offer, a few settings and three features to point out. Ready-made plans come from
// setup-presets.js; for "something else" Apple Intelligence proposes one on this Mac (customPlan), and when it can't,
// a keyword guess picks the nearest ready-made setup. Whatever the page or the model sends goes through validatePlan,
// so only known icons, colours, sites, settings and feature lines ever reach the profile; the only free text is the
// space names and the person's own label. Everything here is pure except customPlan, which awaits the model.
const P=require('./setup-presets.js');require('./setup-locales.js');
const {translate}=require('./locales.js');
const S=require('./spaces.cjs');
const {prismPresets}=require('./theme-presets.js');
const {setting,defaults}=require('./settings.cjs');

const PURPOSES=[...P.ORDER,'custom'],ACCENTS=prismPresets.map(p=>p.name),BOUND=['personal','work'];
// Settings a setup may change. Nothing about privacy, passwords, protection, language, theme mode or search is here.
const SETTING_KEYS=['sleepMinutes','archiveAfter','translateOffer','spectrumInsights','linksInLens'];
// Colours for the second and third space of a plan the model made (the first wears the accent).
const EXTRA_COLORS=['preset:Glacier','preset:Rose','preset:Honey','preset:Matcha','preset:Dusk','preset:Clay'];
const ICON_FALLBACK=['star','briefcase','person','book','heart'];

// Control and invisible direction characters never belong in a name or label.
const plain=value=>String(value??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ').replace(/\s+/g,' ').trim();
const spaceName=value=>plain(value).slice(0,32).trim();
const tidy=value=>plain(value).replace(/^["'“”‘’«»]+|["'“”‘’«»]+$/g,'').trim().slice(0,40).trim();
const same=value=>value.toLocaleLowerCase();

function validatePlan(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||!PURPOSES.includes(input.purpose))return null;
 const spaces=[],names=new Set(),ids=new Set();
 for(const item of Array.isArray(input.spaces)?input.spaces.slice(0,12):[]){
  if(!item||typeof item!=='object')continue;const name=typeof item.name==='string'?spaceName(item.name):'';if(!name||names.has(same(name)))continue;names.add(same(name));
  const out={};if(BOUND.includes(item.id)&&!ids.has(item.id)){out.id=item.id;ids.add(item.id);}
  out.name=name;out.icon=P.ICONS.includes(item.icon)?item.icon:'';out.color=S.spaceColor(item.color);if(item.making===true)out.making=true;
  spaces.push(out);if(spaces.length===3)break;}
 if(spaces.length<2)return null;
 // Prism's two starting spaces are kept by every plan: a plan that doesn't say which of its spaces they become gives
 // 'personal' to its first free space and 'work' to the next, so they are renamed instead of removed.
 for(const id of BOUND)if(!ids.has(id)){const i=spaces.findIndex(s=>!s.id);if(i>=0){spaces[i]={id,...spaces[i]};ids.add(id);}}
 for(const s of spaces)if(!s.icon)s.icon=ICON_FALLBACK.find(i=>!spaces.some(x=>x.icon===i));
 const sites=[];for(const key of Array.isArray(input.sites)?input.sites.slice(0,60):[])if(typeof key==='string'&&Object.prototype.hasOwnProperty.call(P.SITES,key)&&!sites.includes(key)&&sites.length<10)sites.push(key);
 const settings={};if(input.settings&&typeof input.settings==='object'&&!Array.isArray(input.settings))for(const key of SETTING_KEYS)if(Object.prototype.hasOwnProperty.call(input.settings,key)){const v=setting(key,input.settings[key]);if(v!==undefined)settings[key]=v;}
 const highlights=[];for(const item of Array.isArray(input.highlights)?input.highlights.slice(0,30):[]){const f=typeof item==='string'?P.featureOf(item):null;if(f&&!highlights.includes(f.label)&&highlights.length<3)highlights.push(f.label);}
 const preset=P.PURPOSES[input.purpose];
 return {purpose:input.purpose,label:(typeof input.label==='string'?tidy(input.label):'')||(preset?P.split(preset.phrase).word:''),accent:ACCENTS.includes(input.accent)?input.accent:'Glacier',spaces,sites,settings,highlights,
  source:['preset','ai','guess'].includes(input.source)?input.source:'guess'};}

// A ready-made setup as a plan, with its space names and its word in the person's language.
function planFor(id,language='en'){const p=typeof id==='string'&&Object.prototype.hasOwnProperty.call(P.PURPOSES,id)?P.PURPOSES[id]:null;if(!p)return null;const t=key=>translate(language,key);
 return validatePlan({purpose:p.id,label:P.split(t(p.phrase)).word,accent:p.accent,spaces:p.spaces.map(s=>({...s,name:t(s.name)})),sites:[...p.sites],settings:{...p.settings},highlights:[...p.highlights],source:'preset'});}

// ---- The guess: a few kinds of work, each a ready-made setup with its own first space, by words in the six languages.
// Words are compared without accents and at the start of a word ("fotoğrafçı" → fotograf), short ones as whole words.
const strip=value=>String(value??'').toLowerCase().normalize('NFD').replace(/\p{M}+/gu,'').replace(/ı/g,'i');
const F=key=>P.FEATURES[key].label;
const KINDS=[
 {base:'teachers',words:'teach tutor professor lecturer instructor educator ogretmen hoca egitmen ogretim profesor maestr docente professeur enseignant formateur вчител викладач учител педагог'},
 {base:'students',accent:'Glacier',spaces:[{id:'work',name:'Research',icon:'flask',color:''},{name:'Reading',icon:'book',color:'preset:Honey'},{id:'personal',name:'Personal',icon:'person',color:'preset:Clay'}],
  sites:['scholar','pubmed','wikipedia','docs','notion','chatgpt','gmail','drive'],highlights:['reading-list','page-notes','translate'],
  words:'research scientist phd academic postdoc arastirma bilimci akademi doktora investigador cientific pesquisador cientista chercheu scientifique doctorant науков дослідни аспірант'},
 {base:'students',words:'student pupil school college university undergrad ogrenci universite lise okul estudiant alumn universidad estudante aluno faculdade etudiant eleve lycee студент учень учениц школяр університет'},
 {base:'designers',accent:'Sunset',spaces:[{id:'work',name:'Music',icon:'music',color:'',making:true},{name:'Inspiration',icon:'star',color:'preset:Rose'},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}],
  sites:['soundcloud','spotify','youtube','bandcamp','instagram','gmail'],highlights:['tempo','focus','boards'],
  words:'music musician dj producer singer composer band muzik muzisyen sarkici besteci produktor musico cantante compositor productor musicien chanteu compositeu музик співа діджей'},
 {base:'designers',accent:'Graphite',spaces:[{id:'work',name:'Photos',icon:'camera',color:'',making:true},{name:'Inspiration',icon:'star',color:'preset:Rose'},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}],
  sites:['instagram','pinterest','unsplash','behance','youtube','drive','gmail'],highlights:['all-images','boards','pick-color'],
  words:'photo fotograf fotogr фотограф'},
 {base:'students',accent:'Paper',spaces:[{id:'work',name:'Writing',icon:'pencil',color:'',making:true},{name:'Research',icon:'book',color:'preset:Glacier'},{id:'personal',name:'Personal',icon:'person',color:'preset:Clay'}],
  sites:['docs','notion','wikipedia','translate','gmail','x','chatgpt'],highlights:['reader','reading-list','focus'],
  words:'writer author journalist blogger novelist copywriter poet yazar gazeteci sair escritor periodista autor jornalista ecrivain journaliste auteur письменни журналіст автор'},
 {base:'everyday',accent:'Aurora',spaces:[{id:'work',name:'Work',icon:'heart',color:''},{name:'Reading',icon:'book',color:'preset:Glacier'},{id:'personal',name:'Personal',icon:'person',color:'preset:Clay'}],
  sites:['gmail','calendar','pubmed','scholar','wikipedia','youtube','whatsapp'],highlights:['reading-list','translate','shield'],
  words:'nurse doctor physician medic dentist pharmac therapist psycholog vet veterinar hemsire doktor hekim eczaci psikolog veteriner enfermer medico dentista farmaceut psicolog infirmi medecin pharmacien лікар медсестр медик стоматолог психолог'},
 {base:'developers',words:'develop programm coder coding engineer software frontend backend devops hacker yazilim gelistirici programci muhendis desarroll programador ingenier desenvolv developpeu ingenieu informatic розробник програміст інженер'},
 {base:'designers',words:'design artist illustrat creative architect animat ux ui graphic fashion video film editor tasarim sanatci cizer mimar grafik yaratici kurgu disen artista ilustra arquitect creativ arquitet artiste graphiste дизайн художни ілюстратор архітект креатив'},
 {base:'everyday',accent:'Aurora',spaces:[{id:'work',name:'Gaming',icon:'game',color:''},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}],
  sites:['twitch','youtube','discord','reddit','x','spotify'],highlights:['shield','lens','sleeping'],
  words:'gamer gaming streamer esport oyuncu yayinci oyun jugador videojuego jogador joueur геймер стрімер'},
 {base:'everyday',accent:'Midnight',spaces:[{id:'work',name:'Work',icon:'briefcase',color:''},{name:'Projects',icon:'rocket',color:'preset:Honey'},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}],
  sites:['gmail','calendar','docs','sheets','linkedin','notion','chatgpt','drive'],highlights:['spaces','beam','tidy'],
  words:'business manager founder entrepreneur marketing sales lawyer attorney accountant finance consultant startup ceo recruiter hr realtor yonetici girisimci pazarlama satis avukat muhasebe finans danisman emlak isletme empresari gerente abogad contador ventas emprendedor consultor advogad vendas empreendedor avocat comptable commercial бізнес менеджер юрист адвокат бухгалтер маркетолог підприєм'}
].map(k=>({...k,words:k.words.split(' ').map(strip)}));
// Every value a setup can give a setting, so a later choice can tell its own leftovers from the person's settings.
const SETUP_VALUES={};for(const src of [...Object.values(P.PURPOSES),...KINDS])for(const [key,value] of Object.entries(src.settings||{}))(SETUP_VALUES[key]||=[]).push(value);
function kindOf(text){const tokens=strip(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);if(!tokens.length)return null;
 return KINDS.find(k=>k.words.some(w=>w.length<=3?tokens.includes(w):tokens.some(t=>t.startsWith(w))))||null;}
function heuristicPlan(text,language='en'){const label=tidy(text),kind=label?kindOf(label):null,base=planFor(kind?.base||'everyday',language),t=key=>translate(language,key);
 return validatePlan({...base,purpose:'custom',label:label||base.label,source:'guess',...(kind?.accent?{accent:kind.accent}:{}),...(kind?.spaces?{spaces:kind.spaces.map(s=>({...s,name:t(s.name)}))}:{}),...(kind?.sites?{sites:kind.sites}:{}),...(kind?.highlights?{highlights:kind.highlights.map(F)}:{})});}

// ---- Apple Intelligence
// What the model is given to choose from (ai.cjs adds the language): it copies icon names, site keys, feature keys and
// an accent name from these lists, and writes only the space names.
function modelInput(text){return {request:tidy(text),icons:[...P.ICONS],sites:Object.entries(P.SITES).map(([key,s])=>({key,title:s.title})),features:Object.entries(P.FEATURES).map(([key,f])=>({key,label:f.label})),accents:prismPresets.map(p=>({name:p.name,note:p.note}))};}
// The model's answer as a plan. Anything missing or unknown is filled from the guess; without two usable spaces of its
// own plus Personal there is no plan (null), and the guess is used whole.
const NOT_A_NAME=/[<>{}[\]\\|]|https?:|www\.|\//i;
function fromModel(raw,guess,language='en'){if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.spaces))return null;
 const lower=v=>typeof v==='string'?v.trim().toLowerCase():'',accent=ACCENTS.find(a=>a.toLowerCase()===lower(raw.accent))||guess.accent;
 const colors=['',...EXTRA_COLORS.filter(c=>c!=='preset:'+accent)],spaces=[];
 for(const item of raw.spaces.slice(0,6)){const name=typeof item?.name==='string'?spaceName(item.name):'';if(!name||NOT_A_NAME.test(name)||spaces.some(s=>same(s.name)===same(name)))continue;spaces.push({name,icon:lower(item.icon),color:colors[spaces.length]});if(spaces.length===3)break;}
 if(!spaces.length)return null;
 if(spaces.length===1){const personal=translate(language,'Personal');if(same(personal)===same(spaces[0].name))return null;spaces.push({name:personal,icon:'person',color:colors[1]});}
 const byTitle=new Map(Object.entries(P.SITES).map(([key,s])=>[s.title.toLowerCase(),key])),sites=[];
 for(const item of Array.isArray(raw.sites)?raw.sites.slice(0,30):[]){const v=lower(item),key=Object.prototype.hasOwnProperty.call(P.SITES,v)?v:byTitle.get(v);if(key&&!sites.includes(key)&&sites.length<8)sites.push(key);}
 if(sites.length<4)for(const key of guess.sites)if(!sites.includes(key)&&sites.length<8)sites.push(key);
 const highlights=[];for(const item of Array.isArray(raw.features)?raw.features.slice(0,12):[]){const f=P.featureOf(typeof item==='string'?item.trim():'');if(f&&!highlights.includes(f.label)&&highlights.length<3)highlights.push(f.label);}
 for(const label of guess.highlights)if(!highlights.includes(label)&&highlights.length<3)highlights.push(label);
 return validatePlan({purpose:'custom',label:guess.label,accent,spaces,sites,settings:guess.settings,highlights,source:'ai'});}
// A setup for what the person typed. ai is the object from createAI (its setupPlan asks the on-device model). Never
// throws: a model that is off, busy, slow or wrong leaves the guess.
async function customPlan(text,{ai=null,language='en',timeout=20000}={}){
 const label=tidy(text),guess=heuristicPlan(label,language);if(!label||typeof ai?.setupPlan!=='function')return guess;
 let timer,raw=null;
 try{raw=await Promise.race([Promise.resolve().then(()=>ai.setupPlan(label)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Apple Intelligence took too long.')),Math.max(1,Number(timeout)||20000));})]);}
 catch{return guess;}finally{clearTimeout(timer);}
 try{return fromModel(raw,guess,language)||guess;}catch{return guess;}}

// ---- Applying a plan (pure: the caller saves what comes back)
// spaces: settings.spaces now. bookmarks: library.bookmarks (for their urls). setupSpaces: settings.setupSpaces.
// occupied: ids of spaces that hold tabs. settingsNow: the settings as they are (optional). firstRun: setup has never been finished (settings.onboardingComplete false).
// On the first run, while every space is still a starting one or one an earlier choice made, the plan's spaces replace
// the list: 'personal' and 'work' are renamed in place, earlier setup-made spaces are reused for the rest (so choosing
// the same setup twice changes nothing and choosing another swaps cleanly), and what is left over goes unless it holds
// tabs. Any other time (setup opened again later from Settings) the plan only adds spaces whose names are missing, and
// settings stay as the person has them. Returns null for a plan that isn't one.
function applyPlan(plan,{spaces,bookmarks=[],setupSpaces=[],firstRun=false,occupied=[],settingsNow=null,random}={}){
 const p=validatePlan(plan);if(!p)return null;
 const current=S.normalizeSpaces(spaces),busy=new Set(occupied||[]),made=new Set((Array.isArray(setupSpaces)?setupSpaces:[]).filter(id=>current.some(s=>s.id===id)&&!BOUND.includes(id)));
 const replace=!!firstRun&&current.every(s=>BOUND.includes(s.id)||made.has(s.id));
 const one=item=>S.normalizeSpaces([item])[0],looks=s=>({name:s.name,icon:s.icon,color:s.color,making:s.making===true});
 let list;
 if(replace){
  const byId=new Map(current.map(s=>[s.id,s])),pool=current.filter(s=>made.has(s.id)&&!busy.has(s.id)).map(s=>s.id),planned=new Set(p.spaces.map(s=>s.id).filter(Boolean)),used=new Set();list=[];
  for(const s of p.spaces){let id=s.id&&!used.has(s.id)?s.id:pool.find(x=>!used.has(x)&&!planned.has(x));
   if(id)list.push(one({...(byId.get(id)||{id}),...looks(s)}));
   else{const added=S.addSpace([...current,...list],looks(s),random).space;made.add(added.id);list.push(added);}
   used.add(list.at(-1).id);}
  for(const s of current)if(!used.has(s.id)&&busy.has(s.id))list.push(s);
 }else{
  list=[...current];const have=new Set(current.map(s=>same(s.name)));
  for(const s of p.spaces){if(have.has(same(s.name))||list.length>=S.MAX_SPACES)continue;list=S.addSpace(list,looks(s),random).spaces;have.add(same(s.name));}
 }
 // Settings: the plan's own, and a value an earlier choice left behind goes back to the default. With settingsNow
 // (the settings as they are) a value the person set themselves is left alone.
 const settings={};if(firstRun)for(const key of SETTING_KEYS){if(Object.prototype.hasOwnProperty.call(p.settings,key))settings[key]=p.settings[key];else if(!settingsNow||SETUP_VALUES[key]?.includes(settingsNow[key]))settings[key]=defaults[key];}
 const saved=new Set((Array.isArray(bookmarks)?bookmarks:[]).map(b=>b?.url));
 return {spaces:list,setupSpaces:list.map(s=>s.id).filter(id=>made.has(id)).slice(0,6),settings,favorites:p.sites.map(key=>({key,...P.SITES[key]})).filter(f=>!saved.has(f.url)),accent:p.accent,purpose:p.purpose,label:p.label,
  home:replace?list[0].id:null,replaced:replace};}

module.exports={planFor,heuristicPlan,customPlan,validatePlan,applyPlan,modelInput,fromModel,SETTING_KEYS};
