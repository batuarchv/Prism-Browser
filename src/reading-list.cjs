// Reading List (0.70, "Sonra oku"): pages saved to read later, in every space. ⇧⌘D, the tab menu, a link's right-click
// menu or Beam adds one; the sidebar's Reading List row opens it. Opening a page marks it read; read pages stay until
// you clear them. Private never adds to it and never shows it. Kept in library.json next to bookmarks and the archive.
const LIMIT=500;
const ID=/^[a-z0-9-]{1,64}$/;
function webURL(value){try{const u=new URL(String(value||''));return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&u.href.length<=8192?u.href:null;}catch{return null;}}
const clean=(value,max)=>String(value||'').replace(/\s+/g,' ').trim().slice(0,max);
function entry(e){
 if(!e||typeof e!=='object'||!ID.test(String(e.id||''))||!Number.isFinite(e.at))return null;const url=webURL(e.url);if(!url)return null;
 const out={id:e.id,url,title:clean(e.title,300)||new URL(url).hostname,at:e.at};
 const excerpt=clean(e.excerpt,280);if(excerpt)out.excerpt=excerpt;
 if(Number.isInteger(e.minutes)&&e.minutes>0&&e.minutes<1000)out.minutes=e.minutes;
 if(Number.isFinite(e.readAt))out.readAt=e.readAt;
 return out;
}
function normalizeReadingList(list){if(!Array.isArray(list))return [];const seen=new Set(),out=[];for(const raw of list){const e=entry(raw);if(!e||seen.has(e.url))continue;seen.add(e.url);out.push(e);if(out.length>=LIMIT)break;}return out;}
// Newest first. Saving a page that is already there moves it to the top as unread instead of adding it twice.
function addToReadingList(list,page,now=Date.now()){
 const url=webURL(page?.url);if(!url)return {list:normalizeReadingList(list),added:null,existed:false};
 const current=normalizeReadingList(list),old=current.find(e=>e.url===url);
 const added=entry({id:now.toString(36)+'-'+Math.random().toString(36).slice(2,8),url,title:page.title||old?.title,excerpt:page.excerpt||old?.excerpt,minutes:page.minutes||old?.minutes,at:now});
 return {list:[added,...current.filter(e=>e.url!==url)].slice(0,LIMIT),added,existed:!!old};
}
function setRead(list,id,read,now=Date.now()){return normalizeReadingList(list).map(e=>{if(e.id!==id)return e;const next={...e};if(read)next.readAt=now;else delete next.readAt;return next;});}
function removeFromReadingList(list,id){return normalizeReadingList(list).filter(e=>e.id!==id);}
function clearRead(list){return normalizeReadingList(list).filter(e=>!e.readAt);}
// Unread first (newest saved on top), then read (most recently read on top).
function readingView(list){const all=normalizeReadingList(list);return {unread:all.filter(e=>!e.readAt),read:all.filter(e=>e.readAt).sort((a,b)=>b.readAt-a.readAt)};}
// Run in the page (isolated world) when saving the tab you are on: a one-line summary and a reading-time estimate.
const pageInfoScript=`(()=>{const meta=n=>document.querySelector('meta[name="'+n+'"],meta[property="'+n+'"]')?.content||'';
 const main=document.querySelector('article,main,[role=main]')||document.body;const words=(main?.innerText||'').split(/\\s+/).filter(Boolean).length;
 return {excerpt:(meta('og:description')||meta('description')||meta('twitter:description')).slice(0,400),title:(meta('og:title')||document.title||'').slice(0,300),minutes:words>120?Math.max(1,Math.round(words/230)):0};})()`;
module.exports={LIMIT,webURL,normalizeReadingList,addToReadingList,setRead,removeFromReadingList,clearRead,readingView,pageInfoScript};
