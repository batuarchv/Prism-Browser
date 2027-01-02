// Command bar (0.32, Beam, ⌘T): one glass field that finds open tabs, favorites, bookmarks, history, archived tabs and
// Prism's own actions. Results are ranked here in the browser; the bar's page only shows them. The bar is a child
// window (native material and shadow). Since 0.51 it is loaded a few seconds after launch and whenever the window
// comes forward, and stays loaded for 10 minutes after closing (0.40 had 20 s, which made most presses wait for a
// fresh renderer), so it appears at once; then its renderer ends.
// 0.70.2: Beam is a Spotlight-like capsule: FIELD tall with nothing typed, RADIUS round (half the field) at every size.
const WIDTH=640,FIELD=56,RADIUS=28,KEEP_WARM_MS=10*60*1000,MAX=9;
// Text is compared folded (0.51): lower case, accents dropped and Turkish dotless ı/İ read as i, so "istanbul",
// "İstanbul" and "Istanbul" are the same word, as are "cafe" and "café". Folded strings are cached because the same
// titles come back on every keystroke.
const foldCache=new Map();
function words(text){const s=String(text||'');let v=foldCache.get(s);if(v!==undefined)return v;
 v=s.replace(/[İI]/g,'i').replace(/ı/g,'i').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss');
 if(foldCache.size>12000)foldCache.clear();foldCache.set(s,v);return v;}
const bare=url=>words(url).replace(/^[a-z][a-z0-9+.-]*:\/\/(www\d?\.)?/,'');
// One row per page: http/https, www. and a trailing slash or #fragment do not make a different page.
const pageKey=url=>bare(url).replace(/#.*$/,'').replace(/\/$/,'');
const SPLIT=/[\s\-–—·|/:_.,;!?()[\]{}"'“”‘’«»+&@#=~*<>]+/;
const split=text=>text.split(SPLIT).filter(Boolean);
// Restricted edit distance (a swapped pair of letters counts once), stopping early once it passes max.
function distance(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let prev2=null,prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const cur=[i];let low=i;for(let j=1;j<=b.length;j++){let v=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
   if(prev2&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,prev2[j-2]+1);cur[j]=v;if(v<low)low=v;}
  if(low>max)return max+1;prev2=prev;prev=cur;}return prev[b.length];}
// A loose match: every letter in order, scored by how many arrive in runs and at word starts ("gdoc" → Google Docs).
function loose(q,t){if(q.length<2)return 0;let i=0,run=0,best=0,starts=0;for(let k=0;k<t.length&&i<q.length;k++){if(t[k]===q[i]){i++;run++;if(run>best)best=run;if(k===0||BREAK.has(t[k-1]))starts++;}else run=0;}
 if(i<q.length)return 0;return Math.min(34,8+best*3+starts*5);}
const BREAK=new Set(' -–—·|/:_.,;!?()[]{}"\'“”‘’«»+&@#=~*<>');
// The initials of the title's words ("yt m" no, "ytm" → YouTube Music, "gh" → GitHub via its capitals is not known,
// so only word initials count).
function initials(q,parts){if(q.length<2||q.length>parts.length)return 0;let i=0;for(const w of parts){if(w[0]===q[i])i++;if(i===q.length)return 58;}return 0;}
// How well one typed word matches a page: its title, its address (host, then path) and, for actions, keywords.
function wordScore(q,f){
 if(f.t.startsWith(q))return 100;
 if(f.host.startsWith(q))return 96;
 for(const w of f.tw)if(w.startsWith(q))return 86;
 for(const w of f.hw)if(w.startsWith(q))return 72;
 if(f.t.includes(q))return 58;
 const acr=initials(q,f.tw);if(acr)return acr;
 for(const w of f.pw)if(w.startsWith(q))return 46;
 if(f.d.includes(q))return 34;
 // A typing slip in a word of four letters or more: one wrong, missing, extra or swapped letter (two from eight).
 if(q.length>=4){const max=q.length>=8?2:1;for(const w of f.tw.concat(f.hw))if(w[0]===q[0]&&w.length>=q.length-1&&Math.min(distance(q,w.slice(0,q.length),max),distance(q,w.slice(0,q.length+1),max),distance(q,w.slice(0,Math.max(1,q.length-1)),max))<=max)return 30-(max-1)*6;}
 return Math.max(loose(q,f.t),Math.round(loose(q,f.host)*.8));}
const fieldCache=new Map();
function fields(title,detail){const k=title+'\n'+detail;let f=fieldCache.get(k);if(f)return f;f=makeFields(title,detail);if(fieldCache.size>8000)fieldCache.clear();fieldCache.set(k,f);return f;}
function makeFields(title,detail){const t=words(title).trim(),d=words(detail),b=bare(d),slash=b.indexOf('/'),host=slash<0?b:b.slice(0,slash),path=slash<0?'':b.slice(slash);
 return {t,d,host,tw:split(t),hw:host.split('.').filter(w=>w.length>1),pw:split(path).slice(0,12)};}
// Higher is better; 0 means no match. Every typed word has to match somewhere, in any order ("pr review github");
// title matches beat address matches, word starts beat the middle of a word, and slips and loose letters still count,
// lower. Keywords (actions) match at word starts.
function score(query,title,detail='',keywords=''){
 const q=words(query).trim();if(!q)return 1;const f=fields(title,detail);
 if(f.t===q)return 120;
 const parts=q.split(/\s+/).filter(Boolean);
 if(parts.length===1){const s=wordScore(q,f);if(s)return s===96&&!f.t.startsWith(q)?95:s;
  return keywords&&split(words(keywords)).some(w=>w.startsWith(q))?50:0;}
 // Several words: the phrase as typed reads best; otherwise the weakest word decides, lifted a little by the rest.
 if(f.t.startsWith(q))return 110;if(f.t.includes(q))return 90;
 let low=Infinity,sum=0;const kw=keywords?split(words(keywords)):[];
 for(const p of parts){let s=wordScore(p,f);if(!s&&kw.some(w=>w.startsWith(p)))s=50;if(!s)return 0;low=Math.min(low,s);sum+=s;}
 return Math.round(low*.6+sum/parts.length*.35);}
const KIND_WEIGHT={convert:1100,calc:1100,site:1050,go:1000,ai:900,tab:22,favorite:16,bookmark:12,action:8,history:6,archive:4};
// A past search results page in history ranks well below the pages themselves: its title repeats the site's name.
// Checked on every keystroke for every matching page, so only addresses with a query are parsed, once each.
let sites=null;const SEARCH_PAGE_COST=40,searchCache=new Map();
function searchPage(url){if(!url||(!url.includes('?')&&!url.includes('#search/')))return false;let v=searchCache.get(url);if(v===undefined){v=(sites||=require('./beam-sites.cjs')).isSearchPage(url);if(searchCache.size>8000)searchCache.clear();searchCache.set(url,v);}return v;}
// How often and how lately a page was visited (0.44; smooth since 0.51): visits count less the more there are, and a
// visit's weight fades with a half-life of about a week, so a site you open every day comes before one you saw once
// last month, and a page you binged a year ago does not stay on top.
function frecency(e,now=Date.now()){const visits=Math.min(512,Number(e.visits)||0),age=Number.isFinite(e.visitedAt)?Math.max(0,(now-e.visitedAt)/36e5):Infinity;
 if(!visits&&age===Infinity)return 0;const recent=age===Infinity?0:22*Math.pow(.5,age/(24*7))+(age<1?6:0);
 return Math.round(Math.log2(1+visits)*6*(age===Infinity?.6:.55+.45*Math.pow(.5,age/(24*45)))+recent);}
// What you picked before (0.51, like Firefox's adaptive history): Beam remembers which row you chose after typing a
// few letters, and the next time you type those letters (or the start of them) that row rises. picks:
// {typed:{key:{n,at}}}, kept small, cleared with history and never kept in Private.
const PICK_LIMIT=400;
function learned(picks,q,key,now=Date.now()){if(!picks||!q||!key)return 0;let best=0;
 for(let len=Math.min(q.length,24);len>=1;len--){const row=picks[q.slice(0,len)]?.[key];if(!row)continue;
  // An exact earlier query counts fully; one that was longer than what is typed now counts by how much was typed.
  const fade=Math.pow(.5,Math.max(0,(now-(row.at||0))/864e5)/30),weight=len===q.length?1:len/q.length*.7;best=Math.max(best,Math.min(70,22*Math.log2(1+row.n))*fade*weight);break;}
 for(const typed in picks){if(typed.length>q.length&&typed.startsWith(q)){const row=picks[typed][key];if(row)best=Math.max(best,Math.min(50,16*Math.log2(1+row.n))*Math.pow(.5,Math.max(0,(now-(row.at||0))/864e5)/30)*.8);}}
 return Math.round(best);}
function remember(picks,query,key,now=Date.now()){const q=words(query).trim().slice(0,24);if(!q||!key)return picks;const next={...(picks||{})};
 const row={...(next[q]||{})};row[key]={n:Math.min(99,(row[key]?.n||0)+1),at:now};
 // Each typed text keeps its five most used rows; the whole list keeps the newest PICK_LIMIT typed texts.
 next[q]=Object.fromEntries(Object.entries(row).sort((a,b)=>b[1].n-a[1].n||b[1].at-a[1].at).slice(0,5));
 const keys=Object.keys(next);if(keys.length>PICK_LIMIT){keys.sort((a,b)=>Math.max(...Object.values(next[a]).map(r=>r.at))-Math.max(...Object.values(next[b]).map(r=>r.at)));for(const k of keys.slice(0,keys.length-PICK_LIMIT))delete next[k];}
 return next;}
const keyOf=e=>e.kind!=='action'&&e.kind!=='go'&&e.kind!=='ai'&&e.kind!=='calc'&&e.kind!=='convert'&&e.kind!=='suggest'&&e.detail?pageKey(e.detail):e.id;
// Inline completion (0.44, like Safari and Chrome): typing the start of a site you use ("yo", "gith") puts that site
// above the web search, so Return opens it. Only sites you visit often or lately, open tabs and favorites qualify, and
// only for a single word, so ordinary searches still search. Since 0.51 a row you picked at least twice for exactly
// this text (and last time too) also completes, so "mail" can open Gmail if that is what you always do.
// A page with a query in its address (a search, "hello my name is - Google Search") never completes: typing "google"
// means Google, not the last thing searched there (batu, 2026-12-26).
function completion(q,entries,now,picks){if(!q||q.length<2||/\s/.test(q))return null;let best=null,bestScore=0;
 for(const e of entries){if(!['tab','favorite','bookmark','history'].includes(e.kind)||!e.detail)continue;const host=bare(e.detail);if(!host.startsWith(q)||pageKey(e.detail).includes('?'))continue;
  const f=frecency(e,now),strong=e.kind==='tab'||e.kind==='favorite'||(Number(e.visits)||0)>=2||f>=8;if(!strong)continue;
  // The site itself beats a deep page on it: github.com before github.com/some/repo.
  const s=f+(KIND_WEIGHT[e.kind]||0)-Math.min(20,pageKey(e.detail).split('/').length*4-4)+learned(picks,q,pageKey(e.detail),now);if(s>bestScore){best=e;bestScore=s;}}
 if(!best&&picks?.[q]){const key=shortcutFor(picks[q]);if(key)best=entries.find(e=>['tab','favorite','bookmark','history'].includes(e.kind)&&e.detail&&pageKey(e.detail)===key)||null;}
 return best;}
// Your own shortcuts (0.70.2): a page you picked at least twice after typing exactly this text, and last time too.
// They are the picks above, so Settings → AI & assistants lists them (shortcuts) and can forget each one.
function shortcutFor(row){if(!row)return null;const list=Object.entries(row);if(!list.length)return null;
 const [key,best]=list.reduce((a,b)=>b[1].n>a[1].n||(b[1].n===a[1].n&&b[1].at>a[1].at)?b:a);const latest=list.reduce((a,b)=>b[1].at>a[1].at?b:a)[0];
 return best.n>=2&&latest===key?key:null;}
function shortcuts(picks){if(!picks)return [];const out=[];for(const typed in picks){if(/\s/.test(typed)||typed.length<2)continue;const key=shortcutFor(picks[typed]);if(key)out.push({typed,key,at:picks[typed][key].at});}
 return out.sort((a,b)=>b.at-a.at);}
// entries: [{id,kind,title,detail,keywords?,visits?,visitedAt?}] → the best MAX, one per page (a tab beats its
// bookmark or history row). With nothing typed, entries keep the order they came in (recent tabs, then recent pages).
function rank(query,entries,max=MAX,now=Date.now(),picks=null){
 const seen=new Set(),out=[],q=words(query).trim();
 const add=e=>{const key=keyOf(e);if(seen.has(key))return;seen.add(key);out.push(e);};
 if(!q){for(const e of entries){add(e);if(out.length>=max)break;}return out;}
 const scored=[];for(const e of entries){const s=e.kind==='go'||e.kind==='ai'||e.kind==='calc'||e.kind==='convert'||e.kind==='site'?1:score(q,e.title,e.detail,e.keywords);if(s<=0)continue;
  scored.push({e,s:s+(KIND_WEIGHT[e.kind]||0)+(Number(e.boost)||0)+(e.kind==='action'?0:frecency(e,now))+(picks?learned(picks,q,keyOf(e),now):0)-(e.kind==='history'&&searchPage(e.detail)?SEARCH_PAGE_COST:0)});}
 scored.sort((a,b)=>b.s-a.s);
 const go=entries.find(e=>e.kind==='go');
 // A site you typed by its shortcut or name ("google", "yt") comes first; only your own shortcut for that text
 // (a page you picked there twice and last time) goes above it.
 const site=entries.find(e=>e.kind==='site'&&!(Number(e.boost)<0)),own=!!(picks?.[q]&&shortcutFor(picks[q]));
 if((!go||go.icon==='search')&&(!site||own)){const top=completion(q,entries,now,picks);if(top){const tab=top.kind!=='tab'&&entries.find(e=>e.kind==='tab'&&e.detail&&pageKey(e.detail)===pageKey(top.detail));add({...(tab||top),hint:(tab||top).kind==='tab'?'Switch to tab':'Open',completion:true});}}
 for(const {e} of scored){add(e);if(out.length>=max)break;}
 return out;
}
function createCommandBar({BrowserWindow,parent,surfaces,entries,run,look,decorate=()=>{},ask=null,image=null,suggest=null,glass=()=>{},behind=null,picks=()=>null,pick=()=>{},finish=rows=>rows}){
 let current=null,idle=null,generation=0,shown=new Map(),asked=0;
 // Rows are ranked here; only the shown rows get their site icons (finish), and the row you run is remembered (pick).
 function results(value){asked++;const q=value.slice(0,300),rows=finish(rank(q,entries(q),MAX,Date.now(),picks()));shown=new Map(rows.map(r=>[r.id,keyOf(r)]));return rows;}
 // Beam stays in the middle of the Prism window (0.70.2, batu): centred across, and placed down so that Beam at its
 // fullest (field + eight results, command-bar.js ROWS) sits exactly in the middle. The field does not move as results come and go; it
 // grows downward like Spotlight. While Beam is open it follows the window when that moves or resizes.
 const FULL=FIELD+390;
 function bounds(height){const owner=parent(),b=owner.getContentBounds(),width=Math.min(WIDTH,b.width-48),top=Math.max(24,Math.round((b.height-Math.min(FULL,b.height-48))/2));
  return {x:Math.round(b.x+(b.width-width)/2),y:Math.round(b.y+top),width,height:Math.round(Math.max(FIELD,Math.min(height,b.height-top-24)))};}
 // On the Mac the window has no system shadow or corner mask: both come with a rim that followed the square window
 // around the capsule (batu's screenshot). The glass draws the capsule and its own edge.
 function place(record,height){const win=record.win;record.height=height;const next=bounds(height),now=win.getBounds?.();if(now&&now.x===next.x&&now.y===next.y&&now.width===next.width&&now.height===next.height)return;win.setBounds(next);}
 const followed=new WeakSet();
 function follow(owner){if(followed.has(owner)||!owner.on)return;followed.add(owner);const again=()=>{if(current?.visible&&!current.win.isDestroyed()&&!owner.isDestroyed()){place(current,current.height||FIELD);watch(current,generation,MOVED_MS);}};owner.on('move',again);owner.on('resize',again);}
 // The glass wears only as much wash as its text needs over what is behind Beam (2027-01-02, beam-glass.cjs).
 // behind(rect) answers {now, look} for where Beam will lie at its fullest: the wash from the last time this page was
 // behind Beam, and look(), which measures what is there now and promises its wash. A page seen before opens at once
 // with its wash and is looked at again only after Beam has drawn (measured: looking while Beam opens held its first
 // frame back). A new page is looked at straight away and waited for at most WAIT_MS, so Beam never opens late; until
 // it is known Beam keeps the full wash. While Beam is open the page is looked at again now and then (a video moves
 // on) and after the window moved.
 const WAIT_MS=25,FIRST_MS=140,AGAIN_MS=900,MOVED_MS=160;
 function see(record){if(!behind||!record.glass)return null;try{const owner=parent();if(!owner||owner.isDestroyed())return null;return behind(bounds(FULL))||null;}catch{return null;}}
 // behind() answers with a wash, or with {wash, light}: light is how much of the page light that wash leaves room for.
 const known=v=>typeof v==='number'?(Number.isFinite(v)?{wash:v,light:null}:null):v&&Number.isFinite(v.wash)?{wash:v.wash,light:Number.isFinite(v.light)?v.light:null}:null;
 function tell(record,now){now=known(now);if(current!==record||!record.visible||record.win.isDestroyed()||!now||(now.wash===record.wash&&now.light===record.light))return;record.wash=now.wash;record.light=now.light;surfaces.send(record.win.webContents,{type:'wash',wash:now.wash,light:now.light});}
 function watch(record,gen,after=AGAIN_MS){clearTimeout(record.look);if(!behind||!record.glass)return;
  record.look=setTimeout(async()=>{if(current!==record||!record.visible||gen!==generation)return;const seen=see(record);if(!seen)return;const wash=await seen.look().catch(()=>null);
   if(current!==record||!record.visible||gen!==generation)return;tell(record,wash);watch(record,gen);},after);record.look.unref?.();}
 function destroy(){clearTimeout(idle);const c=current;current=null;clearTimeout(c?.look);if(c&&!c.win.isDestroyed())c.win.destroy();}
 function hide(){if(!current||current.win.isDestroyed())return;asked++;current.visible=false;clearTimeout(current.look);current.win.hide();surfaces.send(current.win.webContents,{type:'reset'});clearTimeout(idle);idle=setTimeout(destroy,KEEP_WARM_MS);idle.unref?.();}
 function create(){
  const win=new BrowserWindow({parent:parent(),...bounds(FIELD),show:false,frame:false,...require('./window-look.cjs').windowLook(),visualEffectState:'active',roundedCorners:process.platform!=='darwin',hasShadow:process.platform!=='darwin',resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  // 0.50: Beam sits on native Liquid Glass. 0.70.1: no vibrancy under it (Electron's popover material covered the glass).
  // 0.70.2: no system corner mask or shadow either: the glass draws the capsule (RADIUS), and without glass (older macOS, Solid,
  // Reduce Transparency) the page paints a rounded fill of its own (beam.css), so the shape is the same everywhere.
  const record={win,visible:false,ready:null,glass:false};current=record;decorate(win.webContents);let made='none';try{made=glass(win)||'none';}catch{}
  record.glass=/^Native/.test(made);record.made=made;
  surfaces.register(win.webContents,{
   ask:(name,value)=>name==='query'&&typeof value==='string'?results(value):name==='ai'&&typeof value==='string'&&ask?askNow(record,value.slice(0,2000)):name==='suggest'&&typeof value==='string'&&suggest?suggest(value.slice(0,300)):null,
   command:(name,value)=>{if(current!==record)return;if(name==='close')hide();else if(name==='size'&&Number.isFinite(value?.height)&&record.visible){const owner=parent();if(owner&&!owner.isDestroyed())place(record,value.height);}
    else if(name==='image'&&value instanceof Uint8Array&&image){hide();Promise.resolve().then(()=>image(value)).catch(()=>{});}
    else if(name==='run'&&value&&typeof value.id==='string'){hide();const key=shown.get(value.id),kind=value.id.split(':')[0];if(key&&String(value.query||'').trim()&&!['go','ai','calc','convert','suggest','site'].includes(kind))try{pick(String(value.query).slice(0,300),key);}catch{}Promise.resolve().then(()=>run(value.id,{query:String(value.query||'').slice(0,8192),alt:!!value.alt})).catch(()=>{});}}
  });
  win.on('blur',()=>setTimeout(()=>{if(current===record&&record.visible&&!win.isDestroyed()&&!win.isFocused())hide();},0));
  // Beam shares a process with Prism's other pages (0.64); if it dies, the window goes and the next ⌘T makes a new one.
  win.webContents.on('render-process-gone',()=>{if(current===record)current=null;if(!win.isDestroyed())win.destroy();});
  // Found on batu's Mac (beam-glass-diag-flow, 2026-12-26): the transparent backgroundColor given at creation did not
  // keep Chromium from painting an opaque canvas behind Beam's page (#121212 in dark mode, light grey with a light
  // colour scheme), so the window was black and the glass under it never showed. Set after the page loads, on the
  // window and its content view, as the popovers' view gets it, the canvas stays clear (run 4: real glass over the
  // stripes; the colour scheme made no difference). Set again at each open, which costs nothing.
  const clear=()=>{if(process.platform!=='darwin'||win.isDestroyed())return;try{win.setBackgroundColor('#00000000');}catch{}try{win.contentView?.setBackgroundColor?.('#00000000');}catch{}};
  record.clear=clear;record.ready=win.loadFile(surfaces.page('command-bar.html')).then(clear).catch(()=>{});
  return record;
 }
 async function open(initial=''){
  const owner=parent();if(!owner||owner.isDestroyed())return;const gen=++generation;clearTimeout(idle);
  if(current?.visible){hide();return;}
  const record=current&&!current.win.isDestroyed()?current:create(),seen=see(record);await record.ready;if(gen!==generation||current!==record)return;
  let now=seen?known(seen.now):null;
  const first=seen&&!now?seen.look().catch(()=>null):null;
  if(first){now=known(await Promise.race([first,new Promise(done=>setTimeout(()=>done(null),WAIT_MS))]));if(gen!==generation||current!==record)return;}
  record.wash=now?now.wash:null;record.light=now?now.light:null;
  record.visible=true;follow(owner);record.clear?.();place(record,FIELD);surfaces.send(record.win.webContents,{type:'open',query:initial,glass:record.glass,...look(),wash:record.wash,light:record.light});record.win.show();record.win.focus();record.win.webContents.focus();
  if(first)first.then(now=>{if(gen!==generation)return;tell(record,now);watch(record,gen);});else if(seen)watch(record,gen,FIRST_MS);
 }
 // The assistant's answer comes in pieces as it is written (0.70.1); each piece replaces the text so far. Pieces of an
 // answer you have moved on from (typed again, closed Beam) are dropped.
 function askNow(record,value){const mine=++asked;return ask(value,piece=>{if(mine!==asked||current!==record||!record.visible||record.win.isDestroyed())return;const text=String(piece?.answer||'');if(text)surfaces.send(record.win.webContents,{type:'answer-partial',text:text.slice(0,4000)});});}
 // Load ahead of time (launch, window focus) so the next ⌘T shows Beam at once.
 function prewarm(){const owner=parent();if(current||!owner||owner.isDestroyed())return;create();clearTimeout(idle);idle=setTimeout(destroy,KEEP_WARM_MS);idle.unref?.();}
 // Fresh exchange rates arrived (0.55): the page asks again for what is typed, so a currency row updates in place.
 function refresh(){if(current?.visible&&!current.win.isDestroyed())surfaces.send(current.win.webContents,{type:'refresh'});}
 return {open,hide,destroy,prewarm,refresh,visible:()=>!!current?.visible,window:()=>current&&!current.win.isDestroyed()?current.win:null,glassResult:()=>current?.made||null};
}
// Sums in Beam (0.46): "12*(3+4)", "2^10", "15% of 80", "1 200 / 3". A small parser, never eval; anything else is not a sum.
function calc(input){let q=String(input||'').trim().replace(/[×x]/g,'*').replace(/÷/g,'/').replace(/,(?=\d{3}\b)/g,'').replace(/(\d)\s+(?=\d{3}\b)/g,'$1').replace(/^=\s*/,'');
 const of=/^([\d.]+)\s*%\s*of\s*([\d.]+)$/i.exec(q);if(of)q=`${of[1]}/100*${of[2]}`;
 if(!/^[\d\s.+\-*/%^()]+$/.test(q)||!/\d/.test(q)||!/[+\-*/%^]/.test(q.replace(/^\s*-/,'')))return null;
 let i=0;const peek=()=>{while(q[i]===' ')i++;return q[i];};
 const num=()=>{const m=/^\d*\.?\d+(?:e[+-]?\d+)?/i.exec(q.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0]);};
 const atom=()=>{const c=peek();if(c==='('){i++;const v=add();if(peek()!==')')throw 0;i++;return v;}if(c==='-'){i++;return -atom();}if(c==='+'){i++;return atom();}let v=num();if(peek()==='%'&&!/\d|\(/.test(q.slice(i+1).trim()[0]||'')){i++;v/=100;}return v;};
 const pow=()=>{const b=atom();if(peek()==='^'){i++;return b**pow();}return b;};
 const mul=()=>{let v=pow();for(;;){const c=peek();if(c==='*'){i++;v*=pow();}else if(c==='/'){i++;v/=pow();}else if(c==='%'){i++;v%=pow();}else return v;}};
 const add=()=>{let v=mul();for(;;){const c=peek();if(c==='+'){i++;v+=mul();}else if(c==='-'){i++;v-=mul();}else return v;}};
 try{const v=add();if(peek()!==undefined||!Number.isFinite(v))return null;return String(Math.abs(v)<1e15?+v.toPrecision(12):v);}catch{return null;}}
module.exports={RADIUS,FIELD,shortcuts,pageKey,createCommandBar,rank,score,frecency,completion,calc,remember,learned,keyOf,words};
