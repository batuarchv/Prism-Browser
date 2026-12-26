// Memory (0.71): what Prism learns about how you use it, so Beam, Organize tabs and download names fit you better.
//
// Two kinds of things, both kept only on this Mac, encrypted with the macOS Keychain (safeStorage):
// - things you tell it: "remember …" in Beam, or Add in Settings → AI & assistants → Memory;
// - things it notices: which sites you open at which part of the day, the group names you type, and how you change
//   the download names Apple Intelligence suggests.
// It never learns from Private, from pages that look like sign-in, payment, banking, health or government pages, and
// it never stores page text, form contents or passwords. Every item can be seen, changed or deleted in Settings, and
// learning can be turned off (settings.memoryLearn). Only short lines from it go to the AI, with each request.
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const SENSITIVE=/(^|[.\-/])(bank|banka|bankasi|bankası|paypal|stripe|iyzico|papara|revolut|wise|klarna|payoneer|checkout|payment|payments|pay|odeme|ödeme|wallet|cuzdan|login|signin|sign-in|logout|auth|oauth|sso|accounts|account|password|passwords|2fa|mfa|health|saglik|sağlık|hastane|enabiz|e-nabiz|mhrs|turkiye\.gov|edevlet|e-devlet|gib|tax|vergi|insurance|sigorta)([.\-/]|$)/i;
// Banks and payment apps whose names don't say "bank".
const BANKS=/(^|\.)(garantibbva|garanti|yapikredi|qnb|qnbfinansbank|enpara|kuveytturk|albaraka|ziraat|teb|odeabank|papara|ininal|tosla|param|hepsipay|paycell|chase|wellsfargo|citi|hsbc|barclays|monzo|n26|santander|bbva|ing|revolut|venmo|cash\.app|coinbase|binance|btcturk|paribu)\./i;
// A page Prism should not learn from: not http(s), a local address, or anything that looks sensitive.
function sensitive(url){try{const u=new URL(url);if(!/^https?:$/.test(u.protocol))return true;const h=u.hostname;
 if(h==='localhost'||/^[\d.]+$/.test(h)||h.endsWith('.local')||!h.includes('.'))return true;return /bank|banka/i.test(h)||BANKS.test(h)||SENSITIVE.test(h+u.pathname);}catch{return true;}}
const hostOf=url=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
// Parts of the day, by the Mac's clock.
function slotOf(at=Date.now()){const d=new Date(at),h=d.getHours(),day=d.getDay(),week=day===0||day===6?'weekend':'weekday';
 return week+'-'+(h>=5&&h<12?'morning':h>=12&&h<18?'afternoon':h>=18&&h<23?'evening':'night');}
const SLOT_WORDS={'weekday-morning':'weekday mornings','weekday-afternoon':'weekday afternoons','weekday-evening':'weekday evenings','weekday-night':'late at night on weekdays','weekend-morning':'weekend mornings','weekend-afternoon':'weekend afternoons','weekend-evening':'weekend evenings','weekend-night':'late at night on weekends'};
const clean=text=>String(text||'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,200);
const empty=()=>({facts:[],visits:{},renames:[],groups:[],muted:[],folders:{},decayed:Date.now()});
function createUserMemory({file,safeStorage,settings,emit=()=>{},now=()=>Date.now(),delay=4000}){
 let data=empty(),loaded=false,timer=null;
 const on=()=>settings.memoryLearn!==false;
 async function load(){try{const raw=await fs.promises.readFile(file);const text=safeStorage?.decryptStringAsync?(await safeStorage.decryptStringAsync(raw)).result:raw.toString('utf8');const v=JSON.parse(text);
  data={...empty(),...v,facts:Array.isArray(v.facts)?v.facts.slice(0,100):[],renames:Array.isArray(v.renames)?v.renames.slice(-12):[],groups:Array.isArray(v.groups)?v.groups.slice(-20):[],muted:Array.isArray(v.muted)?v.muted.slice(-300):[],visits:v.visits&&typeof v.visits==='object'?v.visits:{},folders:v.folders&&typeof v.folders==='object'&&!Array.isArray(v.folders)?v.folders:{}};}catch{data=empty();}loaded=true;return data;}
 // Written a few seconds after a change, encrypted; with no Keychain encryption it stays in memory until quit.
 function save(){clearTimeout(timer);timer=setTimeout(flush,delay);timer.unref?.();}
 async function flush(){clearTimeout(timer);timer=null;try{if(!safeStorage?.isAsyncEncryptionAvailable||!await safeStorage.isAsyncEncryptionAvailable())return;const bytes=await safeStorage.encryptStringAsync(JSON.stringify(data));
  await fs.promises.mkdir(path.dirname(file),{recursive:true});await fs.promises.writeFile(file+'.tmp',bytes,{mode:0o600});await fs.promises.rename(file+'.tmp',file);}catch{}}
 // Older visits count less each week, so habits follow you as they change.
 function decay(){const t=now();if(t-(data.decayed||0)<7*864e5)return;const weeks=Math.min(8,Math.floor((t-(data.decayed||t))/(7*864e5)));const f=Math.pow(0.8,weeks||1);
  for(const [h,v] of Object.entries(data.visits)){for(const k of Object.keys(v.slots||{})){v.slots[k]=Math.round(v.slots[k]*f*10)/10;if(v.slots[k]<0.5)delete v.slots[k];}if(!Object.keys(v.slots||{}).length)delete data.visits[h];}data.decayed=t;}
 function visit(url){if(!loaded||!on()||sensitive(url))return;const h=hostOf(url);if(!h)return;decay();const v=data.visits[h]||={slots:{},last:0};const t=now();
  if(t-v.last<10*60000)return;// one visit per site per ten minutes, so reloads and clicks around a site count once
  v.last=t;const s=slotOf(t);v.slots[s]=(v.slots[s]||0)+1;
  const hosts=Object.keys(data.visits);if(hosts.length>300){hosts.sort((a,b)=>total(data.visits[a])-total(data.visits[b]));for(const x of hosts.slice(0,hosts.length-300))delete data.visits[x];}save();}
 const total=v=>Object.values(v?.slots||{}).reduce((a,b)=>a+b,0);
 // You changed an Apple Intelligence download name: the pair shows how you like files named.
 function renamed(suggested,final){if(!loaded||!on())return;const a=clean(suggested).slice(0,100),b=clean(final).slice(0,100);if(!a||!b||a===b)return;data.renames=[...data.renames.filter(r=>r.to!==b),{from:a,to:b,at:now()}].slice(-12);save();emit();}
 // Sorted downloads: you moved a file from a site into a folder (folder ''), or asked to keep that site's files in
 // Downloads. Remembered per site, newest 60 sites; never for sensitive sites.
 function filed(site,folder){if(!loaded||!on())return;const h=String(site||'').replace(/^www\./,'').toLowerCase();if(!h||sensitive('https://'+h+'/'))return;const f=clean(folder).slice(0,60);
  const next={...data.folders};delete next[h];next[h]=f;const keys=Object.keys(next);for(const k of keys.slice(0,Math.max(0,keys.length-60)))delete next[k];data.folders=next;save();emit();}
 function folderFor(site){if(!loaded||!on())return undefined;const h=String(site||'').replace(/^www\./,'').toLowerCase();return Object.prototype.hasOwnProperty.call(data.folders,h)?data.folders[h]:undefined;}
 function groupNamed(name){if(!loaded||!on())return;const n=clean(name).slice(0,40);if(!n)return;data.groups=[...data.groups.filter(g=>g.toLowerCase()!==n.toLowerCase()),n].slice(-20);save();emit();}
 function remember(text){if(!loaded)throw Error('Memory is still loading.');const t=clean(text).replace(/^(that|şunu|sunu)\s+/i,'');if(t.length<2)throw Error('Say what to remember.');
  const same=data.facts.find(f=>f.text.toLowerCase()===t.toLowerCase());if(same)return same;const fact={id:randomUUID(),text:t,added:now()};data.facts=[...data.facts,fact].slice(-100);save();emit();return fact;}
 function edit(id,text){const f=data.facts.find(x=>x.id===id);const t=clean(text);if(!f||!t)return false;f.text=t;save();emit();return true;}
 // Forget by id (Settings), or by words (Beam: "forget my gym times").
 function forget(what){const before=JSON.stringify(data);const key=String(what||'');
  if(key.startsWith('fact:'))data.facts=data.facts.filter(f=>'fact:'+f.id!==key);
  else if(key.startsWith('habit:')){const host=key.slice(6);delete data.visits[host];data.muted=[...new Set([...data.muted,host])].slice(-300);}
  else if(key.startsWith('folder:')){const next={...data.folders};delete next[key.slice(7)];data.folders=next;}
  else if(key==='renames')data.renames=[];else if(key==='groups')data.groups=[];
  else{const words=clean(key).toLowerCase().split(' ').filter(w=>w.length>2);if(words.length)data.facts=data.facts.filter(f=>!words.every(w=>f.text.toLowerCase().includes(w)));}
  const changed=JSON.stringify(data)!==before;if(changed){save();emit();}return changed;}
 function clear(){data=empty();loaded=true;save();emit();}
 // Sites you usually open at a part of the day: at least four visits there, and most of that site's visits.
 function habits(){const by={};for(const [h,v] of Object.entries(data.visits)){if(data.muted.includes(h))continue;const sum=total(v);for(const [s,n] of Object.entries(v.slots||{}))if(n>=4&&n/sum>=0.3)(by[s]||=[]).push([h,n]);}
  return Object.entries(by).map(([slot,list])=>({slot,sites:list.sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0])})).sort((a,b)=>Object.keys(SLOT_WORDS).indexOf(a.slot)-Object.keys(SLOT_WORDS).indexOf(b.slot));}
 // What Settings shows: every item, as data the window turns into sentences.
 function list(){return {learning:on(),facts:data.facts.map(f=>({id:'fact:'+f.id,text:f.text,added:f.added})),habits:habits().map(h=>({slot:h.slot,sites:h.sites,ids:h.sites.map(s=>'habit:'+s)})),renames:data.renames.slice(-5).map(r=>({from:r.from,to:r.to})),groups:data.groups.slice(-8),folders:Object.entries(data.folders).slice(-8).map(([site,folder])=>({id:'folder:'+site,site,folder}))};}
 // Short lines for one request. Things you told Prism always go; the rest only where it helps that request.
 function forPrompt(purpose,{at=now()}={}){if(!loaded)return [];const lines=data.facts.slice(-8).map(f=>f.text);
  if(on()){if(purpose==='beam'){const slot=slotOf(at),h=habits().find(x=>x.slot===slot);if(h)lines.push('Usually opens '+h.sites.join(', ')+' on '+SLOT_WORDS[slot]+'.');}
   if(purpose==='name')for(const r of data.renames.slice(-3))lines.push('Renamed a suggested file name "'+r.from+'" to "'+r.to+'".');
   if(purpose==='folder')for(const [site,folder] of Object.entries(data.folders).slice(-6))if(folder)lines.push('Files from '+site+' go in the folder "'+folder+'".');
   if(purpose==='topics'&&data.groups.length)lines.push('Tab group names this person uses: '+data.groups.slice(-8).join(', ')+'.');}
  return lines.slice(0,12).map(x=>x.slice(0,120));}
 return {load,flush,visit,renamed,groupNamed,filed,folderFor,remember,edit,forget,clear,list,forPrompt,habits,get loaded(){return loaded;}};
}
// Beam phrases that talk to the memory itself, in Prism's languages. Returns {kind,text} or null.
function memoryCommand(query){const q=String(query||'').trim();let m;
 if((m=/^(?:please\s+)?(?:remember|note)(?:\s+that)?[:,]?\s+(.{2,})$/i.exec(q))||(m=/^(?:şunu\s+|sunu\s+)?(?:hatırla|hatirla|aklında tut|aklinda tut|not al)[:,]?\s+(.{2,})$/i.exec(q))||(m=/^(.{2,}?)[,.]?\s+(?:hatırla|hatirla|aklında tut|aklinda tut)$/i.exec(q))||(m=/^(?:recuerda|lembra|lembre-se|retiens|souviens-toi|запам['’]ятай)(?:\s+que)?[:,]?\s+(.{2,})$/i.exec(q)))return {kind:'remember',text:m[1]};
 if((m=/^(?:forget|unut)[:,]?\s+(.{2,})$/i.exec(q))||(m=/^(.{2,}?)[,.]?\s+(?:unut)$/i.exec(q)))return {kind:'forget',text:m[1]};
 if(/^(what do you (know|remember) about me|what have you learned|ne biliyorsun|hakkımda ne biliyorsun|neler hatırlıyorsun|beni ne kadar tanıyorsun)\??$/i.test(q))return {kind:'show'};
 return null;}
module.exports={createUserMemory,memoryCommand,sensitive,slotOf,SLOT_WORDS};
