// Setups for the first launch (main process). A plan says what "Prism for …" brings: two or three spaces, an accent,
// favorite sites to offer, a few settings and three features to point out. Ready-made plans come from
// setup-presets.js; for "something else" Apple Intelligence proposes one on this Mac (customPlan), and when it can't,
// a keyword guess reads their field off the words. Both lean on setup-catalog.cjs, which knows the sites people in
// about 140 fields really use. Whatever the page or the model sends goes through validatePlan, so only known icons,
// colours, sites, settings and feature lines ever reach the profile; the only free text is the space names and the
// person's own label. Everything here is pure except customPlan, which awaits the model.
const P=require('./setup-presets.js'),C=require('./setup-catalog.cjs');require('./setup-locales.js');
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
 const sites=[];for(const key of Array.isArray(input.sites)?input.sites.slice(0,60):[])if(C.site(key)&&!sites.includes(key)&&sites.length<10)sites.push(key);
 const settings={};if(input.settings&&typeof input.settings==='object'&&!Array.isArray(input.settings))for(const key of SETTING_KEYS)if(Object.prototype.hasOwnProperty.call(input.settings,key)){const v=setting(key,input.settings[key]);if(v!==undefined)settings[key]=v;}
 const highlights=[];for(const item of Array.isArray(input.highlights)?input.highlights.slice(0,30):[]){const f=typeof item==='string'?P.featureOf(item):null;if(f&&!highlights.includes(f.label)&&highlights.length<3)highlights.push(f.label);}
 const preset=P.PURPOSES[input.purpose];
 return {purpose:input.purpose,label:(typeof input.label==='string'?tidy(input.label):'')||(preset?P.split(preset.phrase).word:''),accent:ACCENTS.includes(input.accent)?input.accent:'Glacier',spaces,sites,settings,highlights,
  source:['preset','ai','guess'].includes(input.source)?input.source:'guess'};}

// A ready-made setup as a plan, with its space names and its word in the person's language.
function planFor(id,language='en'){const p=typeof id==='string'&&Object.prototype.hasOwnProperty.call(P.PURPOSES,id)?P.PURPOSES[id]:null;if(!p)return null;const t=key=>translate(language,key);
 return validatePlan({purpose:p.id,label:P.split(t(p.phrase)).word,accent:p.accent,spaces:p.spaces.map(s=>({...s,name:t(s.name)})),sites:[...p.sites],settings:{...p.settings},highlights:[...p.highlights],source:'preset'});}

// ---- The guess: the field the words name (setup-catalog.cjs reads it, in the six languages), as a setup of its own:
// the field's space first, its sites, its accent and the three features that suit it. Settings come from the
// ready-made setup the field is closest to. Two fields said together ("student and gamer") each get a space.
const F=key=>P.FEATURES[key].label;
// Every value a setup can give a setting, so a later choice can tell its own leftovers from the person's settings.
const SETUP_VALUES={};for(const src of Object.values(P.PURPOSES))for(const [key,value] of Object.entries(src.settings||{}))(SETUP_VALUES[key]||=[]).push(value);
function fieldPlan(label,ids,language,locales){const fields=ids.map(C.field).filter(Boolean),first=fields[0];if(!first)return null;
 const base=planFor(first.like,language),t=key=>translate(language,key),colors=['',...EXTRA_COLORS.filter(c=>c!=='preset:'+first.accent)];
 const spaces=[{id:'work',name:t(first.space.name),icon:first.space.icon,color:'',...(first.space.making?{making:true}:{})}],second=fields[1]?.space||first.second;
 if(second&&same(t(second.name))!==same(spaces[0].name))spaces.push({name:t(second.name),icon:second.icon,color:colors[1]});
 spaces.push({id:'personal',name:t('Personal'),icon:'person',color:colors[spaces.length]});
 return validatePlan({...base,purpose:'custom',label,source:'guess',accent:first.accent,spaces,sites:C.pool(ids,locales,8),highlights:first.features.map(F)});}
// No field, or nothing typed: the everyday setup under the person's own words.
function planOf(label,ids,language,region){const made=ids.length?fieldPlan(label,ids,language,C.localesOf(language,region,label)):null;if(made)return made;
 const base=planFor('everyday',language);return validatePlan({...base,purpose:'custom',label:label||base.label,source:'guess'});}
function heuristicPlan(text,language='en',region=''){const label=tidy(text);return planOf(label,label?C.match(label):[],language,region);}

// ---- Apple Intelligence
// What the model is given to choose from (ai.cjs adds the language): it copies icon names, site keys, feature keys and
// an accent name from these lists, and writes only the space names. With a pool (the person's fields and the sites
// people in them use) each site comes with a note on what it is for; without one it is the fifty everyday sites.
function modelInput(text,pool=null){const known=(pool?.sites||[]).filter(key=>C.site(key));
 const sites=known.length?known.map(key=>({key,title:C.site(key).title,note:C.site(key).note})):Object.entries(P.SITES).map(([key,s])=>({key,title:s.title}));
 return {request:tidy(text),...(known.length&&pool.fields?.length?{fields:pool.fields.map(f=>String(f).slice(0,60)).slice(0,3)}:{}),icons:[...P.ICONS],sites,features:Object.entries(P.FEATURES).map(([key,f])=>({key,label:f.label})),accents:prismPresets.map(p=>({name:p.name,note:p.note}))};}
// The fields and their sites as the model gets them: the fields' own sites, then a few everyday ones it may still pick.
function poolFor(ids,locales){const fields=ids.map(C.field).filter(Boolean);if(!fields.length)return null;const own=C.pool(ids,locales,28);
 return {fields:fields.map(f=>f.name),own,sites:[...own,...C.EVERYDAY.filter(key=>!own.includes(key))]};}
// The model's answer as a plan. Anything missing or unknown is filled from the guess; without two usable spaces of its
// own plus Personal there is no plan (null), and the guess is used whole. With a pool, a site must be one it was
// offered (or an everyday one), at least four are the field's own, and too few picks are filled in the field's order.
const NOT_A_NAME=/[<>{}[\]\\|]|https?:|www\.|\//i;
function fromModel(raw,guess,language='en',pool=null){if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.spaces))return null;
 const lower=v=>typeof v==='string'?v.trim().toLowerCase():'',accent=ACCENTS.find(a=>a.toLowerCase()===lower(raw.accent))||guess.accent;
 const colors=['',...EXTRA_COLORS.filter(c=>c!=='preset:'+accent)],spaces=[];
 for(const item of raw.spaces.slice(0,6)){const name=typeof item?.name==='string'?spaceName(item.name):'';if(!name||NOT_A_NAME.test(name)||spaces.some(s=>same(s.name)===same(name)))continue;spaces.push({name,icon:lower(item.icon),color:colors[spaces.length]});if(spaces.length===3)break;}
 if(!spaces.length)return null;
 if(spaces.length===1){const personal=translate(language,'Personal');if(same(personal)===same(spaces[0].name))return null;spaces.push({name:personal,icon:'person',color:colors[1]});}
 // Only what the model was shown counts. With a field, the sites special to it lead (at least five of them, in the
 // model's order, topped up in the field's), and the everyday ones it chose follow.
 const offered=new Set(pool?pool.sites:Object.keys(P.SITES)),byTitle=new Map([...offered].map(key=>[C.site(key).title.toLowerCase(),key])),most=pool?10:8;let sites=[];
 for(const item of Array.isArray(raw.sites)?raw.sites.slice(0,30):[]){const v=lower(item),key=offered.has(v)?v:byTitle.get(v);if(key&&!sites.includes(key)&&sites.length<most)sites.push(key);}
 if(pool){const every=new Set(C.EVERYDAY),special=key=>pool.own.includes(key)&&!every.has(key),mine=sites.filter(special);for(const key of pool.own){if(mine.length>=5)break;if(special(key)&&!mine.includes(key))mine.push(key);}sites=[...mine,...sites.filter(key=>!special(key))].slice(0,most);}
 if(sites.length<(pool?6:4))for(const key of guess.sites)if(!sites.includes(key)&&sites.length<8)sites.push(key);
 const highlights=[];for(const item of Array.isArray(raw.features)?raw.features.slice(0,12):[]){const f=P.featureOf(typeof item==='string'?item.trim():'');if(f&&!highlights.includes(f.label)&&highlights.length<3)highlights.push(f.label);}
 for(const label of guess.highlights)if(!highlights.includes(label)&&highlights.length<3)highlights.push(label);
 return validatePlan({purpose:'custom',label:guess.label,accent,spaces,sites,settings:guess.settings,highlights,source:'ai'});}
// A setup for what the person typed. ai is the object from createAI. The words name a field most of the time; when
// they don't, or say more than a field's name, the model is first asked which fields fit (setupFields, a few seconds
// at most). Then it builds the setup from those fields' sites (setupPlan). Never throws: a model that is off, busy,
// slow or wrong leaves the guess.
const within=(work,ms)=>{let timer;return Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Apple Intelligence took too long.')),Math.max(1,ms));})]).finally(()=>clearTimeout(timer));};
async function customPlan(text,{ai=null,language='en',region='',timeout=20000}={}){
 const label=tidy(text),read=label?C.read(label):{ids:[],rest:0};let ids=read.ids,guess=planOf(label,ids,language,region);if(!label||typeof ai?.setupPlan!=='function')return guess;
 const limit=Math.max(1,Number(timeout)||20000),started=Date.now();
 if(typeof ai.setupFields==='function'&&(!ids.length||read.rest>=3)){
  try{const raw=await within(()=>ai.setupFields(label,C.fieldLines()),Math.min(8000,limit*.4)),more=[];
   for(const item of Array.isArray(raw?.fields)?raw.fields.slice(0,6):[]){const id=typeof item==='string'?item.trim().toLowerCase().split(/[^a-z0-9]/)[0]:'';if(C.field(id)&&!ids.includes(id)&&!more.includes(id))more.push(id);}
   if(more.length){ids=[...ids,...more].slice(0,3);guess=planOf(label,ids,language,region);}}catch{}}
 const pool=poolFor(ids,C.localesOf(language,region,label));let raw=null;
 try{raw=await within(()=>ai.setupPlan(label,pool&&{fields:pool.fields,sites:pool.sites}),Math.max(1,limit-(Date.now()-started)));}catch{return guess;}
 try{return fromModel(raw,guess,language,pool)||guess;}catch{return guess;}}
// The sites of a plan that the setup pages don't know (they only carry the fifty everyday ones): name, address, colour
// and a drawn icon where there is one. The page learns them from here; a plan itself only ever holds keys.
function extrasFor(plan){const out={};let marks=null;for(const key of Array.isArray(plan?.sites)?plan.sites:[]){const s=C.site(key);if(!s||Object.prototype.hasOwnProperty.call(P.SITES,key))continue;
  try{marks??=require('./setup-marks.cjs');}catch{marks={};}out[key]={title:s.title,url:s.url,color:s.color,icon:marks.src?.(key)||''};}
 return out;}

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
 return {spaces:list,setupSpaces:list.map(s=>s.id).filter(id=>made.has(id)).slice(0,6),settings,favorites:p.sites.map(key=>{const s=C.site(key);return {key,title:s.title,url:s.url,color:s.color};}).filter(f=>!saved.has(f.url)),accent:p.accent,purpose:p.purpose,label:p.label,
  home:replace?list[0].id:null,replaced:replace};}

module.exports={planFor,heuristicPlan,customPlan,validatePlan,applyPlan,modelInput,fromModel,extrasFor,SETTING_KEYS};
