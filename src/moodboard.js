// Board window (0.70, moodboard.cjs; grid, Everything and vibes since 0.71 in board-grid.js). Each board shows as a
// calm grid or as a free canvas: drop pictures, links, colours and notes, move them, size them, and keep the References
// drawer beside it. Everything is drawn here; the browser keeps the board on disk, brings
// pictures into References with their credit, and saves exports. Commands go out through surface-preload.cjs only.
(()=>{
const $=id=>document.getElementById(id),root=document.documentElement;
const canvas=$('mb-canvas'),world=$('mb-world'),guides=$('mb-guides'),marquee=$('mb-marquee');
let look={language:'en'},board=null,boards=[],items=[],view={x:0,y:0,zoom:1},shareOn=false,shape='grid',inspoOn=false,grid=null,lastSize={w:1100,h:700};
const sel=new Set(),nodes=new Map(),imgs=new Map(),refs=new Map(),asked=new Set();
const t=k=>globalThis.PrismLanguages?PrismLanguages.translate(look.language||'en',k):k;
const fmt=(k,v)=>t(k).replace(/\{(\w+)\}/g,(_,n)=>v[n]);
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
const NOTE_TINTS=['#fff4b8','#ffd9d0','#d9f2dc','#d6e8ff','#eadcff','#f2f2f2'];
for(const [id,name] of [['mb-add','plus'],['mb-arrange','sort'],['mb-refs','image'],['mb-export','external'],['mb-switch-chev','chevron'],['mb-search-icon','search'],['mb-back','back'],['mb-reveal','folder'],['mb-open-source','globe'],['mb-remove','trash'],['mb-copy-icon','copy'],['mb-copy-more','chevron'],['mb-gsearch-icon','search'],['mb-vibe','sparkles'],['mb-to-grid','masonry'],['mb-to-canvas','freeform'],['mb-light-prev','back'],['mb-light-next','forward'],['mb-light-close','close']])$(id).append(icon(name));

// ---- view: board coordinates ↔ canvas pixels ----
const size=()=>{if(canvas.clientWidth)lastSize={w:canvas.clientWidth,h:canvas.clientHeight};return lastSize;};
const toBoard=(px,py)=>{const r=canvas.getBoundingClientRect();return {x:view.x+(px-r.left)/view.zoom,y:view.y+(py-r.top)/view.zoom};};
function applyView(){world.style.transform=`translate(${(-view.x*view.zoom).toFixed(2)}px,${(-view.y*view.zoom).toFixed(2)}px) scale(${view.zoom})`;world.style.setProperty('--z',view.zoom);
 const g=24*view.zoom;canvas.style.setProperty('--grid',g+'px');canvas.style.setProperty('--gx',(-view.x*view.zoom%g)+'px');canvas.style.setProperty('--gy',(-view.y*view.zoom%g)+'px');
 $('mb-zoom').textContent=Math.round(view.zoom*100)+'%';}
function zoomAt(z,px,py){const r=canvas.getBoundingClientRect();const before=toBoard(px??r.left+r.width/2,py??r.top+r.height/2);view.zoom=Math.max(.1,Math.min(4,z));
 view.x=before.x-((px??r.left+r.width/2)-r.left)/view.zoom;view.y=before.y-((py??r.top+r.height/2)-r.top)/view.zoom;applyView();changed(false);}
function bounds(list=items){if(!list.length)return null;let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const i of list){a=Math.min(a,i.x);b=Math.min(b,i.y);c=Math.max(c,i.x+i.w);d=Math.max(d,i.y+i.h);}return {x:a,y:b,w:c-a,h:d-b};}
function fit(animate=true){const b=bounds(),{w,h}=size();if(!b){view={x:-w/2,y:-h/2,zoom:1};applyView();return;}
 const z=Math.max(.1,Math.min(1.25,(w-96)/b.w,(h-96)/b.h));const to={zoom:z,x:b.x+b.w/2-w/2/z,y:b.y+b.h/2-h/2/z};
 if(!animate||root.dataset.motion==='reduced'){Object.assign(view,to);applyView();changed(false);return;}
 const from={...view},start=performance.now();const step=now=>{const k=Math.min(1,(now-start)/260),e=1-Math.pow(1-k,3);for(const p of ['x','y','zoom'])view[p]=from[p]+(to[p]-from[p])*e;applyView();if(k<1)requestAnimationFrame(step);else changed(false);};requestAnimationFrame(step);}

// ---- cards ----
function hostOf(u){try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}}
function build(i){const el=document.createElement('div');el.className='mb-item mb-'+i.kind;el.dataset.id=i.id;
 if(i.kind==='image'){const im=imgs.get(i.ref);if(im?.src){const img=document.createElement('img');img.src=im.src;img.alt=refs.get(i.ref)?.alt||'';img.draggable=false;el.append(img);}else el.append(Object.assign(document.createElement('div'),{className:'mb-ph'}));}
 else if(i.kind==='link'){const host=hostOf(i.url);let ic;if(i.icon){ic=document.createElement('img');ic.src=i.icon;ic.alt='';}else{ic=document.createElement('span');ic.className='mb-favicon';ic.append(icon('globe'));}
  const d=document.createElement('div');d.append(Object.assign(document.createElement('b'),{textContent:i.title||host}),Object.assign(document.createElement('span'),{textContent:host}));el.append(ic,d);}
 else if(i.kind==='color'){const sw=document.createElement('i');sw.style.background=i.hex;el.append(sw,Object.assign(document.createElement('span'),{textContent:i.hex.toUpperCase()+(i.name?' · '+i.name:'')}));}
 else if(i.kind==='palette')for(const c of i.colors){const sw=document.createElement('i');sw.style.background=c;sw.append(Object.assign(document.createElement('span'),{textContent:c.toUpperCase()}));el.append(sw);}
 else if(i.kind==='font'){const f=i.font||{};const p=document.createElement('p');p.textContent=f.sample||'Aa Bb Cc';p.style.fontFamily=JSON.stringify(f.family||'serif')+',serif';p.style.fontWeight=f.weight||400;p.style.fontSize=Math.max(14,Math.min(64,f.size||32))+'px';
  el.append(p,Object.assign(document.createElement('span'),{textContent:[f.family,f.weight,f.size&&f.size+' px'].filter(Boolean).join(' · ')}));}
 else if(i.kind==='note'){el.textContent=i.text||'';el.dataset.placeholder=t('Write a note');if(i.tint)el.style.setProperty('--tint',i.tint);}
 el.append(Object.assign(document.createElement('div'),{className:'mb-handle'}));return el;}
function place(el,i){el.style.left=i.x+'px';el.style.top=i.y+'px';el.style.width=i.w+'px';el.style.height=i.h+'px';el.style.zIndex=i.z;el.classList.toggle('sel',sel.has(i.id));el.classList.toggle('solo',sel.size===1&&sel.has(i.id));}
// Brings the cards on screen in line with items: new ones are built, changed ones moved, gone ones removed.
function render(fresh=new Set()){const ids=new Set(items.map(i=>i.id));for(const [id,el] of nodes)if(!ids.has(id)){el.remove();nodes.delete(id);}
 for(const i of items){let el=nodes.get(i.id);const key=JSON.stringify([i.kind,i.ref,i.url,i.title,i.hex,i.colors,i.font,i.tint,i.kind==='note'&&!el?.isContentEditable?i.text:0,i.kind==='image'&&!!imgs.get(i.ref)?.src]);
  if(!el||el.dataset.key!==key){if(el?.isContentEditable)continue;const next=build(i);next.dataset.key=key;if(el)el.replaceWith(next);else world.append(next);el=next;nodes.set(i.id,el);if(fresh.has(i.id)){el.classList.add('entering');el.addEventListener('animationend',()=>el.classList.remove('entering'),{once:true});}}
  place(el,i);}
 $('mb-empty').hidden=items.length>0;$('mb-count').textContent=items.length?fmt(items.length===1?'1 item':'{n} items',{n:items.length}):'';}
const byId=id=>items.find(i=>i.id===id);
const topZ=()=>items.reduce((m,i)=>Math.max(m,i.z),0);

// ---- undo, saving ----
let past=[],future=[];
function snapshot(){past.push(JSON.stringify(items));if(past.length>80)past.shift();future=[];}
function undo(){if(!past.length)return;future.push(JSON.stringify(items));items=JSON.parse(past.pop());sel.clear();render();changed();}
function redo(){if(!future.length)return;past.push(JSON.stringify(items));items=JSON.parse(future.pop());sel.clear();render();changed();}
let saveTimer=0;
let arrivedRev=0;
function pendingSave(){if(!saveTimer)return;clearTimeout(saveTimer);saveTimer=0;const {w,h}=size();return {id:board.id,rev:arrivedRev,items,view:{...view,w,h}};}
function flush(){if(document.activeElement?.isContentEditable)document.activeElement.blur();endDrag();const v=pendingSave();if(v)surface.send('save',v);}
function changed(content=true){if(!board)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>surface.send('save',pendingSave()),content?300:700);if(content&&grid?.isOpen())gridSoon();}
let gridTimer=0;const gridSoon=()=>{clearTimeout(gridTimer);gridTimer=setTimeout(()=>grid.refresh(),60);};
// A free spot for a card added while the canvas isn't showing (from the grid): the middle of the last view, then
// outwards until nothing overlaps (like moodboard.cjs placeNew).
function freeSpot(w,h){const {w:W,h:H}=size(),cx=view.x+W/2/view.zoom,cy=view.y+H/2/view.zoom,gap=16,step=40;const hits=(x,y)=>items.some(i=>x<i.x+i.w+gap&&x+w+gap>i.x&&y<i.y+i.h+gap&&y+h+gap>i.y);
 for(let r=0;r<40;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const x=Math.round(cx-w/2+dx*step),y=Math.round(cy-h/2+dy*step);if(!hits(x,y))return {x,y};}return {x:Math.round(cx-w/2),y:Math.round(cy-h/2)};}
function add(list,{at=null,select=true}={}){if(!list.length)return;snapshot();const fresh=new Set();let z=topZ();
 const {w,h}=size(),c=at||{x:view.x+w/2/view.zoom,y:view.y+h/2/view.zoom};let dx=0;
 for(const raw of list){const i={id:uid(),z:++z,at:Date.now(),...raw};if(!Number.isFinite(i.x)){if(canvas.hidden&&!at){const p=freeSpot(i.w,i.h);i.x=p.x;i.y=p.y;}else{i.x=Math.round(c.x-i.w/2+dx);i.y=Math.round(c.y-i.h/2+dx);dx+=24;}}items.push(i);fresh.add(i.id);}
 if(select){sel.clear();for(const id of fresh)sel.add(id);}render(fresh);changed();images();}
function sizeFor(kind,extra={}){if(kind==='image'){const w=+extra.width||0,h=+extra.height||0;if(w>0&&h>0){const s=Math.min(320/w,320/h,1.5);return {w:Math.max(80,Math.round(w*s)),h:Math.max(60,Math.round(h*s))};}return {w:280,h:210};}
 return {link:{w:260,h:88},color:{w:132,h:168},palette:{w:Math.min(560,64*Math.max(2,(extra.colors||[]).length)),h:132},font:{w:320,h:150},note:{w:220,h:150}}[kind];}

// ---- pictures: previews, and the colour/shape hints made here when the Mac's Vision helper isn't there ----
async function images(full=false){const want=[...new Set(items.filter(i=>i.kind==='image').map(i=>i.ref))].filter(id=>!imgs.has(id)&&!asked.has(id));if(!want.length)return;want.forEach(id=>asked.add(id));
 for(let k=0;k<want.length;k+=40){const got=await surface.ask('images',{ids:want.slice(k,k+40),full})||{};for(const [id,v] of Object.entries(got)){imgs.set(id,v);if(v.src&&(v.needsThumb||v.needsAnalysis))digest(id,v);}render();}}
function loadImage(src){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=src;});}
async function digest(id,v){let im;try{im=await loadImage(v.src);}catch{return;}const W=im.naturalWidth||v.width||0,H=im.naturalHeight||v.height||0;
 if(v.needsThumb&&W&&H){const s=Math.min(1,640/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*s));c.height=Math.max(1,Math.round(H*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));if(blob)surface.ask('thumb',{id},new Uint8Array(await blob.arrayBuffer()));}
 if(v.needsAnalysis){const a=analyse(im);surface.ask('analysis',{id,...a,width:W,height:H});}}
// Main colours (up to five, with their share), a 15-bin hue/lightness histogram and a 64-bit difference hash.
function analyse(im){const N=48,c=document.createElement('canvas');c.width=N;c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,N,N);const d=x.getImageData(0,0,N,N).data;
 const buckets=new Map(),hist=new Array(15).fill(0);let n=0;
 for(let p=0;p<d.length;p+=4){if(d[p+3]<128)continue;const r=d[p],g=d[p+1],b=d[p+2];n++;const k=(r>>4)<<8|(g>>4)<<4|(b>>4);const e=buckets.get(k)||[0,0,0,0];e[0]+=r;e[1]+=g;e[2]+=b;e[3]++;buckets.set(k,e);
  const max=Math.max(r,g,b)/255,min=Math.min(r,g,b)/255,l=(max+min)/2,s=max===min?0:(max-min)/(1-Math.abs(2*l-1));
  if(s<.2||l<.08||l>.95)hist[12+(l<.33?0:l<.7?1:2)]++;else{let h;const R=r/255,G=g/255,B=b/255,dd=max-min;h=max===R?((G-B)/dd)%6:max===G?(B-R)/dd+2:(R-G)/dd+4;h=(h*60+360)%360;hist[Math.floor(h/30)]++;}}
 const groups=[];for(const e of [...buckets.values()].sort((a,b)=>b[3]-a[3])){const col=[e[0]/e[3],e[1]/e[3],e[2]/e[3]];const g=groups.find(q=>Math.hypot(q.c[0]-col[0],q.c[1]-col[1],q.c[2]-col[2])<42);
  if(g){const t2=g.n+e[3];g.c=g.c.map((v,i)=>(v*g.n+col[i]*e[3])/t2);g.n=t2;}else groups.push({c:col,n:e[3]});}
 const colors=groups.sort((a,b)=>b.n-a.n).slice(0,5).map(q=>({hex:'#'+q.c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),w:+(q.n/(n||1)).toFixed(3)}));
 const h=document.createElement('canvas');h.width=9;h.height=8;const hx=h.getContext('2d',{willReadFrequently:true});hx.drawImage(im,0,0,9,8);const g=hx.getImageData(0,0,9,8).data;let bits='';
 for(let y=0;y<8;y++)for(let xx=0;xx<8;xx++){const a=(y*9+xx)*4,b=a+4;bits+=(g[a]*.3+g[a+1]*.59+g[a+2]*.11)<(g[b]*.3+g[b+1]*.59+g[b+2]*.11)?'1':'0';}
 let hash='';for(let k=0;k<64;k+=4)hash+=parseInt(bits.slice(k,k+4),2).toString(16);
 return {colors,fp:{hist:hist.map(v=>+(v/(n||1)).toFixed(4)),hash}};}

// ---- pointer: select, move (with snapping), resize, marquee, pan ----
let drag=null,spaceDown=false,lastUndoKey=-1e9;
const editing=()=>{const a=document.activeElement;return a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));};
canvas.addEventListener('pointerdown',e=>{closeMenu();if(e.button===2)return;const el=e.target.closest('.mb-item');
 if(e.button===1||spaceDown){drag={kind:'pan',sx:e.clientX,sy:e.clientY,vx:view.x,vy:view.y};canvas.classList.add('panning');canvas.setPointerCapture(e.pointerId);return;}
 if(el?.isContentEditable)return;canvas.focus({preventScroll:true});
 if(el){const id=el.dataset.id;if(e.shiftKey||e.metaKey){if(sel.has(id))sel.delete(id);else sel.add(id);}else if(!sel.has(id)){sel.clear();sel.add(id);}
  const i=byId(id);if(!i)return;
  if(e.target.classList.contains('mb-handle')){drag={kind:'resize',id,sx:e.clientX,sy:e.clientY,w:i.w,h:i.h,ratio:i.w/i.h,lock:i.kind==='image'||i.kind==='color',moved:false};}
  else drag={kind:'move',sx:e.clientX,sy:e.clientY,start:[...sel].map(s=>({id:s,x:byId(s)?.x,y:byId(s)?.y})).filter(s=>Number.isFinite(s.x)),moved:false};
  canvas.setPointerCapture(e.pointerId);render();return;}
 if(!e.shiftKey)sel.clear();const p=toBoard(e.clientX,e.clientY);drag={kind:'marquee',x:p.x,y:p.y,sx:e.clientX,sy:e.clientY,keep:new Set(sel)};canvas.setPointerCapture(e.pointerId);render();});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=(e.clientX-drag.sx)/view.zoom,dy=(e.clientY-drag.sy)/view.zoom;
 if(drag.kind==='pan'){view.x=drag.vx-(e.clientX-drag.sx)/view.zoom;view.y=drag.vy-(e.clientY-drag.sy)/view.zoom;applyView();return;}
 if(drag.kind==='move'){if(!drag.moved){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<3)return;snapshot();drag.moved=true;for(const s of drag.start)nodes.get(s.id)?.classList.add('drag');}
  const moving=drag.start.map(s=>byId(s.id)).filter(Boolean);const b0=bounds(drag.start.map(s=>({...byId(s.id),x:s.x,y:s.y})));
  const snap=e.altKey?{dx:0,dy:0,lines:[]}:snapFor({x:b0.x+dx,y:b0.y+dy,w:b0.w,h:b0.h},new Set(drag.start.map(s=>s.id)));
  for(const s of drag.start){const i=byId(s.id);if(i){i.x=Math.round(s.x+dx+snap.dx);i.y=Math.round(s.y+dy+snap.dy);}}drawGuides(snap.lines);for(const i of moving)place(nodes.get(i.id),i);return;}
 if(drag.kind==='resize'){const i=byId(drag.id);if(!i)return;if(!drag.moved){snapshot();drag.moved=true;}let w=Math.max(40,drag.w+dx),h=Math.max(30,drag.h+dy);
  if(drag.lock!==e.shiftKey){if(Math.abs(dx)>Math.abs(dy))h=w/drag.ratio;else w=h*drag.ratio;}i.w=Math.round(w);i.h=Math.round(h);place(nodes.get(i.id),i);return;}
 if(drag.kind==='marquee'){const p=toBoard(e.clientX,e.clientY),x=Math.min(p.x,drag.x),y=Math.min(p.y,drag.y),w=Math.abs(p.x-drag.x),h=Math.abs(p.y-drag.y);
  const r=canvas.getBoundingClientRect();Object.assign(marquee.style,{left:((x-view.x)*view.zoom)+'px',top:((y-view.y)*view.zoom)+'px',width:(w*view.zoom)+'px',height:(h*view.zoom)+'px'});marquee.hidden=Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<4;void r;
  sel.clear();for(const id of drag.keep)sel.add(id);for(const i of items)if(i.x<x+w&&i.x+i.w>x&&i.y<y+h&&i.y+i.h>y)sel.add(i.id);for(const i of items)place(nodes.get(i.id),i);}});
function endDrag(){if(!drag)return;if(drag.kind==='pan'){canvas.classList.remove('panning');changed(false);}
 if((drag.kind==='move'||drag.kind==='resize')&&drag.moved){for(const el of nodes.values())el.classList.remove('drag');changed();}
 marquee.hidden=true;drawGuides([]);drag=null;render();}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
// Edges and centres of the other cards the moving group lines up with (within 6 screen pixels).
function snapFor(b,skip){const th=6/view.zoom;let bx=null,by=null;const lines=[];
 const xs=[[b.x,0],[b.x+b.w/2,b.w/2],[b.x+b.w,b.w]],ys=[[b.y,0],[b.y+b.h/2,b.h/2],[b.y+b.h,b.h]];
 for(const i of items){if(skip.has(i.id))continue;for(const tx of [i.x,i.x+i.w/2,i.x+i.w])for(const [v] of xs){const d=tx-v;if(Math.abs(d)<=th&&(bx===null||Math.abs(d)<Math.abs(bx.d)))bx={d,at:tx,i};}
  for(const ty of [i.y,i.y+i.h/2,i.y+i.h])for(const [v] of ys){const d=ty-v;if(Math.abs(d)<=th&&(by===null||Math.abs(d)<Math.abs(by.d)))by={d,at:ty,i};}}
 if(bx)lines.push({v:true,at:bx.at,a:Math.min(b.y,bx.i.y),b:Math.max(b.y+b.h,bx.i.y+bx.i.h)});if(by)lines.push({v:false,at:by.at,a:Math.min(b.x,by.i.x),b:Math.max(b.x+b.w,by.i.x+by.i.w)});
 return {dx:bx?bx.d:0,dy:by?by.d:0,lines};}
function drawGuides(lines){guides.replaceChildren(...lines.map(l=>{const g=document.createElement('i');if(l.v)Object.assign(g.style,{left:((l.at-view.x)*view.zoom)+'px',top:((l.a-view.y)*view.zoom)+'px',width:'1px',height:((l.b-l.a)*view.zoom)+'px'});else Object.assign(g.style,{top:((l.at-view.y)*view.zoom)+'px',left:((l.a-view.x)*view.zoom)+'px',height:'1px',width:((l.b-l.a)*view.zoom)+'px'});return g;}));}
// Two fingers pan; pinch (or ⌘/Ctrl + scroll) zooms around the pointer.
canvas.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey)zoomAt(view.zoom*Math.exp(-e.deltaY*(e.ctrlKey?.012:.002)),e.clientX,e.clientY);else{view.x+=e.deltaX/view.zoom;view.y+=e.deltaY/view.zoom;applyView();changed(false);}},{passive:false});
canvas.addEventListener('dblclick',e=>{const el=e.target.closest('.mb-item');if(el){const i=byId(el.dataset.id);if(i?.kind==='note')editNote(i.id);else if(i?.kind==='link')surface.send('open',{url:i.url});else if(i?.kind==='image'){openDrawer();showDetail(i.ref);}return;}
 const p=toBoard(e.clientX,e.clientY),s=sizeFor('note');add([{kind:'note',text:'',tint:NOTE_TINTS[0],...s,x:Math.round(p.x-s.w/2),y:Math.round(p.y-s.h/2)}]);editNote(items[items.length-1].id);});
function editNote(id){const el=nodes.get(id),i=byId(id);if(!el||!i)return;el.contentEditable='true';el.querySelector('.mb-handle')?.remove();el.focus();const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);
 const done=()=>{el.removeEventListener('blur',done);const text=el.innerText.replace(/\n$/,'').slice(0,4000);el.contentEditable='false';if(text!==i.text){snapshot();i.text=text;changed();}el.dataset.key='';render();};el.addEventListener('blur',done);
 el.addEventListener('keydown',e=>{if(e.key==='Escape'||(e.key==='Enter'&&(e.metaKey||e.ctrlKey))){e.preventDefault();el.blur();}e.stopPropagation();});}
canvas.addEventListener('contextmenu',e=>{e.preventDefault();const el=e.target.closest('.mb-item');if(!el){const p=toBoard(e.clientX,e.clientY);showMenu({x:e.clientX,y:e.clientY},addEntries(p));return;}
 const id=el.dataset.id;if(!sel.has(id)){sel.clear();sel.add(id);render();}const i=byId(id);const list=[...sel].map(byId).filter(Boolean);
 showMenu({x:e.clientX,y:e.clientY},[...(i.kind==='image'?[{label:'Show in References',icon:'image',run:()=>{openDrawer();showDetail(i.ref);}},{label:'Copy Credit',icon:'copy',run:()=>copyCredit(i.ref)},{label:'Copy Image',icon:'copy',run:()=>surface.send('copy-image',i.ref)},'hr']:[]),
  ...(i.kind==='link'?[{label:'Open Link',icon:'globe',run:()=>surface.send('open',{url:i.url})},{label:'Copy Link',icon:'copy',run:()=>{surface.send('copy',i.url);toast(t('Link copied'));}},'hr']:[]),
  ...(i.kind==='note'?[{label:'Edit Note',icon:'edit',run:()=>editNote(i.id)},{label:'Note Colour',icon:'brush',sub:NOTE_TINTS.map(c=>({dot:c,on:i.tint===c,run:()=>{snapshot();for(const n of list)if(n.kind==='note')n.tint=c;render();changed();}}))},'hr']:[]),
  ...(i.kind==='color'||i.kind==='palette'?[{label:'Copy Colour',icon:'copy',run:()=>{surface.send('copy',i.kind==='color'?i.hex.toUpperCase():i.colors.map(c=>c.toUpperCase()).join(' '));toast(t('Copied'));}},'hr']:[]),
  {label:'Bring to Front',run:()=>{snapshot();let z=topZ();for(const n of list)n.z=++z;render();changed();}},{label:'Send to Back',run:()=>{snapshot();let z=items.reduce((m,n)=>Math.min(m,n.z),0);for(const n of list)n.z=--z;render();changed();}},
  {label:'Duplicate',kbd:'⌘D',run:duplicate},'hr',{label:'Delete',kbd:'⌫',run:remove}]);});

// ---- keys ----
function duplicate(){const list=[...sel].map(byId).filter(Boolean);if(!list.length)return;snapshot();let z=topZ();const fresh=new Set();sel.clear();for(const i of list){const c={...JSON.parse(JSON.stringify(i)),id:uid(),x:i.x+24,y:i.y+24,z:++z};items.push(c);sel.add(c.id);fresh.add(c.id);}render(fresh);changed();}
function remove(){if(!sel.size)return;snapshot();items=items.filter(i=>!sel.has(i.id));sel.clear();render();changed();}
document.addEventListener('keydown',e=>{
 // The grid has its own keys; ⌘Z/⇧⌘Z and ⌘W work in both.
 if(canvas.hidden){if(!sheet.hidden||!menu.hidden)return;if(grid.key(e)){e.preventDefault();return;}const k=e.key.toLowerCase(),cmd=e.metaKey||e.ctrlKey;if(e.target.closest?.('input,textarea,select'))return;
  if(cmd&&k==='z'&&!e.shiftKey){lastUndoKey=performance.now();undo();e.preventDefault();}else if(cmd&&(k==='z'&&e.shiftKey||k==='y')){redo();e.preventDefault();}else if(cmd&&k==='w'){surface.send('close');e.preventDefault();}return;}
 if(e.key===' '&&!editing()){spaceDown=true;canvas.classList.add('space');}
 if(editing()&&!(e.metaKey&&e.key.toLowerCase()==='w'))return;const k=e.key.toLowerCase(),cmd=e.metaKey||e.ctrlKey;let done=true;
 if(cmd&&k==='z'&&!e.shiftKey){lastUndoKey=performance.now();undo();}else if(cmd&&(k==='z'&&e.shiftKey||k==='y'))redo();
 else if(cmd&&k==='a'){for(const i of items)sel.add(i.id);render();}else if(cmd&&k==='d')duplicate();
 else if(cmd&&k==='w')surface.send('close');else if(cmd&&k==='0')zoomAt(1);else if(cmd&&k==='1')fit();else if(cmd&&(k==='='||k==='+'))zoomAt(view.zoom*1.2);else if(cmd&&k==='-')zoomAt(view.zoom/1.2);
 else if(cmd&&k==='f'){openDrawer();$('mb-query').focus();}
 else if(!cmd&&(e.key==='Backspace'||e.key==='Delete'))remove();else if(e.key==='Escape'){if(!closeMenu()){sel.clear();render();}}
 else if(!cmd&&e.key.startsWith('Arrow')&&sel.size){if(!e.repeat)snapshot();const n=e.shiftKey?10:1,[dx,dy]={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}[e.key];for(const id of sel){const i=byId(id);if(i){i.x+=dx;i.y+=dy;}}render();changed();}
 else if(!cmd&&k==='n'&&!e.repeat){const s=sizeFor('note');add([{kind:'note',text:'',tint:NOTE_TINTS[0],...s}]);editNote(items[items.length-1].id);}
 else done=false;if(done)e.preventDefault();});
document.addEventListener('keyup',e=>{if(e.key===' '){spaceDown=false;canvas.classList.remove('space');}});

// ---- drop and paste: files from Finder, pictures and links from pages, colours and text ----
const HEX=/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
function normHex(v){const m=HEX.exec(String(v).trim());if(!m)return null;let h=m[1];if(h.length===3)h=[...h].map(c=>c+c).join('');return '#'+h.toLowerCase();}
async function addFiles(files,at,id=board.id){let n=0;for(const f of [...files].filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|gif|webp|avif|svg)$/i.test(f.name)).slice(0,40)){if(f.size>40*1024*1024){toast(t('This picture is too large to keep.'));continue;}
  const res=await surface.ask('drop',{name:f.name},new Uint8Array(await f.arrayBuffer()));if(res?.ref){addRef(res.ref,at&&{x:at.x+n*24,y:at.y+n*24},id);n++;}else if(res?.error)toast(t(res.error));}}
function addRef(r,at,id=board.id){if(id!==board.id)return surface.ask('board-add',{id,refs:[r.id],drop:true});refs.set(r.id,r);const s=sizeFor('image',r);add([{kind:'image',ref:r.id,...s,...(at?{x:Math.round(at.x-s.w/2),y:Math.round(at.y-s.h/2)}:{})}]);if(!$('mb-drawer').hidden)loadRefs();}
async function addTransfer(dt,at){const id=board.id,ref=dt.getData('application/x-prism-ref');if(ref){const r=refs.get(ref)||await surface.ask('ref',{id:ref});if(r)addRef(r,at,id);return;}
 const json=dt.getData('text/plain');if(json.startsWith('prism-board:')){try{const list=await surface.ask('paste',JSON.parse(json.slice(12)));if(Array.isArray(list)){if(id===board.id)paste(list,at);return;}}catch{}toast(t('This can’t go on a board.'));return;}
 if(dt.files?.length){await addFiles(dt.files,at,id);return;}
 const html=dt.getData('text/html'),uri=(dt.getData('text/uri-list')||'').split('\n').find(l=>l&&!l.startsWith('#'))||'',text=(dt.getData('text/plain')||'').trim();
 const img=html&&/<img[^>]+src=["']([^"']+)["']/i.exec(html);const page=html&&/<base[^>]+href=["']([^"']+)["']/i.exec(html);
 if(img&&/^(https?:|data:image\/)/.test(img[1])){toast(t('Adding picture…'));const res=await surface.ask('drop',{url:img[1].replace(/&amp;/g,'&'),page:page?.[1]||''});if(res?.ref)addRef(res.ref,at,id);else toast(t(res?.error||'Couldn’t get this picture.'));return;}
 const url=uri||(/^https?:\/\/\S+$/.test(text)?text:'');
 if(url){if(/\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(url)){const res=await surface.ask('drop',{url});if(res?.ref){addRef(res.ref,at,id);return;}if(id!==board.id)return;}
  const title=(html&&/<a[^>]*>([^<]{1,200})<\/a>/i.exec(html)?.[1])||(text!==url?text:'');const s=sizeFor('link');add([{kind:'link',url,title:title.trim(),...s,...(at?{x:Math.round(at.x-s.w/2),y:Math.round(at.y-s.h/2)}:{})}]);return;}
 const colors=text.split(/[\s,;]+/).map(normHex);if(text&&colors.length&&colors.every(Boolean)){if(colors.length===1){const s=sizeFor('color');add([{kind:'color',hex:colors[0],...s,...(at?{x:Math.round(at.x-s.w/2),y:Math.round(at.y-s.h/2)}:{})}]);}else{const s=sizeFor('palette',{colors});add([{kind:'palette',colors:colors.slice(0,12),...s}]);}return;}
 if(text){const s=sizeFor('note');add([{kind:'note',text:text.slice(0,4000),tint:NOTE_TINTS[0],...s,...(at?{x:Math.round(at.x-s.w/2),y:Math.round(at.y-s.h/2)}:{})}]);}}
let dragDepth=0;
canvas.addEventListener('dragenter',e=>{e.preventDefault();dragDepth++;$('mb-drop').hidden=false;});
canvas.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';});
canvas.addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;$('mb-drop').hidden=true;}});
canvas.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;$('mb-drop').hidden=true;addTransfer(e.dataTransfer,toBoard(e.clientX,e.clientY));});
document.addEventListener('copy',e=>{if(editing()||!sel.size)return;const list=[...sel].map(byId).filter(Boolean);e.clipboardData.setData('text/plain','prism-board:'+JSON.stringify(list));e.preventDefault();toast(fmt(list.length===1?'1 item copied':'{n} items copied',{n:list.length}));});
document.addEventListener('cut',e=>{if(editing()||!sel.size)return;const list=[...sel].map(byId).filter(Boolean);e.clipboardData.setData('text/plain','prism-board:'+JSON.stringify(list));e.preventDefault();remove();});
document.addEventListener('paste',e=>{if(editing())return;e.preventDefault();addTransfer(e.clipboardData,null);});
function paste(list,at){const b=bounds(list);if(!b)return;const {w,h}=size(),c=at||{x:view.x+w/2/view.zoom,y:view.y+h/2/view.zoom};const ox=c.x-(b.x+b.w/2),oy=c.y-(b.y+b.h/2);add(list.map(i=>({...i,id:uid(),x:Math.round(i.x+ox),y:Math.round(i.y+oy)})));}

// ---- menus ----
const menu=$('mb-menu');let menuFor=null;
function closeMenu(){if(menu.hidden)return false;menu.hidden=true;menuFor?.setAttribute('aria-expanded','false');menuFor=null;return true;}
function showMenu(at,entries,owner=null){menu.replaceChildren();for(const en of entries){if(en==='hr'){menu.append(document.createElement('hr'));continue;}if(en.sub){for(const s of en.sub)menu.append(row(s,true));continue;}menu.append(row(en));}
 function row(en,dotRow=false){const b=document.createElement('button');b.setAttribute('role','menuitem');if(en.dot){const d=document.createElement('i');d.style.background=en.dot;b.append(d);}else if(en.icon)b.append(icon(en.icon));
  if(!dotRow||en.label)b.append(document.createTextNode(en.raw?en.label:t(en.label||'')));if(en.kbd)b.append(Object.assign(document.createElement('kbd'),{textContent:en.kbd}));if(en.on)b.classList.add('on');b.onclick=()=>{closeMenu();en.run?.();};return b;}
 menu.hidden=false;const r=menu.getBoundingClientRect(),W=innerWidth,H=innerHeight;let x=at.right!==undefined?at.right-r.width:at.x,y=at.bottom!==undefined?at.bottom+6:at.y;
 x=Math.max(8,Math.min(W-r.width-8,x));y=Math.max(8,Math.min(H-r.height-8,y));menu.style.left=x+'px';menu.style.top=y+'px';menu.style.setProperty('--ox',at.right!==undefined?'right':'left');
 menuFor=owner;owner?.setAttribute('aria-expanded','true');menu.querySelector('button')?.focus({preventScroll:true});}
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==menuFor&&!menuFor?.contains(e.target))closeMenu();},true);
menu.addEventListener('keydown',e=>{const list=[...menu.querySelectorAll('button')],i=list.indexOf(document.activeElement);if(e.key==='ArrowDown'){e.preventDefault();list[(i+1)%list.length]?.focus();}else if(e.key==='ArrowUp'){e.preventDefault();list[(i-1+list.length)%list.length]?.focus();}else if(e.key==='Escape'){e.preventDefault();closeMenu();canvas.focus();}e.stopPropagation();});
const under=el=>{const r=el.getBoundingClientRect();return {right:r.right,bottom:r.bottom,x:r.left,y:r.bottom+6};};
function addEntries(at=null){return [{label:'Note',icon:'edit',kbd:'N',run:()=>{const s=sizeFor('note');add([{kind:'note',text:'',tint:NOTE_TINTS[0],...s,...(at?{x:Math.round(at.x-s.w/2),y:Math.round(at.y-s.h/2)}:{})}]);editNote(items[items.length-1].id);}},
 {label:'Colour…',icon:'brush',run:()=>{pendingColor=at;$('mb-color').click();}},{label:'Pictures…',icon:'image',run:()=>{pendingFiles=at;$('mb-file').click();}}];}
let pendingColor=null,pendingFiles=null;
$('mb-color').addEventListener('change',e=>{const hex=normHex(e.target.value);if(!hex)return;const s=sizeFor('color'),at=pendingColor;add([{kind:'color',hex,...s,...(at?{x:Math.round(at.x-s.w/2),y:Math.round(at.y-s.h/2)}:{})}]);});
$('mb-file').addEventListener('change',e=>{addFiles(e.target.files,pendingFiles);e.target.value='';});
$('mb-add').onclick=e=>showMenu(under(e.currentTarget),addEntries(),e.currentTarget);
// The switcher: Everything, then the boards (most recent first), then New / Rename / Delete.
const boardName=b=>b?.name==='Untitled'?t('Untitled'):b?.name||t('Board');
$('mb-switch').onclick=e=>{const r=e.currentTarget.getBoundingClientRect(),all=grid.isOpen()&&grid.mode()==='all';
 showMenu({x:r.left,y:r.bottom+6},[{label:'Everything',icon:'archive',on:all,run:()=>showAll()},'hr',...boards.map(b=>({label:boardName(b)+(b.count?'  '+b.count:''),raw:true,dot:b.color||'var(--accent)',on:!all&&b.id===board?.id,run:()=>{if(b.id!==board?.id){flush();surface.send('board',b.id);}else if(all)setShape(shape,{force:true});}})),
  'hr',{label:'New Board',icon:'plus',run:()=>{flush();return surface.ask('board-new',{});}},...(!all&&board&&!boards.find(b=>b.id===board.id)?.ready?[{label:'Rename Board…',icon:'edit',run:()=>renameBoard()},{label:'Delete Board…',icon:'trash',run:deleteBoard}]:[])],e.currentTarget);};
function renameBoard(guess=''){const input=el('input',{value:board.name==='Untitled'?guess||'':board.name,placeholder:t('Board name'),spellcheck:false,className:'mb-input'});const go=async()=>{const name=input.value.trim();sheet.hidden=true;if(name)await surface.ask('board-rename',{id:board.id,name});};
 input.addEventListener('keydown',e=>{if(e.key==='Enter')go();if(e.key==='Escape')sheet.hidden=true;e.stopPropagation();});sheetOf([el('h3',{},t('Rename Board')),input,el('div',{className:'mb-row'},btn('Cancel',()=>{sheet.hidden=true;}),btn('Rename',go,true))]);setTimeout(()=>input.select(),30);}
function deleteBoard(){sheetOf([el('h3',{},fmt('Delete “{board}”?',{board:boardName(board)})),el('p',{},t('Its pictures stay in Everything.')),el('div',{className:'mb-row'},btn('Cancel',()=>{sheet.hidden=true;}),btn('Delete',async()=>{sheet.hidden=true;await surface.ask('board-delete',{id:board.id});},true))]);}
// Grid or canvas, and Everything.
function header(){if(!board)return;$('mb-name').textContent=boardName(board);document.title=fmt('{name} Board',{name:boardName(board)});$('mb-dot').style.background=board.color||'var(--accent)';}
function setShape(next,{save=false,force=false}={}){const was=shape;shape=next;header();const g=next==='grid';canvas.hidden=g;$('mb-to-grid').setAttribute('aria-checked',String(g));$('mb-to-canvas').setAttribute('aria-checked',String(!g));
 document.body.dataset.shape=next;document.body.dataset.scope='board';if(g){closeDrawer();grid.show('board');}else{grid.hide();applyView();render();if(board&&items.length&&!visible())fit(false);canvas.focus({preventScroll:true});}
 if(save&&(was!==next||force))surface.send('view',next);}
function showAll(){document.body.dataset.scope='all';document.body.dataset.shape='grid';canvas.hidden=true;closeDrawer();grid.show('all');document.title=t('Everything');$('mb-name').textContent=t('Everything');$('mb-dot').style.background='var(--muted)';}
$('mb-to-grid').onclick=()=>setShape('grid',{save:true});$('mb-to-canvas').onclick=()=>setShape('canvas',{save:true});
$('mb-vibe').onclick=e=>{const all=grid.isOpen()&&grid.mode()==='all';showMenu(under(e.currentTarget),all?[{label:'Suggest Groups',icon:'sparkles',run:()=>grid.show('all')}]:[{label:'Find This Vibe on Open Tabs',icon:'search',run:()=>{if(shape!=='grid')setShape('grid',{save:true});grid.scan();}},{label:'Arrange by Vibe',icon:'sort',run:arrangeByVibe}],e.currentTarget);};
// Arrange by vibe: like goes with like. Each group Prism sees becomes an island in tidy columns, islands side by side.
async function arrangeByVibe(){if(shape!=='canvas')setShape('canvas',{save:true});const res=await surface.ask('vibe-order');if(!res?.groups?.length){toast(t('Add a few more pictures first.'));return;}snapshot();
 const byRef=new Map(items.filter(i=>i.kind==='image').map(i=>[i.ref,i]));const placed=new Set();const islands=[...res.groups.map(g=>g.ids),items.filter(i=>i.kind==='image'&&!res.groups.some(g=>g.ids.includes(i.ref))).map(i=>i.ref)].filter(x=>x.length);
 const b=bounds()||{x:0,y:0},gap=16,colW=200,islandGap=96;let x0=b.x,rowY=b.y,rowH=0,maxW=Math.max(1800,size().w/view.zoom*1.4);
 for(const ids of islands){const list=ids.map(id=>byRef.get(id)).filter(Boolean);if(!list.length)continue;const cols=Math.max(1,Math.min(4,Math.round(Math.sqrt(list.length)))),hs=new Array(cols).fill(0),w=cols*colW+(cols-1)*gap;
  if(x0>b.x&&x0+w>b.x+maxW){x0=b.x;rowY+=rowH+islandGap;rowH=0;}
  for(const i of list){const c=hs.indexOf(Math.min(...hs));const s=colW/i.w;i.w=colW;i.h=Math.round(i.h*s);i.x=x0+c*(colW+gap);i.y=rowY+hs[c];hs[c]+=i.h+gap;placed.add(i.id);}
  rowH=Math.max(rowH,Math.max(...hs));x0+=w+islandGap;}
 const rest=items.filter(i=>!placed.has(i.id));let rx=b.x;const ry=rowY+rowH+islandGap;for(const i of rest){i.x=rx;i.y=ry;rx+=i.w+gap;}
 render();changed();fit();}
$('mb-zoom').onclick=()=>fit();
// Arrange: the selection (or the whole board) in tidy columns, widest pictures first, like a masonry wall.
$('mb-arrange').onclick=()=>{const list=(sel.size?[...sel].map(byId):items).filter(Boolean);if(list.length<2)return;snapshot();const b=bounds(list),gap=16,colW=240;const cols=Math.max(2,Math.min(8,Math.round(Math.sqrt(list.length*1.4))));const hs=new Array(cols).fill(0);
 for(const i of [...list].sort((a,b)=>(b.h/b.w)-(a.h/a.w)||a.z-b.z)){const c=hs.indexOf(Math.min(...hs));const s=colW/i.w;i.w=colW;i.h=Math.round(i.kind==='image'||i.kind==='color'?i.h*s:Math.min(i.h,i.h*s<60?i.h:i.h*s));i.x=b.x+c*(colW+gap);i.y=b.y+hs[c];hs[c]+=i.h+gap;}
 render();changed();fit();};
$('mb-export').onclick=e=>showMenu(under(e.currentTarget),[{label:'Save as PNG',icon:'image',run:exportPng},{label:'Save as PDF',icon:'download',run:()=>exportVia('export-pdf')},{label:'Save as Web Page',icon:'globe',run:()=>exportVia('export-page')},...(shareOn?['hr',{label:board?.shared?'Shared Link…':'Share Link…',icon:'external',run:shareSheet}]:[])],e.currentTarget);

// ---- export ----
function toast(text){const el=$('mb-toast');el.textContent=text;el.hidden=false;el.style.animation='none';void el.offsetWidth;el.style.animation='';clearTimeout(el.timer);el.timer=setTimeout(()=>{el.hidden=true;},2400);}
async function exportVia(name){if(!items.length){toast(t('This board is empty.'));return;}toast(t('Preparing…'));const r=await surface.ask(name,pendingSave());if(r?.saved)toast(t('Saved to {where}').replace('{where}',r.saved.split('/').slice(-2).join('/')));else if(r?.error)toast(t(r.error));else $('mb-toast').hidden=true;}
// PNG: the board drawn on a canvas at up to 2× (8,000 px at most on the long side), with full-size pictures.
async function exportPng(){const b=bounds();if(!b){toast(t('This board is empty.'));return;}toast(t('Preparing…'));const pad=48,W=b.w+pad*2,H=b.h+pad*2,s=Math.min(2,8000/Math.max(W,H));
 const ids=[...new Set(items.filter(i=>i.kind==='image').map(i=>i.ref))],full={};for(let k=0;k<ids.length;k+=12)Object.assign(full,await surface.ask('images',{ids:ids.slice(k,k+12),full:true})||{});
 const c=document.createElement('canvas');c.width=Math.round(W*s);c.height=Math.round(H*s);const x=c.getContext('2d');x.scale(s,s);x.translate(pad-b.x,pad-b.y);
 const dark=root.dataset.theme==='dark',css=getComputedStyle(root);x.fillStyle=css.getPropertyValue('--paper').trim()||'#fbfbfd';x.fillRect(b.x-pad,b.y-pad,W,H);
 const rr=(X,Y,w,h,r)=>{x.beginPath();x.roundRect(X,Y,w,h,r);};const card=dark?'#2a2a2e':'#ffffff',ink=dark?'#f5f5f7':'#1d1d1f',muted=dark?'#a1a1a6':'#6e6e73';
 const shadow=(on)=>{x.shadowColor=on?'rgba(30,30,60,.18)':'transparent';x.shadowBlur=on?18:0;x.shadowOffsetY=on?4:0;};
 const wrap=(text,X,Y,w,lh,maxY)=>{for(const para of String(text).split('\n')){let line='';for(const word of para.split(' ')){const test=line?line+' '+word:word;if(x.measureText(test).width>w&&line){if(Y>maxY)return;x.fillText(line,X,Y);Y+=lh;line=word;}else line=test;}if(Y>maxY)return;x.fillText(line,X,Y);Y+=lh;}};
 for(const i of [...items].sort((a,b)=>a.z-b.z)){x.save();
  if(i.kind==='image'){const src=full[i.ref]?.src||imgs.get(i.ref)?.src;if(src){try{const im=await loadImage(src);shadow(true);rr(i.x,i.y,i.w,i.h,10);x.fillStyle=card;x.fill();shadow(false);x.clip();const r1=im.naturalWidth/im.naturalHeight,r2=i.w/i.h;let sw=im.naturalWidth,sh=im.naturalHeight,sx=0,sy=0;if(r1>r2){sw=sh*r2;sx=(im.naturalWidth-sw)/2;}else{sh=sw/r2;sy=(im.naturalHeight-sh)/2;}x.drawImage(im,sx,sy,sw,sh,i.x,i.y,i.w,i.h);}catch{}}}
  else if(i.kind==='note'){shadow(true);rr(i.x,i.y,i.w,i.h,10);x.fillStyle=i.tint||NOTE_TINTS[0];x.fill();shadow(false);x.fillStyle='#2b2a26';x.font='14px -apple-system,BlinkMacSystemFont,sans-serif';x.textBaseline='top';rr(i.x,i.y,i.w,i.h,10);x.clip();wrap(i.text||'',i.x+14,i.y+12,i.w-28,19.6,i.y+i.h-18);}
  else if(i.kind==='color'){shadow(true);rr(i.x,i.y,i.w,i.h,10);x.fillStyle=card;x.fill();shadow(false);x.clip();x.fillStyle=i.hex;x.fillRect(i.x,i.y,i.w,i.h-32);x.fillStyle=ink;x.font='600 12px ui-monospace,Menlo,monospace';x.textBaseline='middle';x.fillText(i.hex.toUpperCase(),i.x+10,i.y+i.h-16);}
  else if(i.kind==='palette'){shadow(true);rr(i.x,i.y,i.w,i.h,10);x.fillStyle=card;x.fill();shadow(false);x.clip();const w=i.w/i.colors.length;i.colors.forEach((c2,k)=>{x.fillStyle=c2;x.fillRect(i.x+k*w,i.y,w+1,i.h);});}
  else if(i.kind==='link'){shadow(true);rr(i.x,i.y,i.w,i.h,10);x.fillStyle=card;x.fill();shadow(false);x.clip();x.fillStyle=ink;x.font='600 13.5px -apple-system,BlinkMacSystemFont,sans-serif';x.textBaseline='top';wrap(i.title||hostOf(i.url),i.x+16,i.y+i.h/2-20,i.w-32,17,i.y+i.h/2);x.fillStyle=muted;x.font='12px -apple-system,BlinkMacSystemFont,sans-serif';x.fillText(hostOf(i.url),i.x+16,i.y+i.h/2+8);}
  else if(i.kind==='font'){const f=i.font||{};shadow(true);rr(i.x,i.y,i.w,i.h,10);x.fillStyle=card;x.fill();shadow(false);x.clip();x.fillStyle=ink;x.textBaseline='middle';x.font=`${f.weight||400} ${Math.max(14,Math.min(64,f.size||32))}px ${JSON.stringify(f.family||'serif')},serif`;x.fillText(f.sample||'Aa Bb Cc',i.x+18,i.y+i.h/2-8);x.fillStyle=muted;x.font='11.5px -apple-system,sans-serif';x.fillText([f.family,f.weight,f.size&&f.size+' px'].filter(Boolean).join(' · '),i.x+18,i.y+i.h-22);}
  x.restore();}
 const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob){toast(t('Couldn’t export this board.'));return;}
 const r=await surface.ask('export-png',{},new Uint8Array(await blob.arrayBuffer()));if(r?.saved)toast(t('Saved to {where}').replace('{where}',r.saved.split('/').slice(-2).join('/')));else if(r?.error)toast(t(r.error));else $('mb-toast').hidden=true;}

// ---- share by link (the person's own GitHub Pages) ----
const sheet=$('mb-sheet');
function sheetOf(parts){sheet.replaceChildren(...parts);sheet.hidden=false;}
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
const btn=(label,run,primary=false)=>el('button',{className:primary?'primary':'',onclick:run},t(label));
function closeSheet(){sheet.hidden=true;surface.ask('share-cancel');}
async function shareSheet(){const s=await surface.ask('share-status');if(!s?.available)return;
 if(!s.login){sheetOf([el('h3',{},t('Share this board as a link')),el('p',{},t('Prism puts the board on GitHub Pages in your own GitHub account, in a public repository called prism-boards. Anyone with the link can see it, with the credits. Prism has no server of its own.')),el('div',{className:'mb-row'},btn('Cancel',closeSheet),btn('Sign In with GitHub',signIn,true))]);return;}
 const shared=board?.shared;
 sheetOf([el('h3',{},t(shared?'This board is shared':'Share this board as a link')),el('p',{},fmt('Signed in to GitHub as {login}.',{login:s.login})),...(shared?[el('div',{className:'mb-url'},shared.url)]:[]),
  el('div',{className:'mb-row'},...(shared?[btn('Stop Sharing',stopShare),btn('Copy Link',()=>{surface.send('copy',shared.url);toast(t('Link copied'));}),btn('Update',publish,true)]:[btn('Cancel',closeSheet),btn('Publish',publish,true)]))]);}
async function signIn(){const s=await surface.ask('share-signin');if(s?.error){toast(t(s.error));return;}
 sheetOf([el('h3',{},t('Enter this code on GitHub')),el('div',{className:'mb-code'},s.code),el('p',{},t('The code is copied. Paste it on the GitHub page that just opened, then come back here.')),el('div',{className:'mb-row'},btn('Cancel',closeSheet))]);}
async function publish(){sheetOf([el('h3',{},t('Publishing…')),el('p',{},t('Putting the board on your GitHub Pages.'))]);const r=await surface.ask('share-publish',pendingSave());
 if(r?.error){sheet.hidden=true;toast(t(r.error));return;}if(board)board.shared={url:r.url,slug:r.slug,at:Date.now()};
 sheetOf([el('h3',{},t('Link copied')),el('div',{className:'mb-url'},r.url),el('p',{},t(r.fresh?'GitHub takes a minute or two to show a new page.':'Changes show within a minute.')),el('div',{className:'mb-row'},btn('Done',()=>{sheet.hidden=true;},true))]);}
async function stopShare(){await surface.ask('share-stop');if(board)board.shared=null;sheet.hidden=true;toast(t('Sharing stopped'));}
document.addEventListener('pointerdown',e=>{if(!sheet.hidden&&!sheet.contains(e.target)&&!menu.contains(e.target))closeSheet();},true);

// ---- References drawer ----
const drawer=$('mb-drawer');let filter='all',queryTimer=0,current=null;
function openDrawer(){if(!drawer.hidden)return;drawer.hidden=false;$('mb-refs').setAttribute('aria-pressed','true');loadRefs();}
function closeDrawer(){drawer.hidden=true;$('mb-refs').setAttribute('aria-pressed','false');}
$('mb-refs').onclick=()=>drawer.hidden?openDrawer():closeDrawer();
$('mb-query').addEventListener('input',()=>{clearTimeout(queryTimer);queryTimer=setTimeout(loadRefs,180);});
$('mb-query').addEventListener('keydown',e=>{if(e.key==='Escape'){if(e.target.value){e.target.value='';loadRefs();}else closeDrawer();e.preventDefault();}});
for(const c of document.querySelectorAll('.mb-chip'))c.onclick=()=>{filter=c.dataset.filter;for(const o of document.querySelectorAll('.mb-chip'))o.classList.toggle('on',o===c);loadRefs();};
async function thumbs(ids){const want=ids.filter(id=>!imgs.has(id));for(let k=0;k<want.length;k+=40){const got=await surface.ask('images',{ids:want.slice(k,k+40)})||{};for(const [id,v] of Object.entries(got)){imgs.set(id,v);if(v.src&&(v.needsThumb||v.needsAnalysis))digest(id,v);}}}
function tile(r){const b=el('button',{className:'mb-tile',title:[r.title,r.artist].filter(Boolean).join(' · ')});const img=el('img',{alt:r.alt||r.title||''});img.draggable=true;b.append(img);if(!r.license||!r.artist)b.append(el('span',{className:'mb-flag',title:t('Credit or licence missing')}));
 const set=()=>{const v=imgs.get(r.id);if(v?.src)img.src=v.src;};set();b.onclick=()=>showDetail(r.id);
 img.addEventListener('dragstart',e=>{e.dataTransfer.setData('application/x-prism-ref',r.id);e.dataTransfer.effectAllowed='copy';});b._set=set;return b;}
async function loadRefs(){const q=$('mb-query').value.trim(),grid=$('mb-grid');const res=await surface.ask('refs',{query:q,filter})||{items:[]};for(const r of res.items)refs.set(r.id,r);
 const tiles=res.items.map(tile);grid.replaceChildren(...tiles);const none=$('mb-none');none.hidden=!!res.items.length;
 none.textContent=q?fmt('Nothing found for “{q}”.',{q}):filter==='check'?t('Every reference has an artist and a licence.'):filter==='board'?t('No pictures on this board yet.'):t('Pictures you add to a board or save with right-click → Save to References show up here, with their source and licence.');
 await thumbs(res.items.map(r=>r.id));for(const tl of tiles)tl._set();}
const LICENSES=[['','Unknown'],['cc0','CC0 1.0'],['pd','Public domain'],['cc-by','CC BY 4.0'],['cc-by-sa','CC BY-SA 4.0'],['cc-by-nd','CC BY-ND 4.0'],['cc-by-nc','CC BY-NC 4.0'],['cc-by-nc-sa','CC BY-NC-SA 4.0'],['cc-by-nc-nd','CC BY-NC-ND 4.0'],['unsplash','Unsplash License'],['pexels','Pexels License'],['pixabay','Pixabay Content License'],['arr','All rights reserved']];
$('mb-f-license').replaceChildren(...LICENSES.map(([v,l])=>el('option',{value:v},v===''||v==='pd'||v==='arr'?t(l):l)));
const USAGE={free:'Free to use, no credit needed',credit:'Free to use with credit','credit-nc':'Credit needed, not for commercial work',ask:'Ask the artist before using',unknown:'Licence unknown: check before using'};
async function showDetail(id){const r=refs.get(id)||await surface.ask('ref',{id});if(!r)return;refs.set(id,r);current=r;$('mb-list-view').hidden=true;$('mb-detail').hidden=false;
 await thumbs([id]);const v=imgs.get(id);$('mb-preview').src=v?.src||'';$('mb-preview').alt=r.alt||'';
 $('mb-f-title').value=r.title||'';$('mb-f-artist').value=r.artist||'';$('mb-f-site').value=r.site||'';
 const lic=r.license;$('mb-f-license').value=lic?(LICENSES.some(([k])=>k===lic.id)?lic.id:''):'';if(lic&&lic.version&&lic.id.startsWith('cc-by'))[...$('mb-f-license').options].find(o=>o.value===lic.id).textContent=lic.name;
 const u=$('mb-usage');u.dataset.u=r.usage;u.textContent=t(USAGE[r.usage]||USAGE.unknown);$('mb-credit-line').textContent=r.creditLine;
 $('mb-labels').replaceChildren(...(r.labels||[]).slice(0,8).map(l=>el('button',{className:'mb-label',onclick:()=>{$('mb-query').value=l.t.replace(/_/g,' ');back();loadRefs();}},l.t.replace(/_/g,' '))));
 $('mb-colors').replaceChildren(...(r.colors||[]).map(c=>el('button',{className:'mb-swatch',title:c.hex.toUpperCase(),style:'background:'+c.hex,onclick:()=>{surface.send('copy',c.hex.toUpperCase());toast(fmt('{hex} copied',{hex:c.hex.toUpperCase()}));}})));
 $('mb-open-source').disabled=!r.page&&!r.url;const sim=await surface.ask('similar',{id})||[];for(const s of sim)refs.set(s.id,s);const tiles=sim.map(tile);$('mb-similar').replaceChildren(...tiles);
 $('mb-similar').previousElementSibling.hidden=!sim.length;await thumbs(sim.map(s=>s.id));for(const tl of tiles)tl._set();}
function back(){current=null;$('mb-detail').hidden=true;$('mb-list-view').hidden=false;}
$('mb-back').onclick=()=>{back();loadRefs();};
async function patch(p){if(!current)return;const r=await surface.ask('ref-update',{id:current.id,patch:p});if(r?.id){refs.set(r.id,r);current=r;$('mb-credit-line').textContent=r.creditLine;const u=$('mb-usage');u.dataset.u=r.usage;u.textContent=t(USAGE[r.usage]||USAGE.unknown);}}
for(const [field,key] of [['mb-f-title','title'],['mb-f-artist','artist'],['mb-f-site','site']]){const input=$(field);input.addEventListener('change',()=>patch({[key]:input.value.trim()}));input.addEventListener('keydown',e=>{if(e.key==='Enter')input.blur();e.stopPropagation();});}
$('mb-f-license').addEventListener('change',e=>{const id=e.target.value;patch({license:id?{id,version:id.startsWith('cc-by')?'4.0':''}:null});});
function copyCredit(id,kind='text'){const r=refs.get(id);if(!r){surface.ask('ref',{id}).then(x=>{if(x){refs.set(id,x);copyCredit(id,kind);}});return;}surface.send('copy',kind==='html'?r.creditHtml:kind==='md'?r.creditMd:r.creditLine);toast(t('Credit copied'));}
$('mb-copy-credit').onclick=()=>current&&copyCredit(current.id);
$('mb-copy-more').onclick=e=>current&&showMenu(under(e.currentTarget),[{label:'Copy as Text',run:()=>copyCredit(current.id)},{label:'Copy as HTML',run:()=>copyCredit(current.id,'html')},{label:'Copy as Markdown',run:()=>copyCredit(current.id,'md')}],e.currentTarget);
$('mb-add-to-board').onclick=()=>{if(current)addRef(current);};
$('mb-reveal').onclick=()=>current&&surface.send('reveal',current.id);
$('mb-open-source').onclick=()=>current&&surface.send('open',{url:current.page||current.url});
$('mb-remove').onclick=async()=>{if(!current)return;let r=await surface.ask('ref-remove',{id:current.id});
 if(r?.used){sheetOf([el('h3',{},t('Remove this picture?')),el('p',{},t('It is on a board. Removing it from References also takes it off every board.')),el('div',{className:'mb-row'},btn('Cancel',()=>{sheet.hidden=true;}),btn('Remove',async()=>{sheet.hidden=true;const id=current.id;await surface.ask('ref-remove',{id,force:true});if(items.some(i=>i.ref===id)){items=items.filter(i=>i.ref!==id);render();changed();}imgs.delete(id);back();loadRefs();},true))]);return;}
 imgs.delete(current.id);back();loadRefs();};
// Dragging the big preview out gives the file itself to Finder, Figma, Photoshop or any app.
$('mb-preview').addEventListener('dragstart',e=>{if(!current)return;e.preventDefault();surface.send('drag-out',current.id);});

// ---- state from the browser ----
function setLook(s){look={...look,...s};applySurfaceTheme(look);if(/^#[0-9a-f]{6}$/i.test(s.accent||''))root.style.setProperty('--accent',s.accent);for(const n of document.querySelectorAll('[data-i18n]'))n.textContent=t(n.dataset.i18n);}
surface.on(s=>{if(!s)return;
 if(s.type==='flush'){flush();surface.send('flushed');return;}
 if(s.type==='switch'){flush();surface.send('board',s.id);return;}
 if(s.type==='board'){setLook(s);const same=board&&board.id===s.board.id;board=s.board;boards=s.boards||[];shareOn=!!s.share?.available;inspoOn=!!s.inspo;$('mb-vibe').hidden=!inspoOn;
  $('mb-name').textContent=boardName(board);document.title=fmt('{name} Board',{name:boardName(board)});const color=board.color||boards.find(b=>b.id===board.id)?.color;$('mb-dot').style.background=color||'var(--accent)';
  if(!same){clearTimeout(saveTimer);saveTimer=0;items=board.items||[];past=[];future=[];sel.clear();const {w,h}=size();view={x:board.view.x,y:board.view.y,zoom:board.view.zoom};if(!board.updated)view={x:-w/2,y:-h/2,zoom:1};for(const el2 of nodes.values())el2.remove();nodes.clear();applyView();render();images();if(board.updated&&items.length&&!visible())fit(false);
   setShape(board.shape==='canvas'?'canvas':'grid');grid.refresh({board:true});}
  if(!drawer.hidden)loadRefs();return;}
 if(s.type==='boards'){boards=s.boards||[];if(s.renamed&&board?.id===s.renamed.id){board.name=s.renamed.name;if(document.body.dataset.scope!=='all'){$('mb-name').textContent=boardName(board);document.title=fmt('{name} Board',{name:boardName(board)});if(grid.isOpen())$('mb-gtitle').textContent=boardName(board);}}return;}
 if(s.type==='added-many'){for(const r of s.refs||[])if(r)refs.set(r.id,r);snapshot();for(const i of s.items||[])items.push(i);render(new Set((s.items||[]).map(i=>i.id)));changed();images();return;}
 // From the linked iPhone. Not a step to undo here.
 if(s.type==='synced'){for(const r of s.refs||[])refs.set(r.id,r);const gone=new Set([...(s.gone||[]),...(s.put||[]).map(i=>i.id)]);items=[...items.filter(i=>!gone.has(i.id)),...(s.put||[])];for(const id of s.gone||[])sel.delete(id);arrivedRev=s.rev;render(new Set((s.put||[]).map(i=>i.id)));changed();images();return;}
 if(s.type==='scan-progress'){grid.progress(s.done,s.total);return;}
 if(s.type==='library'){grid.refreshAll();return;}
 if(s.type==='added'){if(s.ref)refs.set(s.ref.id,s.ref);const i=s.item;snapshot();items.push(i);render(new Set([i.id]));changed();images();if(!drawer.hidden&&$('mb-detail').hidden)loadRefs();
  const {w,h}=size();if(i.x<view.x||i.y<view.y||i.x+i.w>view.x+w/view.zoom||i.y+i.h>view.y+h/view.zoom)fit();return;}
 if(s.type==='ref'){refs.set(s.ref.id,s.ref);if(current?.id===s.ref.id)showDetail(s.ref.id);return;}
 if(s.type==='look'){setLook(s);return;}
 if(s.type==='key'){if(performance.now()-lastUndoKey<200)return;if(s.name==='undo')undo();else if(s.name==='redo')redo();return;}
 if(s.type==='drawer'){openDrawer();setTimeout(()=>$('mb-query').focus(),60);return;}
 if(s.type==='share-signed-in'){shareSheet();return;}
 if(s.type==='share-error'){sheet.hidden=true;toast(t(s.message||'GitHub sign-in didn’t finish. Try again.'));}});
function visible(){const {w,h}=size();return items.some(i=>i.x<view.x+w/view.zoom&&i.x+i.w>view.x&&i.y<view.y+h/view.zoom&&i.y+i.h>view.y);}
addEventListener('resize',()=>{applyView();changed(false);});
// Grid drop: onto a board it's like the canvas; onto Everything a picture is only kept (no board).
const gv=$('mb-gridview');let gDepth=0;
gv.addEventListener('dragenter',e=>{e.preventDefault();gDepth++;gv.classList.add('dropping');});gv.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';});
gv.addEventListener('dragleave',()=>{if(--gDepth<=0){gDepth=0;gv.classList.remove('dropping');}});
gv.addEventListener('drop',async e=>{e.preventDefault();gDepth=0;gv.classList.remove('dropping');const dt=e.dataTransfer;if(grid.mode()!=='all'){addTransfer(dt,null);return;}
 if(dt.files?.length){for(const f of [...dt.files].filter(f=>/^image\//.test(f.type)).slice(0,40))await surface.ask('drop',{name:f.name},new Uint8Array(await f.arrayBuffer()));}
 else{const html=dt.getData('text/html'),img=html&&/<img[^>]+src=["']([^"']+)["']/i.exec(html),uri=(dt.getData('text/uri-list')||'').split('\n').find(l=>l&&!l.startsWith('#'))||'';const url=img?.[1]?.replace(/&amp;/g,'&')||uri;if(url){toast(t('Adding picture…'));await surface.ask('drop',{url});}}
 grid.refreshAll();});
grid=BoardGrid({flush,$,t,fmt,el,surface,toast,showMenu,under,refs,imgs,thumbs,showDetail,copyCredit,build,
 items:()=>items,board:()=>board,boards:()=>boards,
 removeItems(ids){const gone=new Set(ids);snapshot();items=items.filter(i=>!gone.has(i.id));sel.clear();render();changed();},
 async removeRef(id,done){const r=await surface.ask('ref-remove',{id});if(r?.used){sheetOf([el('h3',{},t('Remove this picture?')),el('p',{},t('It is on a board. Removing it from References also takes it off every board.')),el('div',{className:'mb-row'},btn('Cancel',()=>{sheet.hidden=true;}),btn('Remove',async()=>{sheet.hidden=true;await surface.ask('ref-remove',{id,force:true});if(items.some(i=>i.ref===id)){items=items.filter(i=>i.ref!==id);render();}imgs.delete(id);done();},true))]);return;}imgs.delete(id);done();},
 rename:guess=>renameBoard(guess),
 editInCanvas(id){setShape('canvas',{save:true});sel.clear();sel.add(id);render();const i=byId(id);if(i){view.x=i.x-size().w/2/view.zoom+i.w/2;view.y=i.y-size().h/2/view.zoom+i.h/2;applyView();}editNote(id);}});
applyView();surface.send('ready');
})();
