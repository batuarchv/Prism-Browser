'use strict';
// Passwords, cards, contacts, passkeys, site sign-ins, spaces and their profiles, history, Reading List, page notes,
// boards and Spectrum between this Mac and a linked iPhone (0.72). They travel only inside phone-link.cjs's sealed messages, straight from one device to the other: never in the sync folder,
// so never in iCloud. Both devices run this file; the phone through ios/Prism/Continuity/direct.js. It must stay free
// of Node, because JavaScriptCore has none.
//
// Each side keeps a ledger: for every record the time it last changed and a short hash, never the record itself.
// Looking at the store again shows what changed since. The newest change wins and a deletion leaves a tombstone.
// The Mac numbers its changes, so the phone only says "after 120"; the phone marks its own until the Mac has them.
//   phone → Mac  more: {epoch, kinds:{history:{since, rows}}, secrets:{passwords:<one per switching on>, …}}
//   Mac → phone  more: {epoch, kinds:{history:{to, rows, next?}}, secrets:{passwords:'ask'|'on'|'no', …}}
//   rows: [time, value] or [time, null, key]
const DAY=86400000,TOMBSTONES=180*DAY,HISTORY=2000,BYTES=3*1024*1024;
const text=(v,n)=>String(v??'').slice(0,n),count=(v,hi)=>Number.isFinite(+v)?Math.max(0,Math.min(hi,Math.round(+v))):0,time=v=>Number.isFinite(v)&&v>0?Math.round(v):0;
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'')?String(v).toLowerCase():'';
// cyrb53: only to notice that something changed, never to protect it.
function hash(value){const s=typeof value==='string'?value:JSON.stringify(value);let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
 a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return (4294967296*(2097151&b)+(a>>>0)).toString(36);}
// One spelling per address on both devices. new URL() differs a little between Chromium and iOS, so it isn't used.
function address(value){const m=/^\s*(https?):\/\/([^/?#\s]+)([^?#\s]*)(\?[^#\s]*)?(#\S*)?\s*$/i.exec(String(value||''));if(!m||m[2].includes('@'))return '';
 const scheme=m[1].toLowerCase(),host=m[2].toLowerCase().replace(scheme==='https'?/:443$/:/:80$/,'');if(!/^[a-z0-9.\-_:[\]]+$/.test(host))return '';
 let rest=(m[3]||'/')+(m[4]||'')+(m[5]||'');try{rest=rest.replace(/[^\x21-\x7e]+/g,encodeURIComponent);}catch{return '';}const url=scheme+'://'+host+rest;return url.length<=4096?url:'';}
const TRACKING=/^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|si|ref_src)(?:=|$)/i;
// The page a note belongs to: without its #part and tracking parameters (page-tools.cjs noteKey, Library.key).
function page(value){const url=address(value).replace(/#.*$/,'');if(!url)return '';const i=url.indexOf('?'),base=(i<0?url:url.slice(0,i)).replace(/\/$/,''),query=i<0?[]:url.slice(i+1).split('&').filter(p=>p&&!TRACKING.test(p)).sort();return base+(query.length?'?'+query.join('&'):'');}

const BOARD=/^[a-z0-9][a-z0-9-]{0,39}$/,ITEM=/^[a-z0-9-]{4,40}$/,PICTURE=/^[0-9a-f]{32}$/,DEVICE=/^[0-9a-f-]{36}$/;
const tidy=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==''&&v!==undefined&&v!==0));
function item(v){if(!v||!BOARD.test(v.board||'')||v.board==='private'||v.board==='boards'||!ITEM.test(v.id||''))return null;const out={board:v.board,id:v.id,kind:v.kind,at:time(v.at)};
 switch(v.kind){
 case 'image':if(!PICTURE.test(v.pic||''))return null;out.pic=v.pic;out.w=count(v.w,1e5);out.h=count(v.h,1e5);out.title=text(v.title,200);break;
 case 'link':out.url=address(v.url);if(!out.url)return null;out.title=text(v.title,200);break;
 case 'color':out.hex=hex(v.hex);if(!out.hex)return null;out.name=text(v.name,40);break;
 case 'palette':out.colors=(Array.isArray(v.colors)?v.colors:[]).map(hex).filter(Boolean).slice(0,12);if(!out.colors.length)return null;break;
 case 'font':{const f=v.font||{};out.font={family:text(f.family,80)||'Serif',weight:count(f.weight,1000)||400,size:count(f.size,400)||32,sample:text(f.sample,160)};break;}
 case 'note':out.text=text(v.text,4000);if(!out.text.trim())return null;out.tint=hex(v.tint);break;
 default:return null;}
 out.page=address(v.page);return tidy(out);}
const HOST=/^[a-z0-9.\-_]{1,253}$/i;
function days(list){return (Array.isArray(list)?list:[]).filter(d=>d&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(d.day)&&d.by&&typeof d.by==='object').slice(-28).map(d=>({day:d.day,by:Object.fromEntries(Object.entries(d.by).slice(0,13).filter(([,p])=>p&&Array.isArray(p.hours)&&p.hours.length===24).map(([name,p])=>[text(name,60),
 {active:count(p.active,1440),making:count(p.making,1440),hours:p.hours.map(m=>count(m,60)),kinds:Object.fromEntries(Object.entries(p.kinds||{}).slice(0,20).map(([k,m])=>[text(k,20),count(m,1440)])),focus:count(p.focus,1440),switches:count(p.switches,1e5)}]))}));}

// Cards and contacts are wallet.cjs's, passkeys passkeys.cjs's, spaces and profiles spaces.cjs's and profiles.cjs's.
// What only one device knows (ids of cards, when something was last used) stays there.
const line=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ').replace(/ +/g,' ').trim().slice(0,n);
const CONTACT={name:150,given:80,family:80,organization:150,email:254,phone:40,district:100,city:100,state:100,postalCode:20,country:60};
const SPACE=/^[a-z0-9][a-z0-9-]{0,39}$/,PROFILE=/^p-[a-z0-9]{4,16}$/,BASE64=/^[A-Za-z0-9+/_-]+=*$/;
function contact(v){const out={};for(const [k,n] of Object.entries(CONTACT)){const t=line(v?.[k],n);if(t)out[k]=t;}
 const street=String(v?.street??'').slice(0,300).split('\n').map(s=>line(s,300)).filter(Boolean).slice(0,3).join('\n');if(street)out.street=street;
 return out.name||out.email||out.street||out.phone?out:null;}
// The same person at the same address, as wallet.cjs addressKey sees it.
const person=v=>[v.name,v.email,v.street,v.postalCode].map(t=>String(t||'').toLowerCase().replace(/[\s,.]+/g,'')).join('|').replace(/^\|\|\|$/,()=>'tel:'+String(v.phone||'').replace(/\D/g,''));

// Site sign-ins are the cookies of one site in one profile. Only lasting ones count as being signed in: HttpOnly cookies
// with a date, without the ones that only count visitors or tell a person from a robot. Those last belong to one
// browser and are never sent. Apple's own sign-in locks accounts that move between browsers, so it stays where it is.
const TIED=/^(__cf|cf_|_cfuvid|_abck|ak_bmsc|bm_|datadome|_px|pxcts|incap_|visid_incap|nlbi_|reese84|aws-waf-token|AWSALB|__ddg)/i,ANYONE=/^(NID|AEC|IDE|SOCS|CONSENT|DV|__Secure-ENID|__Secure-BUCKET|__Secure-ROLLOUT_TOKEN|VISITOR_|__Secure-YNID|YSC|datr|mid|ig_did|_device_id|GUEST_ID|ARRAffinity|TS[0-9a-f]{6,}|BIGip|MUID)/i,STAYS=['apple.com','icloud.com'];
const SECOND=new Set(['com','co','org','net','gov','edu','ac','gen','bel','k12']);
function site(host){const h=String(host||'').toLowerCase().replace(/^\.+|\.+$/g,'');if(!/^[a-z0-9.-]{1,253}$/.test(h)||/^[\d.]+$/.test(h)||!h.includes('.'))return '';const p=h.split('.');
 return p.slice(p.length>2&&SECOND.has(p.at(-2))&&p.at(-1).length===2?-3:-2).join('.');}
function cookie(v,home){if(!v||typeof v.name!=='string'||!/^[^\s=;,\u0000-\u001f\u007f]{1,256}$/.test(v.name)||typeof v.value!=='string'||v.value.length>4096||/[;\u0000-\u001f\u007f]/.test(v.value)||TIED.test(v.name))return null;
 const domain=String(v.domain||'').toLowerCase();if(!/^\.?[a-z0-9.-]{1,253}$/.test(domain)||site(domain)!==home)return null;const path=String(v.path||'/');if(path[0]!=='/'||path.length>1024||/[;\u0000-\u001f]/.test(path))return null;
 return {name:v.name,value:v.value,domain,path,...(time(v.expires)?{expires:time(v.expires)}:{}),...(v.secure?{secure:true}:{}),...(v.http?{http:true}:{}),...(['lax','strict','none'].includes(v.same)?{same:v.same}:{})};}
const lasting=v=>[...new Set(v.cookies.filter(c=>c.http&&c.expires&&!ANYONE.test(c.name)).map(c=>c.name))].sort();
function signin(v){const home=site(v?.site);if(!home||home!==v.site||STAYS.includes(home)||v.profile&&!PROFILE.test(v.profile))return null;
 const cookies=(Array.isArray(v.cookies)?v.cookies:[]).map(c=>cookie(c,home)).filter(Boolean).slice(0,120),out={profile:v.profile||'',site:home,cookies};return lasting(out).length?out:null;}

// clean: what may travel, the same on both sides. key: what makes two records the same one. first: how old a record
// counts as when the ledger sees it for the first time, so that two devices that never met agree on who is newer.
const KINDS={
 passwords:{clean(v){const m=/^https:\/\/[^/?#]+/i.exec(String(v?.origin||'')),origin=m?address(m[0]).replace(/\/$/,''):'';if(!origin||typeof v.username!=='string'||typeof v.password!=='string'||!v.password||v.username.length>4096||v.password.length>16384)return null;return {origin,username:v.username,password:v.password};},
  key:v=>address(v.origin).replace(/\/$/,'')+'\n'+v.username,first:(v,mac)=>mac?2:1},
 history:{clean(v){const url=address(v?.url),at=time(v?.at);return url&&at?{url,title:text(v.title,500),at,visits:Math.max(1,count(v.visits,9999))}:null;},key:v=>address(v.url),first:v=>v.at},
 reading:{clean(v){const url=address(v?.url),at=time(v?.at);return url&&at?tidy({url,title:text(v.title,300),excerpt:text(v.excerpt,280),minutes:count(v.minutes,999),at,readAt:time(v.readAt)}):null;},key:v=>address(v.url),first:v=>Math.max(v.at,v.readAt||0)},
 notes:{clean(v){const url=address(v?.url),body=text(v?.text,20000);return url&&body.trim()?{url,title:text(v.title,300),text:body}:null;},key:v=>page(v.url),first:(v,mac,raw)=>time(raw.updated)||1},
 boards:{clean:v=>BOARD.test(v?.id||'')&&v.id!=='private'&&v.id!=='boards'?{id:v.id,name:text(v.name,60).trim()||'Board'}:null,key:v=>v.id,first:(v,mac)=>mac?2:1},
 items:{clean:item,key:v=>v.board+'/'+v.id,first:v=>v.at||1},
 // One record per device: today's stretches and the finished days, with spaces by name because each device has its own.
 spectrum:{clean(v){if(!DEVICE.test(v?.device||''))return null;return {device:v.device,day:text(v.day,10),segments:(Array.isArray(v.segments)?v.segments:[]).filter(s=>Array.isArray(s)&&time(s[0])&&s[1]>=s[0]&&HOST.test(s[2]||'')).slice(-1500).map(s=>[time(s[0]),time(s[1]),s[2],text(s[3],60),s[4]?1:0]),days:days(v.days)};},key:v=>v.device,first:()=>1},
 profiles:{clean:v=>PROFILE.test(v?.id||'')?{id:v.id,name:line(v.name,32)||'Profile'}:null,key:v=>v.id,first:(v,mac)=>mac?2:1},
 spaces:{clean(v){if(!SPACE.test(v?.id||'')||v.id==='private')return null;return {id:v.id,name:line(v.name,32)||'Space',icon:/^[a-z]{2,20}$/.test(v.icon||'')?v.icon:'star',color:/^(#[0-9a-f]{6}|preset:[\w .-]{1,40})$/i.test(v.color||'')?v.color:'',...(PROFILE.test(v.profile||'')?{profile:v.profile}:{}),...(v.making===true?{making:true}:{})};},key:v=>v.id,first:(v,mac)=>mac?2:1},
 cards:{clean(v){const number=String(v?.number??'').replace(/[\s\-.]/g,''),month=count(v?.month,99),year=count(v?.year,9999),name=line(v?.name,150);if(!/^\d{12,19}$/.test(number)||month<1||month>12||year<2000||year>2100||!name)return null;return tidy({number,name,month,year,nickname:line(v.nickname,60)});},key:v=>String(v.number).replace(/\D/g,''),first:(v,mac)=>mac?2:1},
 contacts:{clean:contact,key:person,first:(v,mac)=>mac?2:1},
 passkeys:{clean(v){if(!v||!BASE64.test(v.credentialId||'')||v.credentialId.length>1400||!HOST.test(v.rpId||'')||!BASE64.test(v.privateKey||'')||v.privateKey.length>1000||v.userHandle&&!BASE64.test(v.userHandle))return null;
  return tidy({credentialId:v.credentialId,rpId:v.rpId.toLowerCase(),privateKey:v.privateKey,userHandle:text(v.userHandle,200),userName:text(v.userName,256),userDisplayName:text(v.userDisplayName,256),created:text(v.created,40)});},key:v=>v.credentialId,first:v=>time(Date.parse(v.created))||1},
 // Carried over once, never kept equal: sites change these cookies all the time and each device's own session goes on
 // by itself. It is carried again when a site has a kind of sign-in cookie neither device has seen, as after signing in.
 signins:{clean:signin,key:v=>(v.profile||'main')+' '+v.site,first:()=>1,once:lasting},
};
const ORDER=['passwords','history','reading','notes','boards','items','spectrum','profiles','spaces','cards','contacts','passkeys','signins'],ALL='*';
// Need a yes on both devices. Cards and contacts are one switch.
const SECRETS=['passwords','cards','passkeys','signins'],secret=kind=>kind==='contacts'?'cards':SECRETS.includes(kind)?kind:'';

function createLedger({mac=false,saved=null,now=Date.now}={}){
 // A little ahead of what was saved: a number given out just before Prism stopped is never used for something else.
 let seq=(Number(saved?.seq)||0)+(saved?1e5:0);const kinds={},since={...(saved?.since||{})};let epoch=typeof saved?.epoch==='string'?saved.epoch:'';
 for(const kind of ORDER){kinds[kind]=new Map(Object.entries(saved?.kinds?.[kind]||{}));for(const [k,e] of kinds[kind])if(e.x&&now()-e.t>TOMBSTONES)kinds[kind].delete(k);}
 const mark=e=>{if(mac)e.s=++seq;else e.d=1;return e;};
 const later=e=>Math.max(now(),(e?.t||0)+1);
 function note(kind,key,value,raw){const K=KINDS[kind],e=kinds[kind].get(key);
  if(kind==='history'){const h=hash(value.title),all=kinds.history.get(ALL);
   if(!e||e.x){if(value.at>(e?.t||0)&&value.at>(all?.t||0))kinds.history.set(key,mark({t:value.at,n:value.visits,h}));}
   else if(value.at>e.t||value.visits>e.n||h!==e.h&&value.at===e.t)kinds.history.set(key,mark({t:Math.max(e.t,value.at),n:Math.max(e.n,value.visits),h}));return;}
  if(K.once){const known=e?.k||[],news=K.once(value).filter(n=>!known.includes(n));if(news.length)kinds[kind].set(key,mark({t:later(e),k:[...known,...news]}));return;}
  const h=hash(value);if(e&&!e.x&&e.h===h)return;kinds[kind].set(key,mark({t:e?later(e):K.first(value,mac,raw),h}));}
 function drop(kind,key){const e=kinds[kind].get(key);if(e?.x)return;kinds[kind].set(key,mark({t:later(e),x:1}));}
 // What the store holds now. `all`: this is everything, so what is missing was deleted; otherwise only `gone` was.
 // A store that suddenly lost most of its records is taken for a damaged one: they are forgotten, not deleted.
 function look(kind,values,{gone=[],all=false}={}){const map=kinds[kind],seen=new Set();
  if(gone==='all'){if(kind==='history'){map.clear();map.set(ALL,mark({t:now(),x:1}));}else for(const [key,e] of map)if(!e.x)drop(kind,key);}
  else for(const v of gone){const key=KINDS[kind].key(v);if(key)drop(kind,key);}
  for(const raw of values){const v=KINDS[kind].clean(raw);if(!v)continue;const key=KINDS[kind].key(v);if(!key||seen.has(key))continue;seen.add(key);note(kind,key,v,raw);}
  if(!all)return;const live=[...map].filter(([,e])=>!e.x),lost=live.filter(([key])=>!seen.has(key)),damaged=lost.length>=10&&(secret(kind)?lost.length>live.length/2:lost.length===live.length);
  for(const [key] of lost)if(damaged)map.delete(key);else drop(kind,key);}
 // Joins the other side's records. Answers what the store has to change, and which keys the other side needn't get back.
 function join(kind,rows){const map=kinds[kind],put=[],gone=[],same=new Set();let cleared=0;
  // "Everything up to then is deleted" comes before what was visited after it.
  for(const row of (Array.isArray(rows)?rows:[]).filter(r=>Array.isArray(r)&&Number.isFinite(r[0])).sort((a,b)=>(b[2]===ALL)-(a[2]===ALL))){const [t,raw]=row,v=raw?KINDS[kind].clean(raw):null;if(raw&&!v)continue;
   const key=v?KINDS[kind].key(v):text(row[2],25000),e=map.get(key);if(!key)continue;
   if(!v){
    if(e&&(e.x?e.t>=t:e.t>t))continue;
    if(kind==='history'&&key===ALL){cleared=t;for(const [k,old] of map)if(old.t<=t)map.delete(k);}else if(e&&!e.x)gone.push(key);
    map.set(key,keep({t,x:1}));same.add(key);continue;}
   if(kind==='history'){
    if(v.at<=(map.get(ALL)?.t||0)||e?.x&&v.at<=e.t)continue;const h=hash(v.title);
    if(!e||e.x){map.set(key,keep({t:v.at,n:v.visits,h}));put.push(v);same.add(key);continue;}
    const ahead=e.t>v.at||e.n>v.visits;if(v.at>e.t||v.visits>e.n||v.at===e.t&&h!==e.h){put.push(v);const next={t:Math.max(e.t,v.at),n:Math.max(e.n,v.visits),h:v.at>=e.t?h:e.h};map.set(key,ahead?mark(next):keep(next));}
    if(!ahead)same.add(key);continue;}
   if(KINDS[kind].once){const known=e?.k||[],news=KINDS[kind].once(v).filter(n=>!known.includes(n));same.add(key);if(news.length){map.set(key,keep({t,k:[...known,...news]}));put.push(v);}continue;}
   const h=hash(v);if(e&&!e.x&&e.h===h){if(t>e.t)e.t=t;same.add(key);continue;}
   if(e&&(e.t>t||e.t===t&&(e.x||e.h>h)))continue;
   map.set(key,keep({t,h}));put.push(v);same.add(key);}
  return {put,gone,same,cleared};}
 // On the Mac an accepted record is news for its other phones; on the phone there is nobody else to tell.
 const keep=e=>{if(mac)e.s=++seq;return e;};
 // After writing: what the store made of a record is what it is, and one it didn't take was never here.
 function settle(kind,put,values){if(kind==='history'||KINDS[kind].once)return;const now=new Map();for(const raw of values){const v=KINDS[kind].clean(raw);if(v)now.set(KINDS[kind].key(v),v);}
  for(const v of put){const key=KINDS[kind].key(v),e=kinds[kind].get(key);if(!e||e.x)continue;if(now.has(key))e.h=hash(now.get(key));else kinds[kind].delete(key);}}
 // Rows for the other side, oldest change first, a few megabytes at a time.
 function rows(kind,wanted,values,{skip=()=>false}={}){const now=new Map();for(const raw of values){const v=KINDS[kind].clean(raw);if(v){const key=KINDS[kind].key(v);if(!now.has(key))now.set(key,v);}}
  const out=[],keys=[];let size=0,full=false,last=0;
  for(const [key,e] of [...kinds[kind]].filter(([,e])=>wanted(e)).sort((a,b)=>(a[1].s||0)-(b[1].s||0))){
   if(!skip(key,now.get(key))){const row=e.x?[e.t,null,key]:now.has(key)?[e.t,now.get(key)]:null;if(row){const n=JSON.stringify(row).length;if(size+n>BYTES&&out.length){full=true;break;}size+=n;out.push(row);keys.push([key,e]);}}
   last=e.s||0;}
  return {out,keys,full,last};}
 function trim(){const live=[...kinds.history].filter(([,e])=>!e.x);if(live.length>3*HISTORY)for(const [key] of live.sort((a,b)=>a[1].t-b[1].t).slice(0,live.length-3*HISTORY))kinds.history.delete(key);}
 return {kinds,since,look,join,settle,rows,forget:kind=>{kinds[kind].clear();delete since[kind];},seq:()=>seq,epoch:()=>epoch,setEpoch:v=>{epoch=v;},
  save(){trim();return {epoch,seq,since,kinds:Object.fromEntries(ORDER.map(k=>[k,Object.fromEntries(kinds[k])]))};}};}

// The Mac's side. stores[kind]: {read() → values, or null when it is closed right now; write({put,gone,cleared},from);
// all: read() gives everything it has}. ledger: {read() → saved|null, write(value)}.
function createDirectSync({stores,ledger,newEpoch,now=Date.now,log=()=>{}}){
 let book=null;const lost=new Map();
 const open=()=>{if(!book){const saved=ledger.read();book=createLedger({mac:true,saved,now});if(!book.epoch())book.setEpoch(newEpoch());for(const [kind,gone] of lost)book.look(kind,[],{gone});lost.clear();}return book;};
 async function answer(more,{from='',allowed=()=>true}={}){
  const asked=more&&typeof more.kinds==='object'&&more.kinds||{},book=open(),fresh=more?.epoch===book.epoch(),kinds={},before=book.seq();
  for(const kind of ORDER){const ask=asked[kind],store=stores[kind];if(!ask||!store||!allowed(kind))continue;
   let undo=null;try{let values=await store.read();if(!values)continue;
    book.look(kind,values,{all:!!store.all});
    // A record counts as taken over only once the store has it, so one that couldn't be saved is sent again.
    if(ask.rows?.length)undo=new Map([...book.kinds[kind]].map(([k,e])=>[k,{...e}]));
    const news=book.join(kind,ask.rows);
    if(news.put.length||news.gone.length||news.cleared){await store.write(news,from);values=await store.read()||[];book.settle(kind,news.put,values);}undo=null;
    const since=fresh?Number(ask.since)||0:0,{out,full,last}=book.rows(kind,e=>e.s>since,values,{skip:key=>news.same.has(key)});
    kinds[kind]={to:full?last:book.seq(),rows:out,...(full?{next:true}:{})};
   }catch(error){if(undo)book.kinds[kind]=undo;log(kind+': '+(error?.message||error));}}
  if(book.seq()!==before||!fresh)ledger.write(book.save());
  return {epoch:book.epoch(),kinds};}
 // History is only ever deleted by the person, so main.cjs says when; the oldest rows falling off the list isn't one.
 function forget(kind,gone){if(!ledger.exists())return;try{open().look(kind,[],{gone});ledger.write(book.save());}catch{const before=lost.get(kind);lost.set(kind,gone==='all'||before==='all'?'all':[...(before||[]),...gone]);}}
 return {answer,forget,reset(){book=null;lost.clear();ledger.write(null);}};}
module.exports={createLedger,createDirectSync,KINDS,ORDER,SECRETS,secret,HISTORY,ALL,address,page,hash,site,person};
