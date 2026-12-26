// Save image (0.65, ⇧⌘I since 0.1 Beta): pick a picture on the page and save its biggest version to Downloads.
// The page keeps scrolling as usual while a blue frame follows the picture under the pointer (or, before the pointer
// moves, the one in the middle of the window). Click or Return saves it, Esc or the same key again stops.
// How: PICKER runs in an isolated world (page scripts can't see or block it) and answers with every address the
// picture is known by: srcset/<picture> sources, lazy-load attributes, a link around it that points to an image file,
// a CSS background or a video poster. upgrades() adds the larger versions well-known image hosts serve from the same
// address (X/Twitter name=orig, Pinterest originals, Wikimedia full files, Reddit, Google, Amazon, Shopify, WordPress,
// YouTube thumbnails…). best() then fetches the likely ones with the tab's own session and keeps the one with the most
// pixels, read from the file's header, and Prism downloads it like any other file.

const WORLD=1065;

// Every address a picture element is known by (also used by design-scripts.cjs, the page's media grid).
const SOURCES=`const urlOf=v=>{const m=/url\\((['"]?)(.*?)\\1\\)/.exec(v||'');return m?m[2]:'';};
  function sources(el){const out=[],add=(url,w=0)=>{if(!url)return;try{const u=new URL(url,location.href);if(/^(https?|data|blob):$/.test(u.protocol))out.push({url:u.href,w});}catch{}};
   const set=(text,base)=>{for(const part of String(text||'').split(/,\\s+(?=\\S)/)){const [u,d]=part.trim().split(/\\s+/);if(!u)continue;const n=parseFloat(d)||1;add(u,/w$/.test(d||'')?n:/x$/.test(d||'')?n*(base||1):0);}};
   if(el instanceof HTMLImageElement){const nw=el.naturalWidth;set(el.getAttribute('srcset'),nw);
    const pic=el.closest('picture');if(pic)for(const s of pic.querySelectorAll('source'))set(s.getAttribute('srcset')||s.getAttribute('data-srcset'),nw);
    for(const a of ['data-srcset','data-lazy-srcset'])set(el.getAttribute(a),nw);
    try{const dyn=JSON.parse(el.getAttribute('data-a-dynamic-image')||'{}');for(const [u,[w]] of Object.entries(dyn))add(u,w);}catch{}
    for(const a of ['data-old-hires','data-zoom-image','data-zoom-src','data-full','data-full-src','data-fullsrc','data-original','data-large','data-large-src','data-hires','data-highres','data-hi-res','data-src','data-lazy-src','data-lazy'])add(el.getAttribute(a),0);
    add(el.currentSrc,nw);add(el.src,nw);}
   else if(el instanceof HTMLVideoElement)add(el.poster,0);
   else if(el instanceof SVGImageElement)add(el.href?.baseVal||el.getAttribute('href'),0);
   else add(urlOf(getComputedStyle(el).backgroundImage),0);
   const link=el.closest?.('a[href]');if(link&&/\\.(jpe?g|png|webp|avif|gif|heic|tiff?|bmp)(?:[?#]|$)/i.test(link.href))out.unshift({url:link.href,w:1e6});
   return out;}`;

// Runs in the page. LABELS is filled in by Prism (translated). Resolves with {candidates,width,height,alt,page} or null.
const PICKER=`(async LABELS=>{
 if(window.__prismPick){window.__prismPick.stop();return {stopped:true};}
 return await new Promise(done=>{
  const host=document.createElement('prism-image-pick'),root=host.attachShadow({mode:'closed'});
  // Built without innerHTML or <style> tags, so pages with Trusted Types or a strict style CSP (YouTube, X…) allow it.
  const sheet=(css,fallbackParent)=>{try{const c=new CSSStyleSheet();c.replaceSync(css);return c;}catch{const st=document.createElement('style');st.textContent=css;fallbackParent.appendChild(st);return null;}};
  const make=(tagName,cls,parent)=>{const el=document.createElement(tagName);if(cls)el.className=cls;parent.appendChild(el);return el;};
  const css=':host{all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none}'+
   '.f{position:fixed;box-sizing:border-box;border:3px solid #0a84ff;border-radius:8px;box-shadow:0 0 0 1px rgba(255,255,255,.85),0 0 0 100vmax rgba(0,0,0,.22),0 0 24px rgba(10,132,255,.55);transition:left .12s,top .12s,width .12s,height .12s,opacity .12s;opacity:0}'+
   '.t{position:absolute;left:-3px;top:-31px;background:#0a84ff;color:#fff;font:600 12px/1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;padding:7px 9px;border-radius:7px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.25)}'+
   '.f.low .t{top:auto;bottom:-31px}'+
   '.h{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:rgba(28,28,30,.86);color:#fff;font:500 13px/1.2 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;padding:10px 16px;border-radius:999px;white-space:nowrap;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 6px 24px rgba(0,0,0,.3)}'+
   '.h b{color:#64b5ff;font-weight:600}';
  const own=sheet(css,root);if(own)root.adoptedStyleSheets=[own];
  const frame=make('div','f',root),tag=make('div','t',frame),hint=make('div','h',root);
  make('b','',hint).textContent=LABELS.title;hint.appendChild(document.createTextNode(' · '+LABELS.hint));
  const cursorCSS='html,html *{cursor:crosshair!important}';let cursor=null,cursorSheet=null;
  try{cursorSheet=new CSSStyleSheet();cursorSheet.replaceSync(cursorCSS);document.adoptedStyleSheets=[...document.adoptedStyleSheets,cursorSheet];}catch{cursorSheet=null;cursor=document.createElement('style');cursor.textContent=cursorCSS;(document.head||document.documentElement).appendChild(cursor);}
  document.documentElement.appendChild(host);
  let x=-1,y=-1,current=null,raf=0;
  ${SOURCES}
  // The picture element (or element with a background picture) under a point, through overlays sites put on top.
  function pictureAt(px,py){for(const el of document.elementsFromPoint(px,py)){if(el===host)continue;
    if(el instanceof HTMLImageElement&&(el.currentSrc||el.src))return el;
    if(el instanceof HTMLPictureElement){const img=el.querySelector('img');if(img)return img;}
    if(el instanceof HTMLVideoElement&&el.poster)return el;
    if(el instanceof SVGImageElement)return el;
    const bg=urlOf(getComputedStyle(el).backgroundImage);if(bg&&!/^data:image\\/svg/.test(bg)){const r=el.getBoundingClientRect();if(r.width>=48&&r.height>=48)return el;}
    const img=el.querySelector?.(':scope > img, :scope > picture > img');if(img){const r=img.getBoundingClientRect();if(px>=r.left&&px<=r.right&&py>=r.top&&py<=r.bottom)return img;}}
   return null;}
  const big=el=>{const r=el.getBoundingClientRect();return r.width>=24&&r.height>=24;};
  function pick(){raf=0;let el=null;
   if(x>=0)el=pictureAt(x,y);
   else{const cx=innerWidth/2,cy=innerHeight/2;el=pictureAt(cx,cy);
    if(!el){let best=null,score=0;for(const img of document.images){const r=img.getBoundingClientRect();const w=Math.min(r.right,innerWidth)-Math.max(r.left,0),h=Math.min(r.bottom,innerHeight)-Math.max(r.top,0);if(w<48||h<48)continue;const s=w*h/(1+Math.hypot(r.left+r.width/2-cx,r.top+r.height/2-cy)/200);if(s>score){score=s;best=img;}}el=best;}}
   if(el&&!big(el))el=null;current=el;
   if(!el){frame.style.opacity='0';return;}
   const r=el.getBoundingClientRect(),l=Math.max(r.left,0),t=Math.max(r.top,0),w=Math.min(r.right,innerWidth)-l,h=Math.min(r.bottom,innerHeight)-t;
   Object.assign(frame.style,{left:l-3+'px',top:t-3+'px',width:w+6+'px',height:h+6+'px',opacity:'1'});frame.classList.toggle('low',t<36);
   const nw=el.naturalWidth||el.videoWidth||0,nh=el.naturalHeight||el.videoHeight||0;tag.textContent=nw&&nh?nw+' × '+nh:LABELS.image;}
  const later=()=>{if(!raf)raf=requestAnimationFrame(pick);};
  async function inline(list){for(const c of list)if(c.url.startsWith('blob:')){try{const b=await (await fetch(c.url)).blob();c.url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b);});}catch{}}return list.filter(c=>!c.url.startsWith('blob:'));}
  const block=e=>{if(e.button===0||e.type==='click'){e.preventDefault();e.stopImmediatePropagation();}};
  function stop(result){removeEventListener('pointermove',move,true);removeEventListener('scroll',later,true);removeEventListener('resize',later,true);removeEventListener('keydown',key,true);
   for(const t of ['pointerdown','mousedown','pointerup','mouseup','auxclick','dblclick'])removeEventListener(t,block,true);removeEventListener('click',click,true);
   if(raf)cancelAnimationFrame(raf);host.remove();cursor?.remove();if(cursorSheet)document.adoptedStyleSheets=document.adoptedStyleSheets.filter(x=>x!==cursorSheet);delete window.__prismPick;done(result||null);}
  async function choose(){const el=current;if(!el)return;const r=el.getBoundingClientRect();
   const result={candidates:await inline(sources(el)),width:el.naturalWidth||0,height:el.naturalHeight||0,alt:String(el.alt||el.title||el.getAttribute?.('aria-label')||'').slice(0,120),page:location.href,shown:[Math.round(r.width),Math.round(r.height)]};
   stop(result);}
  function move(e){x=e.clientX;y=e.clientY;later();}
  function click(e){e.preventDefault();e.stopImmediatePropagation();x=e.clientX;y=e.clientY;pick();choose();}
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop(null);}else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();choose();}}
  addEventListener('pointermove',move,true);addEventListener('scroll',later,true);addEventListener('resize',later,true);addEventListener('keydown',key,true);
  for(const t of ['pointerdown','mousedown','pointerup','mouseup','auxclick','dblclick'])addEventListener(t,block,true);addEventListener('click',click,true);
  window.__prismPick={stop:()=>stop(null)};pick();
 });
})`;
const STOP=`(()=>{if(window.__prismPick){window.__prismPick.stop();return true;}return false;})()`;

// Larger versions that well-known image hosts serve for the same picture, best first. Unknown hosts give [].
function upgrades(value){let u;try{u=new URL(value);}catch{return [];}if(!/^https?:$/.test(u.protocol))return [];
 const out=[],add=x=>{const s=String(x);if(s!==value&&!out.includes(s))out.push(s);},host=u.hostname.toLowerCase(),p=u.pathname;
 const copy=()=>new URL(u.href);
 // X / Twitter: ?format=jpg&name=small and /media/ID.jpg:large → the original upload.
 if(host==='pbs.twimg.com'){const m=p.match(/^\/(media|card_img|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\/(.+?)(?:\.(jpe?g|png|webp))?(?::\w+)?$/i);
  if(m){const fmt=u.searchParams.get('format')||m[3]||'jpg',v=new URL(`https://pbs.twimg.com/${m[1]}/${m[2]}`);v.searchParams.set('format',fmt==='webp'?'jpg':fmt);v.searchParams.set('name','orig');add(v);
   if(fmt==='webp'){const w=new URL(v);w.searchParams.set('format','webp');add(w);}}}
 // Pinterest: /236x/…, /736x/… → /originals/…
 if(host==='i.pinimg.com'&&/^\/\d+x\d*\//.test(p)){const v=copy();v.pathname=p.replace(/^\/\d+x\d*\//,'/originals/');add(v);const big=copy();big.pathname=p.replace(/^\/\d+x\d*\//,'/1200x/');add(big);}
 // Wikimedia: /thumb/a/ab/File.jpg/220px-File.jpg → /a/ab/File.jpg
 if(host==='upload.wikimedia.org'){const m=p.match(/^(.*)\/thumb(\/.+?\/[^/]+\.[a-z0-9]+)\/[^/]+$/i);if(m){const v=copy();v.pathname=m[1]+m[2];v.search='';add(v);}}
 // Reddit previews → the full file.
 if(host==='preview.redd.it')add('https://i.redd.it'+p);
 // Google (Photos, Blogger, Play, YouTube avatars): =w400-h300-… / =s96-c / /s400/ → the original size.
 if(/(^|\.)googleusercontent\.com$|(^|\.)ggpht\.com$|^blogger\.googleusercontent\.com$/.test(host)){if(/=[^/]*$/.test(p)){const v=copy();v.pathname=p.replace(/=[^/=]*$/,'=s0');add(v);}
  else if(/\/[swh]\d+(-[a-z0-9-]+)?\//.test(p)){const v=copy();v.pathname=p.replace(/\/[swh]\d+(-[a-z0-9-]+)?\//,'/s0/');add(v);}}
 // YouTube thumbnails → the largest one.
 if(/^i\d?\.ytimg\.com$/.test(host)){const m=p.match(/^\/(vi|vi_webp)\/([^/]+)\/[a-z0-9_]+\.(jpg|webp)$/i);if(m){add(`https://i.ytimg.com/vi/${m[2]}/maxresdefault.jpg`);add(`https://i.ytimg.com/vi/${m[2]}/sddefault.jpg`);add(`https://i.ytimg.com/vi/${m[2]}/hqdefault.jpg`);}}
 // Amazon: ID._AC_SX300_.jpg → ID.jpg
 if(/(^|\.)media-amazon\.com$|(^|\.)ssl-images-amazon\.com$/.test(host)&&/\._[^/]*_\.(jpe?g|png|webp)$/i.test(p)){const v=copy();v.pathname=p.replace(/\._[^/]*_(\.[a-z]+)$/i,'$1');add(v);}
 // Shopify: name_600x.jpg / name_200x200@2x.jpg and ?width= → the upload.
 if(host==='cdn.shopify.com'||/\/cdn\/shop\//.test(p)){const v=copy();v.pathname=p.replace(/_(\d+x\d*|x\d+|pico|icon|thumb|small|compact|medium|large|grande|master)(@\d+x)?(_crop_\w+)?(?=\.[a-z]+$)/i,'');for(const k of ['width','height','crop'])v.searchParams.delete(k);add(v);}
 // Unsplash and imgix-style resizers: drop the size the page asked for.
 if(host==='images.unsplash.com'||/\.imgix\.net$/.test(host)){const v=copy();for(const k of ['w','h','fit','crop','dpr','q','auto','fm','ixlib','cs'])v.searchParams.delete(k);add(v);}
 // WordPress and many CMSs: photo-300x200.jpg / photo-scaled.jpg → photo.jpg
 if(/-\d{2,5}x\d{2,5}(?=\.(jpe?g|png|webp|gif|avif)$)/i.test(p)){const v=copy();v.pathname=p.replace(/-\d{2,5}x\d{2,5}(?=\.[a-z]+$)/i,'');add(v);}
 if(/-scaled(?=\.(jpe?g|png|webp)$)/i.test(p)){const v=copy();v.pathname=p.replace(/-scaled(?=\.[a-z]+$)/i,'');add(v);}
 if(/^\/wp-content\/uploads\//.test(p)&&/[?&](w|resize|fit)=/.test(u.search)){const v=copy();v.search='';add(v);}
 // Generic resizer query strings (?w=400&h=300, ?width=640, ?size=small…): try the address without them.
 const sizeKeys=['w','h','width','height','size','resize','imwidth','im_w','fit','crop','quality','q','dpr','scale'];
 if(sizeKeys.some(k=>u.searchParams.has(k))){const v=copy();for(const k of sizeKeys)v.searchParams.delete(k);add(v);}
 return out;}

// Width and height from an image file's first bytes (PNG, GIF, JPEG, WebP, AVIF/HEIC, BMP). SVG counts as huge.
function imageSize(buf){if(!buf||buf.length<24)return null;const b=Buffer.isBuffer(buf)?buf:Buffer.from(buf);
 if(b.readUInt32BE(0)===0x89504e47)return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),type:'png'};
 if(b.toString('ascii',0,3)==='GIF')return {width:b.readUInt16LE(6),height:b.readUInt16LE(8),type:'gif'};
 if(b.toString('ascii',0,2)==='BM')return {width:b.readInt32LE(18),height:Math.abs(b.readInt32LE(22)),type:'bmp'};
 if(b[0]===0xff&&b[1]===0xd8){let i=2;while(i+9<b.length){if(b[i]!==0xff){i++;continue;}const m=b[i+1];if(m===0xd8||m===0x01||(m>=0xd0&&m<=0xd7)){i+=2;continue;}const len=b.readUInt16BE(i+2);
  if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)return {width:b.readUInt16BE(i+7),height:b.readUInt16BE(i+5),type:'jpeg'};i+=2+len;}return null;}
 if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){const c=b.toString('ascii',12,16);
  if(c==='VP8 '&&b.length>=30)return {width:b.readUInt16LE(26)&0x3fff,height:b.readUInt16LE(28)&0x3fff,type:'webp'};
  if(c==='VP8L'&&b.length>=25){const n=b.readUInt32LE(21);return {width:(n&0x3fff)+1,height:((n>>14)&0x3fff)+1,type:'webp'};}
  if(c==='VP8X'&&b.length>=30)return {width:1+b.readUIntLE(24,3),height:1+b.readUIntLE(27,3),type:'webp'};return null;}
 if(b.toString('ascii',4,8)==='ftyp'){let best=null;for(let i=b.indexOf('ispe');i>=0&&i+16<=b.length;i=b.indexOf('ispe',i+4)){const w=b.readUInt32BE(i+8),h=b.readUInt32BE(i+12);if(!best||w*h>best.width*best.height)best={width:w,height:h,type:'avif'};}return best;}
 const head=b.toString('utf8',0,Math.min(b.length,1024));if(/<svg[\s>]/i.test(head))return {width:1e5,height:1e5,type:'svg'};
 return null;}

// The addresses worth trying for a pick, likeliest-biggest first: links to image files, upgraded addresses, then the
// page's own sources by their width.
function candidates(pick){const seen=new Set(),out=[];const add=url=>{if(url&&!seen.has(url)&&out.length<14){seen.add(url);out.push(url);}};
 const list=[...(pick?.candidates||[])].filter(c=>c&&typeof c.url==='string').sort((a,b)=>(b.w||0)-(a.w||0));
 for(const c of list.filter(c=>c.w>=1e6))add(c.url);
 for(const c of list)for(const u of upgrades(c.url))add(u);
 for(const c of list)add(c.url);
 return out;}

// Fetches the candidates (with the tab's session, so sign-ins and referrer checks pass) and returns the biggest real
// image: {url,width,height,bytes,type} or null (with keep, data holds the file's bytes too). fetch(url) → {ok,headers,arrayBuffer()}.
async function best(pick,{fetch,limit=6,timeout=15000,keep=false}={}){const urls=candidates(pick);const data=urls.filter(u=>u.startsWith('data:image/'));
 const tries=urls.filter(u=>/^https?:/.test(u)).slice(0,limit);
 const results=await Promise.all(tries.map(async(url,order)=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
  try{const res=await fetch(url,{signal:ctl.signal});if(!res?.ok)return null;const type=String(res.headers?.get?.('content-type')||'');if(type&&!/^image\/|octet-stream/i.test(type))return null;
   const buf=Buffer.from(await res.arrayBuffer());const size=imageSize(buf);if(!size)return null;return {url,order,...size,bytes:buf.length,...(keep?{data:buf}:{})};}
  catch{return null;}finally{clearTimeout(timer);}}));
 const ok=results.filter(Boolean).sort((a,b)=>(b.width*b.height)-(a.width*a.height)||b.bytes-a.bytes||a.order-b.order);
 if(ok[0])return ok[0];
 if(data[0]){const buf=Buffer.from(data[0].split(',')[1]||'','base64'),size=imageSize(buf);return {url:data[0],...(size||{width:0,height:0,type:''}),bytes:buf.length,...(keep?{data:buf}:{})};}
 return null;}

module.exports={WORLD,PICKER,STOP,SOURCES,upgrades,imageSize,candidates,best};
