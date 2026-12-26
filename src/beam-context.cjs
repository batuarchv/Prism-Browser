// Smarter Beam (0.64): ask a question and Beam answers from what you have open and what you have read. Prism keeps a
// short text of each page you look at (in memory only, never written to disk, never from Private, never from banking
// and payment sites), and when you ask, the open tabs and history that match your words go to your AI (Apple
// Intelligence on this Mac, or Claude with your key) as sources. The answer names the tabs and pages it came from.
const TEXT_LIMIT=9000,MAX_PAGES=80;
// Runs in the page: the readable text, main content first, without scripts, menus or hidden parts.
const EXTRACT=`(()=>{try{const pick=document.querySelector('article,main,[role=main]')||document.body;if(!pick)return '';
const meta=(document.querySelector('meta[name=description],meta[property="og:description"]')||{}).content||'';
const text=(pick.innerText||'').replace(/[ \\t\\u00a0]+/g,' ').replace(/\\n\\s*\\n+/g,'\\n').trim();
const sel=String(getSelection()||'').trim().slice(0,2000);
return JSON.stringify({meta:String(meta).slice(0,400),text:text.slice(0,${TEXT_LIMIT}),selection:sel});}catch(e){return '';}})()`;
const SKIP=/^(accounts\.|login\.|signin\.|auth\.|id\.)|(^|\.)(paypal\.com|wise\.com|revolut\.com|coinbase\.com|binance\.com|garanti(bbva)?\.com\.tr|isbank\.com\.tr|akbank\.com|yapikredi\.com\.tr|ziraatbank\.com\.tr|enpara\.com|qnb\.com\.tr|denizbank\.com|vakifbank\.com\.tr|halkbank\.com\.tr|1password\.com|bitwarden\.com)$|bank/i;
function hostOf(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.hostname.replace(/^www\./,''):'';}catch{return '';}}
function readable(url){const host=hostOf(url);return !!host&&!SKIP.test(host);}
const fold=s=>String(s||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i');
const STOP=new Set('the a had has have an and or of to in on for is are was were be it this that what which who how when where why do does did i me my you your with from at by about as tab tabs page pages open opened history site sites ne bu su o bir ve ile mi mu mı mü da de ki icin hangi nedir neydi nerede nasil kim sekme sekmeler sayfa sayfada sayfadaki gecmis acik actigim baktigim okudugum'.split(' '));
function words(q){return [...new Set(fold(q).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>1&&!STOP.has(w)))];}
// How well a source matches the question: title words count most, then the address, then the page text.
function score(terms,{title,url,text}){if(!terms.length)return 0;const t=fold(title),u=fold(url),x=fold(text);let s=0;
 for(const w of terms){if(t.includes(w))s+=4;if(u.includes(w))s+=2;if(x){let i=0,n=0;while(n<6&&(i=x.indexOf(w,i))>=0){n++;i+=w.length;}s+=n;}}return s;}
// The part of a long page around the words you asked about, so a small model gets what matters.
function excerpt(text,terms,limit){text=String(text||'');if(text.length<=limit)return text;const x=fold(text);let best=0,bestScore=-1;
 const step=Math.max(200,Math.floor(limit/3));for(let at=0;at<x.length;at+=step){const part=x.slice(at,at+limit);let s=0;for(const w of terms)if(part.includes(w))s++;if(s>bestScore){best=at;bestScore=s;}}
 return (best>0?'…':'')+text.slice(best,best+limit)+(best+limit<text.length?'…':'');}
const THIS_PAGE=/\b(this|current)\s+(page|tab|article|video|site)\b|\bbu\s+(sayfa|sekme|makale|video|site)|\bburada\b|\bhere\b|summari[sz]e|özetle|ozetle|tl;?dr/i;
function createBeamContext({tabs,activeTab,isPrivate=()=>false,allowed=()=>true,interval=15000}={}){
 const pages=new Map();let timer=null;
 // Reads the visible tab's text. Only the tab on screen: Electron 45 stalls scripts in hidden views on the Mac.
 async function capture(t,force=false){if(!t?.view||isPrivate(t)||!allowed()||!readable(t.url))return null;const wc=t.view.webContents;if(wc.isDestroyed()||wc.isLoading?.())return pages.get(t.id)||null;
  const url=wc.getURL(),have=pages.get(t.id);if(!force&&have&&have.url===url&&Date.now()-have.at<120000)return have;
  try{const raw=await Promise.race([wc.executeJavaScript(EXTRACT,true),new Promise(r=>{const x=setTimeout(()=>r(''),1500);x.unref?.();})]);if(!raw)return have||null;const v=JSON.parse(raw);
   const row={url,title:String(t.customTitle||t.title||wc.getTitle()||url).slice(0,300),text:String(v.text||'').slice(0,TEXT_LIMIT),meta:String(v.meta||''),selection:String(v.selection||''),at:Date.now()};
   pages.delete(t.id);pages.set(t.id,row);while(pages.size>MAX_PAGES)pages.delete(pages.keys().next().value);return row;}catch{return have||null;}}
 function start(){if(timer)return;timer=setInterval(()=>{const t=activeTab();if(t)capture(t).catch(()=>{});},interval);timer.unref?.();}
 function stop(){clearInterval(timer);timer=null;}
 // Beam opened (0.70.1): read the visible tab now, while you type, so asking does not wait for it.
 function warm(){const t=activeTab();if(t)capture(t).catch(()=>{});}
 function forget(id){if(id===undefined)pages.clear();else pages.delete(id);}
 // Sources for a question: the tabs that match it (with their text), the active tab when the question is about "this
 // page", and history pages that match. Smaller for the on-device model.
 async function gather(query,{history=[],small=false}={}){
  if(!allowed())return {sources:[],terms:[]};
  // The visible tab was read when Beam opened (warm); it is read again only if that was more than 20 s ago.
  const terms=words(query),front=activeTab();if(front&&!isPrivate(front)){const have=pages.get(front.id);await capture(front,!have||Date.now()-have.at>20000).catch(()=>null);}
  const open=tabs().filter(t=>t.url&&!isPrivate(t)),seen=new Set(),sources=[];
  const textLimit=small?1100:3500,maxTabs=small?3:6,maxHistory=small?4:10;
  const rows=open.map(t=>{const p=pages.get(t.id),text=p&&p.url===t.url?p.text:'';return {t,p:p&&p.url===t.url?p:null,s:score(terms,{title:t.customTitle||t.title,url:t.url,text})+(t===front?1:0)};});
  const aboutThis=THIS_PAGE.test(query)||!terms.length;
  const picked=rows.filter(r=>r.s>0||aboutThis&&r.t===front).sort((a,b)=>(aboutThis?(b.t===front)-(a.t===front):0)||b.s-a.s).slice(0,maxTabs);
  for(const {t,p} of picked){seen.add(t.url);const text=p&&readable(t.url)?[p.selection?'Selected: '+p.selection:'',p.meta,excerpt(p.text,terms,textLimit)].filter(Boolean).join('\n'):'';
   sources.push({id:'tab:'+t.id,kind:'tab',title:String(t.customTitle||t.title||t.url).slice(0,200),url:t.url,...(t===front?{current:true}:{}),...(text?{text}:{})});}
  // Tabs that matched nothing still help a question like "which tab…": their titles, without text.
  if(!small)for(const r of rows)if(!seen.has(r.t.url)&&sources.length<maxTabs+6){seen.add(r.t.url);sources.push({id:'tab:'+r.t.id,kind:'tab',title:String(r.t.customTitle||r.t.title||r.t.url).slice(0,200),url:r.t.url});}
  const past=history.filter(h=>h.url&&!seen.has(h.url)&&readable(h.url)).map(h=>({h,s:score(terms,{title:h.title,url:h.url})})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||(b.h.visitedAt||0)-(a.h.visitedAt||0)).slice(0,maxHistory);
  for(const {h} of past){seen.add(h.url);sources.push({id:'history:'+h.url,kind:'history',title:String(h.title||h.url).slice(0,200),url:h.url,...(h.visitedAt?{visited:new Date(h.visitedAt).toISOString().slice(0,16).replace('T',' ')}:{}),...(h.visits>1?{visits:h.visits}:{})});}
  return {sources,terms,aboutThis};}
 return {capture,start,stop,forget,gather,warm,pages};
}
// A question, as opposed to a command like "open github" or "new tab".
const QUESTION=/^(what|who|whom|whose|when|where|why|how|which|is|are|was|were|can|could|do|does|did|should|will|would|find|show me|tell me|summari[sz]e|compare|list|ne|neydi|nedir|nasıl|nasil|neden|niye|kim|nerede|kaç|kac|hangi|hangisi|özetle|ozetle|karşılaştır|karsilastir|bul|anlat|söyle|soyle)(?=[\s?.,!]|$)|\?\s*$|(^|\s)(özetle|ozetle|summari[sz]e|neydi|nedir|ne kadar|nerede|hangisi|kaç para|kac para)(?=[\s?.,!]|$)|\s(mi|mı|mu|mü|miydi|mıydı|muydu|müydü)\s*\??\s*$/i;
module.exports={createBeamContext,words,score,excerpt,readable,QUESTION,THIS_PAGE};
