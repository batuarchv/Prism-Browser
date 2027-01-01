// What people in a field really open (main process only; the setup pages never load this). The three parts hold about
// 1,800 sites and 140 fields: a gamer, a colorist, a tax accountant, a ceramicist. setup-plan.cjs uses it twice: the
// keyword guess reads a field off the words someone typed after "for", and Apple Intelligence is handed that field's
// sites with a note on each, so it chooses among the sites people in the field use instead of fifty general ones.
// A field's words are matched without accents at the start of a word; a_b is two words in a row; a word of three
// letters or fewer must be the whole word (the last word of a pair may still be a beginning: game_dev); a word in
// capitals (IT) must be typed in capitals.
const P=require('./setup-presets.js');
const PARTS=[require('./setup-catalog-play.cjs'),require('./setup-catalog-make.cjs'),require('./setup-catalog-work.cjs')];

// What the sites every setup already knew are for, in the same words the parts use.
const BASE_NOTES={youtube:'video, tutorials and music',google:'search',gmail:'email',whatsapp:'messages',wikipedia:'encyclopedia',spotify:'music and podcasts',instagram:'photos, reels and messages',netflix:'films and series',
 maps:'maps and directions',chatgpt:'AI assistant',claude:'AI assistant for writing, code and analysis',github:'code hosting',figma:'interface design and prototypes',pinterest:'visual ideas and moodboards',behance:'design portfolios',
 dribbble:'design shots and jobs',arena:'slow, connected boards of references',cosmos:'clean visual moodboards',googlefonts:'free fonts',unsplash:'free photos',canva:'quick graphics and presentations',notion:'notes, docs and wikis',
 docs:'documents',sheets:'spreadsheets',slides:'presentations',drive:'files',calendar:'calendar',classroom:'classes and assignments',scholar:'search for papers',translate:'translation',khan:'free lessons and exercises',
 quizlet:'flashcards',kahoot:'live quizzes',duolingo:'language practice',stackoverflow:'programming questions and answers',mdn:'web platform reference',npm:'JavaScript packages',hackernews:'tech news and discussion',
 linear:'issue tracking for software teams',x:'news and conversation as it happens',reddit:'communities for every interest',linkedin:'professional network and jobs',twitch:'live streams',discord:'community and voice chat',
 soundcloud:'music uploads and new artists',bandcamp:'buy music straight from artists',amazon:'shopping',outlook:'email and calendar',telegram:'messages and channels',pubmed:'biomedical literature search'};

const strip=value=>String(value??'').toLowerCase().normalize('NFD').replace(/\p{M}+/gu,'').replace(/ı/g,'i');
const bare=value=>String(value??'').normalize('NFD').replace(/\p{M}+/gu,'');
const list=value=>String(value||'').split(/\s+/).filter(Boolean);

const SITES=Object.create(null),problems=[];
for(const [key,s] of Object.entries(P.SITES))SITES[key]={title:s.title,url:s.url,color:s.color,note:BASE_NOTES[key]||''};
for(const part of PARTS)for(const line of part.sites.split('\n')){if(!line.trim())continue;const [key,title,address,color,note]=line.split(' | ').map(v=>v.trim());
 if(!key||!title||!address||!color||!note){problems.push('bad line: '+line);continue;}if(SITES[key]){problems.push('twice: '+key);continue;}
 SITES[key]={title,url:'https://'+address+(address.includes('/')?'':'/'),color,note};}

// A word of a field: its parts as typed tokens must start, and whether it has to be typed in capitals.
// A word that begins with ~ only counts when nothing surer was found ("school" beside "teacher" is not a student).
const word=raw=>{const weak=raw.startsWith('~');if(weak)raw=raw.slice(1);const exact=/\p{Lu}/u.test(raw)&&raw===raw.toUpperCase(),parts=raw.split('_').filter(Boolean).map(p=>exact?bare(p):strip(p));return {parts,exact,weak,size:parts.join('').length};};
const LOCALES=['tr','es','pt','fr','uk'];
const FIELDS=[],BY_ID=Object.create(null);
for(const part of PARTS)for(const f of part.fields){
 const field={id:f.id,name:f.name,hint:f.hint||'',like:f.like||'everyday',accent:f.accent||'Glacier',space:{name:f.space[0],icon:f.space[1],...(f.space[2]?{making:true}:{})},second:f.second?{name:f.second[0],icon:f.second[1]}:null,
  features:list(f.features),words:list(f.words).map(word),sites:list(f.sites),local:Object.fromEntries(LOCALES.filter(l=>f[l]).map(l=>[l,list(f[l])])),over:list(f.over),bound:list(f.bound),weak:!!f.weak,lead:!!f.lead,tail:!!f.tail,home:!!f.home};
 if(BY_ID[field.id]){problems.push('field twice: '+field.id);continue;}FIELDS.push(field);BY_ID[field.id]=field;}

// ---- Reading a field off what someone typed
// Every word of every field is tried at every place in the text. Where two fields claim the same typed word, the
// longer match keeps it ("game developer" is a game developer, not a developer), and equal ones share it.
function read(text){
 const raw=bare(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0,40),tokens=raw.map(strip),hits=[];
 for(const field of FIELDS)for(const w of field.words){const n=w.parts.length;
  for(let i=0;i+n<=tokens.length;i++){let ok=true;for(let j=0;j<n&&ok;j++){const p=w.parts[j],t=(w.exact?raw:tokens)[i+j];ok=w.exact||(p.length<=3&&(n===1||j<n-1))?t===p:t.startsWith(p);}
   if(ok)hits.push({field,at:i,n,score:n*100+w.size,weak:w.weak||field.weak});}}
 const best=tokens.map(()=>0);for(const h of hits)for(let j=0;j<h.n;j++)best[h.at+j]=Math.max(best[h.at+j],h.score);
 const found=new Map(),taken=new Set();
 for(const h of hits){let keeps=true;for(let j=0;j<h.n;j++)if(best[h.at+j]!==h.score)keeps=false;if(!keeps)continue;for(let j=0;j<h.n;j++)taken.add(h.at+j);
  const was=found.get(h.field.id);found.set(h.field.id,{field:h.field,at:was?Math.min(was.at,h.at):h.at,weak:(was?was.weak:true)&&h.weak});}
 let rows=[...found.values()];
 // A field that is the plain form of another one found steps aside (designer beside UX), and a weak one beside anything.
 const gone=new Set();for(const r of rows)for(const id of r.field.over)gone.add(id);rows=rows.filter(r=>!gone.has(r.field.id));
 if(rows.some(r=>!r.weak))rows=rows.filter(r=>!r.weak);
 // First said, first served; "history teacher" is a teacher first, and "freelance" or "mum" never leads.
 const place=r=>r.at+(r.field.lead?-2.5:0)+(r.field.tail?100:0);rows.sort((a,b)=>place(a)-place(b));
 // rest: how many other words of some length there are, which is how much the text says beyond its fields.
 return {ids:rows.slice(0,3).map(r=>r.field.id),rest:tokens.filter((t,i)=>!taken.has(i)&&t.length>=3).length};}
const match=text=>read(text).ids;

// ---- A field's sites
// Where the person is: their language, their region, and the letters they typed.
const REGIONS={TR:'tr',ES:'es',MX:'es',AR:'es',CO:'es',CL:'es',PE:'es',BR:'pt',PT:'pt',FR:'fr',BE:'fr',UA:'uk'};
function localesOf(language,region,text){const out=new Set();if(LOCALES.includes(language))out.add(language);const r=REGIONS[String(region||'').toUpperCase()];if(r)out.add(r);
 const t=String(text||'');if(/[ğşıİĞŞ]/.test(t))out.add('tr');if(/[іїєґІЇЄҐ]/.test(t))out.add('uk');return [...out];}
// One field's sites in order, with the local ones after the first three, or first of all where the work itself is
// local (law, tax, schools). There, the sites bound to another country's courts, tax office or market are left out
// once the person's own are known: a lawyer in Ankara has no use for PACER.
function fieldSites(id,locales=[]){const f=BY_ID[id];if(!f)return [];const local=[];for(const l of locales)for(const key of f.local[l]||[])if(!local.includes(key))local.push(key);
 const lead=f.home?0:3,rest=local.length?f.sites.filter(key=>!f.bound.includes(key)):f.sites,out=[];for(const key of [...rest.slice(0,lead),...local,...rest.slice(lead)])if(SITES[key]&&!out.includes(key))out.push(key);return out;}
// The sites of up to three fields as one list: two from the first field for every one from the others.
function pool(ids,locales=[],limit=30){const lists=ids.filter(id=>BY_ID[id]).slice(0,3).map(id=>fieldSites(id,locales)),out=[];let moved=true;
 while(moved&&out.length<limit){moved=false;lists.forEach((l,i)=>{for(let take=i?1:2;take>0&&out.length<limit;){const key=l.shift();if(key===undefined)break;if(out.includes(key))continue;out.push(key);take--;moved=true;}});}
 return out;}
// A few everyday sites the model may still choose, whatever the field.
const EVERYDAY=['gmail','calendar','youtube','whatsapp','maps','chatgpt','spotify','docs'];

const site=key=>typeof key==='string'&&SITES[key]||null;
const field=id=>typeof id==='string'&&BY_ID[id]||null;
// The fields as the model reads them, one short line each (the on-device model reads about 4,000 tokens at most, so
// a hint is cut to its first things).
const brief=hint=>{let out='';for(const part of hint.split(', ')){if(out&&(out+', '+part).length>34)break;out=out?out+', '+part:part;}return out;};
const fieldLines=()=>FIELDS.map(f=>f.id+': '+f.name+(f.hint?', '+brief(f.hint):''));
module.exports={SITES,FIELDS,EVERYDAY,problems,read,match,localesOf,fieldSites,pool,site,field,fieldLines,strip};
