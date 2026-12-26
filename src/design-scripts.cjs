// Page-side parts of Prism's design tools (0.70). Each runs in its own isolated world (page scripts can't see, block or
// spoof it), is built with createElement + adopted style sheets (pages with Trusted Types or a strict style CSP allow
// it) and answers Prism once, by resolving. Tools that stay open answer with {again:true,…} when they need the browser
// (a fresh screenshot after a scroll, a file to open); design-tools.cjs then runs them again with the state they gave.
// Written as real functions so they can be read and tested; script() turns one into code for executeJavaScript.
'use strict';
const {SOURCES}=require('./image-pick.cjs');
const WORLD={color:1071,fonts:1072,styles:1073,media:1074,mockup:1075};

// Helpers every tool gets as its last argument.
function kit(){
 const sheet=(root,css)=>{try{const c=new CSSStyleSheet();c.replaceSync(css);root.adoptedStyleSheets=[...root.adoptedStyleSheets,c];return c;}catch{const st=document.createElement('style');st.textContent=css;root.appendChild(st);return null;}};
 const make=(tag,cls,parent,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;if(parent)parent.appendChild(el);return el;};
 const host=(name,css,extra='')=>{const h=document.createElement(name),root=h.attachShadow({mode:'closed'});
  for(const [k,v] of Object.entries({all:'initial',position:'fixed',inset:'0',zIndex:'2147483647',pointerEvents:'none',display:'block',contain:'strict'}))h.style.setProperty(k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),v,'important');
  sheet(root,':host{all:initial}*{box-sizing:border-box}'+FONT+css+extra);document.documentElement.appendChild(h);return {h,root};};
 // Prism's glass for page overlays: dark frosted capsules that read on any page, like the Save image picker.
 const FONT='*{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;-webkit-font-smoothing:antialiased;letter-spacing:-.01em}button,input{font:inherit}';
 const GLASS='background:rgba(30,30,32,.78);-webkit-backdrop-filter:blur(24px) saturate(1.7);backdrop-filter:blur(24px) saturate(1.7);color:#fff;box-shadow:0 0 0 .5px rgba(255,255,255,.16) inset,0 10px 34px rgba(0,0,0,.32),0 1px 3px rgba(0,0,0,.2)';
 const cursor=css=>{let s=null,el=null;try{s=new CSSStyleSheet();s.replaceSync(css);document.adoptedStyleSheets=[...document.adoptedStyleSheets,s];}catch{s=null;el=document.createElement('style');el.textContent=css;(document.head||document.documentElement).appendChild(el);}
  return ()=>{el?.remove();if(s)document.adoptedStyleSheets=document.adoptedStyleSheets.filter(x=>x!==s);};};
 const hex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();
 const editable=t=>!!t&&(t.isContentEditable||/^(input|textarea|select)$/i.test(t.tagName||''));
 return {sheet,make,host,GLASS,cursor,hex,editable};
}

// Color picker. SHOT = {b64: PNG of the visible page, width, height in device pixels, x, y: where the pointer was}.
// A loupe shows the pixels under the pointer magnified; click picks, ⌥-click picks and keeps going, the arrow keys
// move one pixel, Return picks, Esc stops. A scroll hands back {again} so Prism can take a new screenshot.
function colorPicker(LABELS,SHOT,K){
 if(window.__prismColor){window.__prismColor.stop();return {stopped:true};}
 return new Promise(async done=>{
  const {make,host,GLASS,hex}=K;
  let bitmap;try{const bin=atob(SHOT.b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));}catch{done({error:'decode'});return;}
  const W=bitmap.width,H=bitmap.height,c=document.createElement('canvas');c.width=W;c.height=H;const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(bitmap,0,0);bitmap.close?.();
  let px;try{px=cx.getImageData(0,0,W,H).data;}catch{done({error:'read'});return;}
  const {h,root}=host('prism-color-pick','.cover{position:fixed;inset:0;pointer-events:auto;cursor:none}'+
   '.loupe{position:fixed;width:142px;height:142px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 3px #fff,0 0 0 4px rgba(0,0,0,.25),0 12px 34px rgba(0,0,0,.35);pointer-events:none;will-change:transform}'+
   '.loupe canvas{width:142px;height:142px;image-rendering:pixelated;display:block}'+
   '.chip{position:fixed;display:flex;align-items:center;gap:8px;padding:6px 10px 6px 6px;border-radius:999px;font:600 12px/1 ui-monospace,"SF Mono",Menlo,monospace;pointer-events:none;'+GLASS+'}'+
   '.chip i{width:18px;height:18px;border-radius:50%;box-shadow:0 0 0 1px rgba(255,255,255,.5) inset}'+
   '.hint{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:10px 16px;border-radius:999px;font:500 13px/1.2 -apple-system,system-ui,sans-serif;white-space:nowrap;pointer-events:none;'+GLASS+'}.hint b{color:#64b5ff;font-weight:600}');
  const cover=make('div','cover',root),loupe=make('div','loupe',root),view=make('canvas','',loupe),chip=make('div','chip',root),dot=make('i','',chip),code=make('span','',chip);
  const hint=make('div','hint',root);make('b','',hint,LABELS.title);hint.appendChild(document.createTextNode(' · '+LABELS.hint));
  const N=13,cell=142/N;view.width=view.height=142;const vx=view.getContext('2d');
  const sx=W/innerWidth,sy=H/innerHeight;let x=SHOT.x>=0?SHOT.x*sx:W/2,y=SHOT.y>=0?SHOT.y*sy:H/2,shown=false;
  const at=(X,Y)=>{X=Math.max(0,Math.min(W-1,Math.round(X)));Y=Math.max(0,Math.min(H-1,Math.round(Y)));const i=(Y*W+X)*4;return [px[i],px[i+1],px[i+2]];};
  function draw(){const X=Math.round(x),Y=Math.round(y),half=(N-1)/2;
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){const [r,g,b]=at(X-half+i,Y-half+j);vx.fillStyle=`rgb(${r},${g},${b})`;vx.fillRect(i*cell,j*cell,cell+.5,cell+.5);}
   vx.strokeStyle='rgba(0,0,0,.12)';vx.lineWidth=1;vx.beginPath();for(let k=1;k<N;k++){vx.moveTo(k*cell,0);vx.lineTo(k*cell,142);vx.moveTo(0,k*cell);vx.lineTo(142,k*cell);}vx.stroke();
   const [r,g,b]=at(X,Y),light=(r*299+g*587+b*114)/1000>150;vx.lineWidth=2;vx.strokeStyle=light?'#000':'#fff';vx.strokeRect(half*cell,half*cell,cell,cell);
   const value=hex(r,g,b);code.textContent=value;dot.style.background=value;
   const ex=x/sx,ey=y/sy,flipX=ex+170>innerWidth,flipY=ey+200>innerHeight,lx=flipX?ex-160:ex+18,ly=flipY?ey-196:ey+18;
   loupe.style.transform=`translate(${lx}px,${ly}px)`;loupe.style.left=loupe.style.top='0';chip.style.left=lx+71-chip.offsetWidth/2+'px';chip.style.top=ly+150+'px';
   if(!shown){shown=true;loupe.style.opacity=chip.style.opacity='1';}}
  loupe.style.opacity=chip.style.opacity='0';
  let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw();});};
  function stop(result){removeEventListener('keydown',key,true);if(raf)cancelAnimationFrame(raf);h.remove();delete window.__prismColor;done(result||null);}
  const result=more=>{const [r,g,b]=at(x,y);return {hex:hex(r,g,b),rgb:[r,g,b],x:x/sx,y:y/sy,more:!!more};};
  cover.addEventListener('pointermove',e=>{x=e.clientX*sx;y=e.clientY*sy;later();});
  cover.addEventListener('mousedown',e=>{if(!e.defaultPrevented){e.preventDefault();e.stopPropagation();x=e.clientX*sx;y=e.clientY*sy;stop(result(e.altKey||e.shiftKey));}});
  cover.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();x=e.clientX*sx;y=e.clientY*sy;stop(result(e.altKey||e.shiftKey));});
  cover.addEventListener('contextmenu',e=>{e.preventDefault();stop(null);});
  cover.addEventListener('wheel',e=>{e.preventDefault();const s=document.scrollingElement||document.documentElement;s.scrollBy(e.deltaX,e.deltaY);stop({again:true,x:e.clientX,y:e.clientY});},{passive:false});
  function key(e){const step=e.shiftKey?10:1;
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop(null);}
   else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();stop(result(e.altKey));}
   else if(/^Arrow/.test(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='ArrowLeft')x-=step;if(e.key==='ArrowRight')x+=step;if(e.key==='ArrowUp')y-=step;if(e.key==='ArrowDown')y+=step;x=Math.max(0,Math.min(W-1,x));y=Math.max(0,Math.min(H-1,y));later();}}
  addEventListener('keydown',key,true);window.__prismColor={stop:()=>stop(null)};draw();
 });
}

// Font inspector. Hovering text frames it and shows a card with the font that is really drawing it (the first
// family in the stack this Mac has or the page loaded), weight, style, size, line height, letter spacing and color.
// A click keeps the font ({font}); Esc stops. STATE.saved shows "Saved" for a moment after Prism kept one.
function fontInspector(LABELS,STATE,K){
 if(window.__prismFonts){window.__prismFonts.stop();return {stopped:true};}
 return new Promise(done=>{
  const {make,host,GLASS,cursor,hex}=K;
  const {h,root}=host('prism-font-inspect','.box{position:fixed;border:1.5px solid #0a84ff;border-radius:4px;background:rgba(10,132,255,.08);opacity:0;transition:opacity .12s}'+
   '.card{position:fixed;min-width:220px;max-width:340px;padding:12px 14px 11px;border-radius:16px;opacity:0;transition:opacity .12s;'+GLASS+'}'+
   '.fam{font-size:20px;line-height:1.15;font-weight:600;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
   '.row{display:flex;justify-content:space-between;gap:18px;font-size:12px;line-height:19px;color:rgba(255,255,255,.62)}.row b{font-weight:500;color:#fff;font-variant-numeric:tabular-nums}'+
   '.row i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px;box-shadow:0 0 0 1px rgba(255,255,255,.35) inset}'+
   '.stack{margin-top:6px;font-size:11px;line-height:15px;color:rgba(255,255,255,.42);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
   '.hint{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:10px 16px;border-radius:999px;font:500 13px/1.2 -apple-system,system-ui,sans-serif;white-space:nowrap;'+GLASS+'}.hint b{color:#64b5ff;font-weight:600}.hint.saved b{color:#30d158}');
  const box=make('div','box',root),card=make('div','card',root),fam=make('div','fam',card);
  const rows={};for(const k of ['weight','size','line','spacing','color'])rows[k]=make('b','',make('div','row',card,null));
  const labels={weight:LABELS.weight,size:LABELS.size,line:LABELS.line,spacing:LABELS.spacing,color:LABELS.color};
  for(const [k,b] of Object.entries(rows))b.parentNode.insertBefore(document.createTextNode(labels[k]),b);
  const stack=make('div','stack',card),hint=make('div','hint',root),title=make('b','',hint,STATE?.saved?LABELS.saved:LABELS.title);hint.appendChild(document.createTextNode(' · '+LABELS.hint));
  if(STATE?.saved){hint.classList.add('saved');setTimeout(()=>{title.textContent=LABELS.title;hint.classList.remove('saved');},1400);}
  const uncursor=cursor('html,html *{cursor:text!important}');
  const GENERIC={'serif':'Serif','sans-serif':'Sans-serif','monospace':'Monospace','cursive':'Cursive','fantasy':'Fantasy','system-ui':'System font','-apple-system':'System font (SF Pro)','blinkmacsystemfont':'System font (SF Pro)','ui-sans-serif':'System font (SF Pro)','ui-serif':'New York','ui-monospace':'SF Mono','ui-rounded':'SF Pro Rounded','math':'Math','emoji':'Emoji'};
  const families=v=>{const out=[];let cur='',q='';for(const ch of String(v||'')){if(q){if(ch===q)q='';else cur+=ch;}else if(ch==='"'||ch==="'")q=ch;else if(ch===','){if(cur.trim())out.push(cur.trim());cur='';}else cur+=ch;}if(cur.trim())out.push(cur.trim());return out;};
  const probe=document.createElement('canvas').getContext('2d'),known=new Map();
  // A family counts when the page loaded it (FontFace) or this Mac has it (it draws differently from two fallbacks).
  function has(f){if(known.has(f))return known.get(f);let ok=false;
   try{for(const face of document.fonts)if(face.family.replace(/^["']|["']$/g,'').toLowerCase()===f.toLowerCase()&&face.status==='loaded'){ok=true;break;}}catch{}
   if(!ok){const text='mmmmmmmmmlli1WQ@#Ö',w=base=>{probe.font=`72px ${base}`;return probe.measureText(text).width;};
    for(const base of ['monospace','serif']){const a=w(base),b=w(`"${f.replace(/"/g,'')}", ${base}`);if(Math.abs(a-b)>0.5){ok=true;break;}}}
   known.set(f,ok);return ok;}
  function rendered(list){for(const f of list){const g=GENERIC[f.toLowerCase()];if(g)return {name:g,generic:true};if(has(f))return {name:f,generic:false};}return {name:list[list.length-1]||'Default',generic:true};}
  function textAt(px,py){let el=document.elementFromPoint(px,py);if(!el||el===h)return null;
   // Prefer the element that owns the text node under the pointer.
   const pos=document.caretPositionFromPoint?.(px,py)||null,range=!pos&&document.caretRangeFromPoint?.(px,py);const node=pos?.offsetNode||range?.startContainer;
   if(node&&node.nodeType===3&&node.textContent.trim()&&node.parentElement){const r=document.createRange();r.selectNodeContents(node);const rect=[...r.getClientRects()].find(b=>px>=b.left-2&&px<=b.right+2&&py>=b.top-2&&py<=b.bottom+2);if(rect)return node.parentElement;}
   while(el&&el!==document.body){if([...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return el;el=el.parentElement;}return null;}
  const n2=v=>Math.round(parseFloat(v)*100)/100;
  function info(el){const s=getComputedStyle(el),list=families(s.fontFamily),r=rendered(list),size=parseFloat(s.fontSize);
   const lh=s.lineHeight==='normal'?Math.round(size*1.2*10)/10:parseFloat(s.lineHeight),ls=s.letterSpacing==='normal'?0:parseFloat(s.letterSpacing);
   const m=/rgba?\(([^)]+)\)/.exec(s.color),c=m?m[1].split(/[ ,/]+/).filter(Boolean).map(Number):[0,0,0];
   return {family:r.name,generic:r.generic,stack:s.fontFamily,weight:parseInt(s.fontWeight,10)||400,style:s.fontStyle,size:n2(size),lineHeight:n2(lh),letterSpacing:n2(ls)||0,color:hex(c[0],c[1],c[2]),
    sample:String(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim().slice(0,90),cssFamily:list.join(', ')};}
  let x=-1,y=-1,current=null,data=null,raf=0;
  function show(){raf=0;const el=x>=0?textAt(x,y):null;current=el;if(!el){box.style.opacity=card.style.opacity='0';return;}
   data=info(el);const r=el.getBoundingClientRect();Object.assign(box.style,{left:r.left-3+'px',top:r.top-2+'px',width:r.width+6+'px',height:r.height+4+'px',opacity:'1'});
   fam.textContent=data.family;fam.style.fontFamily=data.generic?'':`"${data.family.replace(/"/g,'')}", ${data.cssFamily}`;fam.style.fontWeight=String(data.weight);fam.style.fontStyle=data.style;
   rows.weight.textContent=data.weight+(/italic|oblique/.test(data.style)?' '+LABELS.italic:'');rows.size.textContent=data.size+' px';rows.line.textContent=data.lineHeight+' px';rows.spacing.textContent=data.letterSpacing?data.letterSpacing+' px':'0';
   rows.color.replaceChildren();const sw=make('i','',rows.color);sw.style.background=data.color;rows.color.appendChild(document.createTextNode(data.color));stack.textContent=data.stack;
   const cw=card.offsetWidth,ch=card.offsetHeight;let left=x+16,top=y+20;if(left+cw>innerWidth-8)left=x-cw-16;if(top+ch>innerHeight-70)top=y-ch-16;
   Object.assign(card.style,{left:Math.max(8,left)+'px',top:Math.max(8,top)+'px',opacity:'1'});}
  const later=()=>{if(!raf)raf=requestAnimationFrame(show);};
  const block=e=>{e.preventDefault();e.stopImmediatePropagation();};
  function stop(result){removeEventListener('pointermove',move,true);removeEventListener('scroll',later,true);removeEventListener('keydown',key,true);removeEventListener('click',click,true);
   for(const t of ['pointerdown','mousedown','pointerup','mouseup','auxclick','dblclick'])removeEventListener(t,block,true);if(raf)cancelAnimationFrame(raf);h.remove();uncursor();delete window.__prismFonts;done(result||null);}
  function move(e){x=e.clientX;y=e.clientY;later();}
  function click(e){block(e);x=e.clientX;y=e.clientY;show();if(current&&data)stop({font:data,again:true,x,y});}
  function key(e){if(e.key==='Escape'){block(e);stop(null);}}
  addEventListener('pointermove',move,true);addEventListener('scroll',later,true);addEventListener('keydown',key,true);addEventListener('click',click,true);
  for(const t of ['pointerdown','mousedown','pointerup','mouseup','auxclick','dblclick'])addEventListener(t,block,true);
  window.__prismFonts={stop:()=>stop(null)};if(STATE&&STATE.x>=0){x=STATE.x;y=STATE.y;show();}
 });
}

// The colors the page's own styles use in the visible part of the page, with how much area each covers, its role
// (background, text, border, svg) and the color custom properties on :root (--brand: #…), which are often the site's
// design tokens. Read-only, answers at once.
function pageStyles(){
 const out=[],seen=new Set(),vw=innerWidth,vh=innerHeight;let n=0;
 const walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_ELEMENT);
 const add=(color,area,role)=>{if(!color||color==='rgba(0, 0, 0, 0)'||color==='transparent'||area<=0)return;out.push({color,area:Math.round(area),role});};
 const root=getComputedStyle(document.documentElement);add(getComputedStyle(document.body||document.documentElement).backgroundColor,vw*vh,'background');add(root.backgroundColor,vw*vh*.5,'background');
 for(let el=walker.currentNode;el&&n<5000;el=walker.nextNode()){n++;const r=el.getBoundingClientRect();if(r.width<1||r.height<1||r.bottom<0||r.top>vh||r.right<0||r.left>vw)continue;
  const s=getComputedStyle(el);if(s.visibility==='hidden'||s.opacity==='0')continue;
  const w=Math.min(r.right,vw)-Math.max(r.left,0),hh=Math.min(r.bottom,vh)-Math.max(r.top,0),area=w*hh;
  add(s.backgroundColor,area,'background');
  if([...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim()))add(s.color,Math.min(area,(t=>t.length)(el.textContent.trim())*parseFloat(s.fontSize)**2*.5),'text');
  const bw=parseFloat(s.borderTopWidth)+parseFloat(s.borderBottomWidth)+parseFloat(s.borderLeftWidth)+parseFloat(s.borderRightWidth);if(bw>0&&s.borderStyle!=='none')add(s.borderTopColor,(w+hh)*bw/2,'border');
  if(el instanceof SVGElement&&!(el instanceof SVGSVGElement)){if(s.fill&&s.fill!=='none'&&!/^url/.test(s.fill))add(s.fill,area*.6,'svg');if(s.stroke&&s.stroke!=='none'&&!/^url/.test(s.stroke))add(s.stroke,(w+hh)*2,'svg');}}
 const vars=[];
 const collect=rules=>{for(const rule of rules||[]){if(rule.cssRules&&!rule.selectorText){try{collect(rule.cssRules);}catch{}continue;}
  if(!/^(:root|html|body|\[data-theme[^\]]*\]|:host)$/i.test(String(rule.selectorText||'').trim()))continue;
  for(const name of rule.style||[])if(name.startsWith('--')&&!seen.has(name)){const raw=root.getPropertyValue(name).trim();if(/^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|oklch\(|oklab\(|color\()/i.test(raw)){seen.add(name);vars.push({name,color:raw});}if(vars.length>=48)return;}}};
 for(const s of document.styleSheets){try{collect(s.cssRules);}catch{}if(vars.length>=48)break;}
 const theme=document.querySelector('meta[name="theme-color"]')?.content||'';
 return {styles:out.slice(0,6000),vars,theme,title:document.title,url:location.href};
}

// Every picture, SVG and video on the page in one grid over it. Click picks (⇧-click a range, ⌘A all), Return or Save
// answers {items:[…]}: pictures with every address they are known by (Prism then fetches the biggest), SVGs as their
// markup, videos with their file address (or stream:true when the page plays a stream, which needs Download video).
function mediaGrid(LABELS,K){
 if(window.__prismMedia){window.__prismMedia.stop();return {stopped:true};}
 return new Promise(done=>{
  const {make,host,GLASS}=K;
  /*SOURCES*/
  const items=[],byKey=new Map();
  const push=(key,item)=>{if(!key||byKey.has(key))return;byKey.set(key,item);items.push(item);};
  const nameOf=(u,fallback)=>{try{const p=new URL(u,location.href).pathname.split('/').filter(Boolean).pop()||'';return decodeURIComponent(p).replace(/\.[a-z0-9]{2,5}$/i,'').slice(0,80)||fallback;}catch{return fallback;}};
  const typeOf=u=>{const m=/\.(jpe?g|png|webp|avif|gif|svg|heic|tiff?|bmp|mp4|webm|mov|m4v)(?:[?#]|$)/i.exec(u||'');return m?m[1].replace('jpeg','jpg').toUpperCase():'';};
  for(const img of document.images){const src=img.currentSrc||img.src;if(!src)continue;const nw=img.naturalWidth,nh=img.naturalHeight,r=img.getBoundingClientRect();
   const svg=/\.svg(?:[?#]|$)|^data:image\/svg/i.test(src);if(!svg&&(nw&&nh?Math.max(nw,nh)<40:Math.max(r.width,r.height)<40))continue;
   push(src,{kind:svg?'svg-file':'image',el:img,thumb:src,width:nw,height:nh,name:String(img.alt||'').trim().slice(0,80)||nameOf(src,'image'),type:svg?'SVG':typeOf(src)});}
  const walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_ELEMENT);let n=0;
  for(let el=walker.currentNode;el&&n<8000;el=walker.nextNode()){n++;
   if(el instanceof SVGSVGElement){if(el.ownerSVGElement)continue;const r=el.getBoundingClientRect();if(r.width<14||r.height<14)continue;
    const key='svg:'+(el.outerHTML.length)+':'+el.outerHTML.slice(0,400);push(key,{kind:'svg',el,width:Math.round(r.width),height:Math.round(r.height),name:(el.getAttribute('aria-label')||el.querySelector('title')?.textContent||'vector').trim().slice(0,80),type:'SVG'});continue;}
   if(el instanceof HTMLVideoElement){const src=el.currentSrc||el.src||el.querySelector('source[src]')?.src||'';if(!src&&!el.poster)continue;
    push('video:'+(src||el.poster),{kind:'video',el,src,stream:!src||/^blob:|\.m3u8|\.mpd/i.test(src),thumb:el.poster||'',width:el.videoWidth,height:el.videoHeight,name:nameOf(src,document.title.slice(0,60)||'video'),type:typeOf(src)||'VIDEO'});continue;}
   if(el instanceof HTMLImageElement||el instanceof HTMLPictureElement)continue;
   const bg=getComputedStyle(el).backgroundImage;if(bg&&bg!=='none'){const m=/url\((['"]?)(.*?)\1\)/.exec(bg);if(m&&!/^data:image\/svg/.test(m[2])){const r=el.getBoundingClientRect();if(r.width>=48&&r.height>=48){let u;try{u=new URL(m[2],location.href).href;}catch{continue;}push(u,{kind:'image',el,bg:true,thumb:u,width:0,height:0,name:nameOf(u,'background'),type:typeOf(u)});}}}}
  for(const sel of ['meta[property="og:image"]','meta[name="twitter:image"]']){const u=document.querySelector(sel)?.content;if(u){try{const abs=new URL(u,location.href).href;push(abs,{kind:'image',meta:true,thumb:abs,width:0,height:0,name:LABELS.shareImage,type:typeOf(abs)});}catch{}}}

  const {h,root}=host('prism-media-grid','.scrim{position:fixed;inset:0;background:rgba(0,0,0,.28);pointer-events:auto;animation:in .18s ease-out}'+
   '@keyframes in{from{opacity:0}}@keyframes up{from{opacity:0;transform:translateY(10px) scale(.985)}}'+
   '.panel{position:fixed;inset:26px;border-radius:16px;display:flex;flex-direction:column;overflow:hidden;pointer-events:auto;animation:up .26s cubic-bezier(.2,.9,.25,1.05);'+GLASS+'}'+
   '.bar{display:flex;align-items:center;gap:10px;padding:14px 14px 12px 20px}.title{font-size:15px;font-weight:600}.count{color:rgba(255,255,255,.5);font-weight:500;margin-left:6px}'+
   '.seg{display:flex;padding:2px;border-radius:999px;background:rgba(255,255,255,.08);margin-left:10px}.seg button{all:unset;cursor:default;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:500;color:rgba(255,255,255,.72)}.seg button.on{background:rgba(255,255,255,.18);color:#fff}.seg button[hidden]{display:none}'+
   '.sp{flex:1}.text{all:unset;cursor:default;font-size:13px;color:#64b5ff;padding:6px 8px;border-radius:8px}.text:hover{background:rgba(255,255,255,.08)}'+
   '.save{all:unset;cursor:default;font-size:13px;font-weight:600;padding:7px 15px;border-radius:999px;background:#0a84ff;color:#fff;transition:opacity .15s}.save:disabled{opacity:.35}'+
   '.x{all:unset;cursor:default;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);font-size:15px;color:rgba(255,255,255,.8)}.x:hover{background:rgba(255,255,255,.18)}'+
   '.grid{flex:1;overflow:auto;padding:4px 20px 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));grid-auto-rows:max-content;gap:14px;align-content:start}'+
   '.cell{position:relative;cursor:default;border-radius:16px;padding:6px;transition:background .12s}.cell:hover{background:rgba(255,255,255,.06)}'+
   '.thumb{position:relative;aspect-ratio:1;border-radius:11px;overflow:hidden;display:grid;place-items:center;background:repeating-conic-gradient(rgba(255,255,255,.07) 0 25%,rgba(255,255,255,.02) 0 50%) 0 0/16px 16px;box-shadow:0 0 0 .5px rgba(255,255,255,.12) inset}'+
   '.thumb img,.thumb video,.thumb svg{max-width:100%;max-height:100%;object-fit:contain;display:block}.thumb .vec{width:78%;height:78%;display:grid;place-items:center}.thumb .vec svg{width:100%;height:100%}'+
   '.cell.on .thumb{box-shadow:0 0 0 3px #0a84ff}.tick{position:absolute;right:12px;top:12px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.35);box-shadow:0 0 0 1.5px rgba(255,255,255,.85) inset;opacity:0;transition:opacity .12s}'+
   '.cell:hover .tick,.cell.on .tick{opacity:1}.cell.on .tick{background:#0a84ff;box-shadow:none}.cell.on .tick::after{content:"";position:absolute;left:8px;top:4px;width:5px;height:10px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}'+
   '.meta{display:flex;justify-content:space-between;gap:6px;padding:7px 3px 1px;font-size:11px;color:rgba(255,255,255,.55);font-variant-numeric:tabular-nums}.meta b{font-weight:500;color:rgba(255,255,255,.85);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
   '.badge{position:absolute;left:12px;top:12px;padding:3px 7px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(0,0,0,.5);color:#fff}'+
   '.empty{grid-column:1/-1;text-align:center;padding:80px 0;color:rgba(255,255,255,.55);font-size:14px}');
  
  const scrim=make('div','scrim',root),panel=make('div','panel',root),bar=make('div','bar',panel);
  const title=make('div','title',bar,LABELS.title),count=make('span','count',title),seg=make('div','seg',bar);
  const filters=[['all',LABELS.all],['image',LABELS.images],['svg',LABELS.svg],['video',LABELS.videos]].map(([k,label])=>{const b=make('button','',seg,label);b.dataset.k=k;return b;});
  make('div','sp',bar);const all=make('button','text',bar,LABELS.selectAll),save=make('button','save',bar),close=make('button','x',bar,'✕');close.title=LABELS.close;
  const grid=make('div','grid',panel);let filter='all',last=-1;const chosen=new Set();
  const group=it=>it.kind==='svg'||it.kind==='svg-file'?'svg':it.kind;
  for(const b of filters)b.hidden=b.dataset.k!=='all'&&!items.some(it=>group(it)===b.dataset.k);
  const cells=items.map((it,i)=>{const cell=make('div','cell'),thumb=make('div','thumb',cell);make('div','tick',cell);
   if(it.kind==='svg'){const wrap=make('div','vec',thumb),clone=it.el.cloneNode(true);clone.removeAttribute('width');clone.removeAttribute('height');clone.style.cssText='';if(!clone.getAttribute('viewBox')&&it.width&&it.height)clone.setAttribute('viewBox',`0 0 ${it.width} ${it.height}`);clone.style.color=getComputedStyle(it.el).color;wrap.appendChild(clone);}
   else if(it.kind==='video'&&!it.thumb){const v=make('video','',thumb);v.muted=true;v.preload='metadata';v.src=it.src;}
   else if(it.thumb){const im=make('img','',thumb);im.decoding='async';im.loading='lazy';im.referrerPolicy='no-referrer-when-downgrade';im.src=it.thumb;im.onload=()=>{if(!it.width){it.width=im.naturalWidth;it.height=im.naturalHeight;meta();}};}
   if(it.kind==='video')make('span','badge',thumb,it.stream?LABELS.stream:LABELS.video);
   const m=make('div','meta',cell),name=make('b','',m,it.name),size=make('span','',m);
   const meta=()=>{size.textContent=[it.width&&it.height?it.width+'×'+it.height:'',it.type].filter(Boolean).join(' · ');};meta();name.title=it.name;
   cell.addEventListener('click',e=>{if(e.shiftKey&&last>=0){const [a,b]=[Math.min(last,i),Math.max(last,i)];for(let k=a;k<=b;k++)if(!cells[k].hidden){chosen.add(k);cells[k].classList.add('on');}}
    else{chosen.has(i)?chosen.delete(i):chosen.add(i);cell.classList.toggle('on',chosen.has(i));}last=i;update();});
   cell.addEventListener('dblclick',()=>{chosen.clear();chosen.add(i);finish();});
   grid.appendChild(cell);return cell;});
  if(!items.length)make('div','empty',grid,LABELS.empty);
  function update(){const visible=cells.filter(c=>!c.hidden).length;count.textContent=String(visible);save.textContent=chosen.size?LABELS.saveN.replace('{n}',chosen.size):LABELS.save;save.disabled=!chosen.size;
   all.textContent=visible&&[...cells.keys()].filter(k=>!cells[k].hidden).every(k=>chosen.has(k))?LABELS.selectNone:LABELS.selectAll;}
  function show(k){filter=k;for(const b of filters)b.classList.toggle('on',b.dataset.k===k);items.forEach((it,i)=>{cells[i].hidden=k!=='all'&&group(it)!==k;cells[i].style.display=cells[i].hidden?'none':'';});update();}
  for(const b of filters)b.addEventListener('click',()=>show(b.dataset.k));
  all.addEventListener('click',()=>{const vis=[...cells.keys()].filter(k=>!cells[k].hidden),every=vis.every(k=>chosen.has(k));for(const k of vis){every?chosen.delete(k):chosen.add(k);cells[k].classList.toggle('on',!every);}update();});
  // An SVG on the page as a file of its own: its color, sizes and the <symbol>s its <use>s point at come along.
  function svgMarkup(el){const c=el.cloneNode(true);c.setAttribute('xmlns','http://www.w3.org/2000/svg');const r=el.getBoundingClientRect();
   if(!c.getAttribute('viewBox'))c.setAttribute('viewBox',`0 0 ${Math.round(r.width)} ${Math.round(r.height)}`);if(!c.getAttribute('width'))c.setAttribute('width',String(Math.round(r.width)));if(!c.getAttribute('height'))c.setAttribute('height',String(Math.round(r.height)));
   const color=getComputedStyle(el).color;if(color)c.style.color=color;const defs=document.createElementNS('http://www.w3.org/2000/svg','defs');
   for(const use of c.querySelectorAll('use')){const ref=(use.getAttribute('href')||use.getAttribute('xlink:href')||'');if(!ref.startsWith('#'))continue;const target=document.getElementById(ref.slice(1));if(target&&!c.querySelector(ref.replace(/([^\w#-])/g,'\\$1')))defs.appendChild(target.cloneNode(true));}
   if(defs.childNodes.length)c.insertBefore(defs,c.firstChild);return new XMLSerializer().serializeToString(c);}
  async function inline(list){for(const c of list)if(c.url.startsWith('blob:')){try{const b=await (await fetch(c.url)).blob();c.url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b);});}catch{}}return list.filter(c=>!c.url.startsWith('blob:'));}
  async function finish(){if(!chosen.size)return;save.disabled=true;const out=[];
   for(const i of [...chosen].sort((a,b)=>a-b)){const it=items[i];
    if(it.kind==='svg')out.push({kind:'svg',markup:svgMarkup(it.el).slice(0,4e6),name:it.name});
    else if(it.kind==='video')out.push({kind:'video',src:/^https?:/i.test(it.src)?it.src:'',stream:it.stream,poster:it.thumb,name:it.name});
    else{const candidates=it.el&&!it.bg?sources(it.el):[{url:it.thumb,w:it.width||0}];out.push({kind:it.kind==='svg-file'?'svg-file':'image',candidates:await inline(candidates),width:it.width,height:it.height,name:it.name});}}
   stop({items:out,page:location.href,title:document.title});}
  save.addEventListener('click',finish);close.addEventListener('click',()=>stop(null));scrim.addEventListener('click',()=>stop(null));
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop(null);}else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();finish();}
   else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='a'){e.preventDefault();e.stopImmediatePropagation();all.click();}}
  const wheel=e=>{if(!e.composedPath().includes(h))e.preventDefault();};
  function stop(result){removeEventListener('keydown',key,true);removeEventListener('wheel',wheel,{capture:true});h.remove();delete window.__prismMedia;done(result||null);}
  addEventListener('keydown',key,true);addEventListener('wheel',wheel,{capture:true,passive:false});window.__prismMedia={stop:()=>stop(null)};show('all');
 });
}

// Mockup overlay: a picture laid over the live page (it scrolls with the page), with opacity, Difference blending, a
// layout grid, rulers and guides dragged out of the rulers. STATE carries everything between runs: {image:{b64,type,
// name}, opacity, x, y, scale, blend, locked, grid, rulers, guides:{x:[],y:[]}}. Drop an image file on the page to use
// it; "Choose…" answers {again:true, choose:true, state}; closing answers {closed:true, state}.
function mockupOverlay(LABELS,STATE,K){
 if(window.__prismMockup){window.__prismMockup.stop();return {stopped:true};}
 return new Promise(async done=>{
  const {make,host,GLASS,editable}=K;
  const st=Object.assign({opacity:.5,x:0,y:0,scale:1,blend:false,locked:false,grid:'off',rulers:true,guides:{x:[],y:[]}},STATE||{});st.guides={x:[...(st.guides?.x||[])],y:[...(st.guides?.y||[])]};
  // The picture: its own host, so Difference can blend it with the page underneath.
  const art=host('prism-mockup','canvas{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}');
  const canvas=make('canvas','',art.root);let image=null;
  const ui=host('prism-mockup-ui','.ruler{position:fixed;background:rgba(246,246,248,.86);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);pointer-events:auto}'+
   '.ruler.top{left:0;right:0;top:0;height:20px;box-shadow:0 .5px 0 rgba(0,0,0,.18);cursor:row-resize}.ruler.left{top:0;bottom:0;left:0;width:20px;box-shadow:.5px 0 0 rgba(0,0,0,.18);cursor:col-resize}'+
   '.ruler canvas{position:absolute;inset:0;width:100%;height:100%}.corner{position:fixed;left:0;top:0;width:20px;height:20px;background:rgba(236,236,240,.96);z-index:2;pointer-events:auto;font:600 8px/20px -apple-system,system-ui,sans-serif;text-align:center;color:#8e8e93}'+
   '.guide{position:fixed;pointer-events:auto;z-index:1}.guide.h{left:0;right:0;height:9px;margin-top:-4px;cursor:row-resize}.guide.v{top:0;bottom:0;width:9px;margin-left:-4px;cursor:col-resize}'+
   '.guide::after{content:"";position:absolute;background:#ff2d92}.guide.h::after{left:0;right:0;top:4px;height:1px}.guide.v::after{top:0;bottom:0;left:4px;width:1px}'+
   '.guide b{position:absolute;font:600 10px/1 ui-monospace,"SF Mono",Menlo,monospace;background:#ff2d92;color:#fff;padding:2px 4px;border-radius:4px}.guide.h b{left:24px;top:-9px}.guide.v b{top:24px;left:-12px}'+
   '.grid{position:fixed;inset:0;display:flex;justify-content:center;pointer-events:none}.grid.cols{gap:var(--g)}.grid .col{flex:1;background:rgba(255,59,48,.09);box-shadow:-.5px 0 0 rgba(255,59,48,.28) inset,.5px 0 0 rgba(255,59,48,.28) inset}'+
   '.rows{position:fixed;inset:0;pointer-events:none;background-image:linear-gradient(to bottom,rgba(10,132,255,.16) 1px,transparent 1px);background-size:100% 8px}'+
   '.bar{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:6px;border-radius:999px;pointer-events:auto;'+GLASS+'}'+
   '.bar button{all:unset;cursor:default;height:30px;min-width:30px;padding:0 11px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;font-weight:500;color:rgba(255,255,255,.86);white-space:nowrap}'+
   '.bar button:hover{background:rgba(255,255,255,.1)}.bar button.on{background:rgba(255,255,255,.2);color:#fff}.bar button.primary{background:#0a84ff;color:#fff}.bar .x{padding:0;width:30px}'+
   '.bar .name{max-width:160px;overflow:hidden;text-overflow:ellipsis}.sep{width:1px;height:18px;background:rgba(255,255,255,.16);margin:0 3px}'+
   '.op{display:flex;align-items:center;gap:8px;padding:0 8px;font-size:12px;color:rgba(255,255,255,.7);font-variant-numeric:tabular-nums}.op input{-webkit-appearance:none;appearance:none;width:96px;height:4px;border-radius:2px;background:rgba(255,255,255,.22);outline:none}'+
   '.op input::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}.op span{width:34px;text-align:right}'+
   '.pos{position:fixed;font:600 10px/1 ui-monospace,"SF Mono",Menlo,monospace;padding:4px 6px;border-radius:6px;background:rgba(0,0,0,.72);color:#fff;pointer-events:none;opacity:0;transition:opacity .1s}'+
   '.drop{position:fixed;inset:12px;border-radius:22px;border:2px dashed rgba(10,132,255,.9);background:rgba(10,132,255,.08);display:none;place-items:center;font:600 15px -apple-system,system-ui,sans-serif;color:#0a84ff;pointer-events:none}.drop.on{display:grid}');
  const R=ui.root;
  const gridEl=make('div','grid cols',R),rowsEl=make('div','rows',R);rowsEl.style.display='none';
  const guidesEl=make('div','',R),top=make('div','ruler top',R),left=make('div','ruler left',R),corner=make('div','corner',R,'px');
  const topC=make('canvas','',top),leftC=make('canvas','',left),pos=make('div','pos',R),drop=make('div','drop',R,LABELS.drop);
  const bar=make('div','bar',R);
  const choose=make('button','',bar),nameEl=make('span','name',choose);const op=make('label','op',bar),slider=make('input','',op),opText=make('span','',op);slider.type='range';slider.min='0';slider.max='100';
  make('div','sep',bar);const blendB=make('button','',bar,LABELS.difference),lockB=make('button','',bar,LABELS.lock),x2B=make('button','',bar,'@2x');
  make('div','sep',bar);const gridB=make('button','',bar,LABELS.grid),rulerB=make('button','',bar,LABELS.rulers),closeB=make('button','x',bar,'✕');closeB.title=LABELS.close;
  const decode=async(bytes,type)=>createImageBitmap(new Blob([bytes],{type:type||'image/png'}));
  async function setImage(bmp,name){image=bmp;canvas.width=bmp.width;canvas.height=bmp.height;canvas.getContext('2d').drawImage(bmp,0,0);st.name=name||st.name||'';
   if(STATE?.scale==null&&!st.scaleSet){st.scale=bmp.width>=innerWidth*1.75?.5:1;}render();}
  if(st.image?.b64){try{const bin=atob(st.image.b64),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);await setImage(await decode(bytes,st.image.type),st.image.name);}catch{}}
  delete st.image;
  // Rulers and guides use page coordinates (the same numbers as the design file when the page is at 100%).
  function rulers(){const dpr=devicePixelRatio||1,sx=scrollX,sy=scrollY;
   for(const [cv,horizontal] of [[topC,true],[leftC,false]]){const w=horizontal?innerWidth:20,hh=horizontal?20:innerHeight;cv.width=w*dpr;cv.height=hh*dpr;const c=cv.getContext('2d');c.scale(dpr,dpr);c.clearRect(0,0,w,hh);
    c.strokeStyle='rgba(60,60,67,.5)';c.fillStyle='rgba(60,60,67,.8)';c.font='9px -apple-system,system-ui,sans-serif';c.lineWidth=1;const len=horizontal?w:hh,off=horizontal?sx:sy;c.beginPath();
    for(let v=Math.floor(off/10)*10;v<off+len;v+=10){const p=Math.round(v-off)+.5;if(p<20)continue;const t=v%100===0?20:v%50===0?9:5;if(horizontal){c.moveTo(p,20);c.lineTo(p,20-t);}else{c.moveTo(20,p);c.lineTo(20-t,p);}
     if(v%100===0){if(horizontal)c.fillText(String(v),p+3,9);else{c.save();c.translate(9,p+3);c.rotate(-Math.PI/2);c.textAlign='right';c.fillText(String(v),0,0);c.restore();}}}c.stroke();}}
  function drawGuides(){guidesEl.replaceChildren();for(const axis of ['x','y'])st.guides[axis].forEach((v,i)=>{const g=make('div','guide '+(axis==='y'?'h':'v'),guidesEl);make('b','',g,String(Math.round(v)));
   if(axis==='y')g.style.top=v-scrollY+'px';else g.style.left=v-scrollX+'px';g.addEventListener('pointerdown',e=>drag(e,axis,i));});}
  function drag(e,axis,index){e.preventDefault();e.stopPropagation();const list=st.guides[axis];if(index<0){list.push(0);index=list.length-1;}
   const move=ev=>{list[index]=axis==='y'?ev.clientY+scrollY:ev.clientX+scrollX;drawGuides();},up=ev=>{removeEventListener('pointermove',move,true);removeEventListener('pointerup',up,true);
    if((axis==='y'?ev.clientY:ev.clientX)<22)list.splice(index,1);drawGuides();};
   addEventListener('pointermove',move,true);addEventListener('pointerup',up,true);move(e);}
  top.addEventListener('pointerdown',e=>drag(e,'y',-1));left.addEventListener('pointerdown',e=>drag(e,'x',-1));
  function layoutGrid(){const cols=st.grid==='cols'||st.grid==='both';gridEl.style.display=cols?'flex':'none';rowsEl.style.display=st.grid==='rows'||st.grid==='both'?'block':'none';
   if(cols){const w=Math.min(1200,innerWidth-48),g=innerWidth<700?16:24,n=innerWidth<700?4:12;gridEl.style.setProperty('--g',g+'px');gridEl.style.padding=`0 ${(innerWidth-w)/2}px`;if(gridEl.childNodes.length!==n){gridEl.replaceChildren();for(let i=0;i<n;i++)make('div','col',gridEl);}}
   if(st.grid!=='off')rowsEl.style.backgroundPosition=`0 ${-scrollY%8}px`;}
  function render(){art.h.style.setProperty('mix-blend-mode',st.blend?'difference':'normal','important');art.h.style.setProperty('opacity',String(image?st.opacity:0),'important');
   canvas.style.transform=`translate(${st.x-scrollX}px,${st.y-scrollY}px) scale(${st.scale})`;canvas.style.pointerEvents=st.locked||!image?'none':'auto';canvas.style.cursor=st.locked?'':'move';
   slider.value=String(Math.round(st.opacity*100));opText.textContent=Math.round(st.opacity*100)+'%';op.style.display=image?'':'none';
   blendB.classList.toggle('on',!!st.blend);lockB.classList.toggle('on',!!st.locked);x2B.classList.toggle('on',st.scale===.5);for(const b of [blendB,lockB,x2B])b.style.display=image?'':'none';
   gridB.classList.toggle('on',st.grid!=='off');gridB.textContent=st.grid==='off'?LABELS.grid:LABELS['grid_'+st.grid];rulerB.classList.toggle('on',!!st.rulers);
   choose.className=image?'':'primary';nameEl.textContent=image?(st.name||LABELS.image):LABELS.choose;choose.title=image?LABELS.chooseOther:'';
   for(const el of [top,left,corner])el.style.display=st.rulers?'':'none';guidesEl.style.display=st.rulers?'':'none';if(st.rulers){rulers();drawGuides();}layoutGrid();}
  let raf=0;const later=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;render();});};
  slider.addEventListener('input',()=>{st.opacity=Number(slider.value)/100;render();});
  blendB.onclick=()=>{st.blend=!st.blend;render();};lockB.onclick=()=>{st.locked=!st.locked;render();};x2B.onclick=()=>{st.scale=st.scale===.5?1:.5;st.scaleSet=true;render();};
  const order=['off','cols','rows','both'];gridB.onclick=()=>{st.grid=order[(order.indexOf(st.grid)+1)%order.length];render();};rulerB.onclick=()=>{st.rulers=!st.rulers;render();};
  choose.onclick=()=>stop({again:true,choose:true,state:snapshot()});closeB.onclick=()=>stop({closed:true,state:snapshot()});
  canvas.addEventListener('pointerdown',e=>{if(st.locked)return;e.preventDefault();const sx=e.clientX-st.x,sy=e.clientY-st.y;
   const move=ev=>{st.x=Math.round(ev.clientX-sx);st.y=Math.round(ev.clientY-sy);render();showPos(ev);},up=()=>{removeEventListener('pointermove',move,true);removeEventListener('pointerup',up,true);pos.style.opacity='0';};
   addEventListener('pointermove',move,true);addEventListener('pointerup',up,true);});
  function showPos(e){pos.textContent=`x ${st.x}  y ${st.y}`;pos.style.left=e.clientX+14+'px';pos.style.top=e.clientY+14+'px';pos.style.opacity='1';}
  const pointer=e=>{if(!st.rulers)return;corner.textContent=Math.round(e.clientX+scrollX)+'';corner.title=`${Math.round(e.clientX+scrollX)}, ${Math.round(e.clientY+scrollY)}`;};
  function key(e){if(editable(e.target))return;
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop({closed:true,state:snapshot()});return;}
   if(!image||e.metaKey||e.ctrlKey)return;
   if(/^[0-9]$/.test(e.key)){st.opacity=e.key==='0'?1:Number(e.key)/10;render();e.preventDefault();e.stopImmediatePropagation();return;}
   if(!st.locked&&/^Arrow/.test(e.key)){const s=e.shiftKey?10:1;if(e.key==='ArrowLeft')st.x-=s;if(e.key==='ArrowRight')st.x+=s;if(e.key==='ArrowUp')st.y-=s;if(e.key==='ArrowDown')st.y+=s;render();e.preventDefault();e.stopImmediatePropagation();}}
  const isImageDrag=e=>[...(e.dataTransfer?.items||[])].some(i=>i.kind==='file'&&/^image\//.test(i.type));
  const over=e=>{if(!isImageDrag(e))return;e.preventDefault();e.stopImmediatePropagation();drop.classList.add('on');},leave=e=>{if(!e.relatedTarget)drop.classList.remove('on');};
  const dropped=async e=>{const f=[...(e.dataTransfer?.files||[])].find(f=>/^image\//.test(f.type));drop.classList.remove('on');if(!f)return;e.preventDefault();e.stopImmediatePropagation();
   try{st.scaleSet=false;delete STATE?.scale;await setImage(await createImageBitmap(f),f.name.replace(/\.[a-z0-9]+$/i,''));st.x=0;st.y=0;st.scale=image.width>=innerWidth*1.75?.5:1;render();}catch{}};
  const snapshot=()=>({opacity:st.opacity,x:st.x,y:st.y,scale:st.scale,blend:st.blend,locked:st.locked,grid:st.grid,rulers:st.rulers,guides:st.guides,name:st.name});
  function stop(result){for(const [t,f] of [['scroll',later],['resize',later],['keydown',key],['pointermove',pointer],['dragover',over],['dragleave',leave],['drop',dropped]])removeEventListener(t,f,true);
   if(raf)cancelAnimationFrame(raf);art.h.remove();ui.h.remove();image?.close?.();delete window.__prismMockup;done(result||null);}
  for(const [t,f] of [['scroll',later],['resize',later],['keydown',key],['pointermove',pointer],['dragover',over],['dragleave',leave],['drop',dropped]])addEventListener(t,f,true);
  window.__prismMockup={stop:()=>stop({closed:true,state:snapshot()})};render();
 });
}

// Where a right-click landed: the picture there and its box, for "Colors from Image" when the file itself can't be
// read (a format Prism can't decode, a blob that's gone) and the visible picture is captured instead.
function imageBox(X,Y){for(const el of document.elementsFromPoint(X,Y)){if(el instanceof HTMLImageElement||el instanceof HTMLVideoElement||el instanceof HTMLCanvasElement||el instanceof SVGSVGElement){const r=el.getBoundingClientRect();return {x:Math.max(0,r.left),y:Math.max(0,r.top),width:Math.min(innerWidth,r.right)-Math.max(0,r.left),height:Math.min(innerHeight,r.bottom)-Math.max(0,r.top)};}}return null;}

// Code for executeJavaScriptInIsolatedWorld: the tool called with its arguments, plus the shared helpers.
function script(fn,...args){let body=String(fn);if(fn===mediaGrid)body=body.replace('/*SOURCES*/',SOURCES);
 return `(${body})(${args.map(a=>JSON.stringify(a===undefined?null:a)).join(',')}${fn===pageStyles||fn===imageBox?'':`,(${kit})()`})`;}
const STOP=`(()=>{let n=0;for(const k of ['__prismColor','__prismFonts','__prismMedia','__prismMockup'])if(window[k]){window[k].stop();n++;}return n;})()`;
module.exports={WORLD,kit,colorPicker,fontInspector,pageStyles,mediaGrid,mockupOverlay,imageBox,script,STOP};
