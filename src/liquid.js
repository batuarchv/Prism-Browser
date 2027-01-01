// Prism 0.67 "Sıvı": the liquid layer of the Prizma look, in the browser window only (not popovers).
// - Selection lens: one glass highlight under the selected tab that springs to the next tab when the selection moves.
//   It is a single element and moves only during a change (one transform animation, no loop).
// - Space header: the space names sit in one box beside the logo, lit from its left end in the current space's colour. The next
//   space's light comes in from the right, runs along the box and settles on the left; names and light follow a two-finger sidebar swipe
//   (space-swipe.js calls prismSpaceStrip.track/release), and a press on a name switches.
// - Page light: the sidebar takes a faint tint from the page's theme colour (t.themeColor from main.cjs).
// - Spectral rim: a one-shot light sweep round the address field on focus and round Downloads when one finishes.
(()=>{
 if(new URLSearchParams(location.search).has('tool'))return;
 const root=document.documentElement,$q=s=>document.querySelector(s);
 const reduced=()=>root.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const spring=name=>window.prismMotion?.[name]||'ease-out';
 let state=null;

 // ---- Selection lens
 const scroll=$q('#sidebar .sidebar-scroll'),lens=document.createElement('div');lens.className='selection-lens';lens.setAttribute('aria-hidden','true');
 if(scroll){scroll.prepend(lens);}
 let shown=null,lensAnim=null;
 function lensTarget(){const row=scroll?.querySelector('.tab.selected:not(.group-folded)');if(!row||!row.offsetParent||row.closest('[hidden]'))return null;
  const a=row.getBoundingClientRect(),b=scroll.getBoundingClientRect();if(!a.height)return null;
  // Where the row rests: the list may be gliding (favorites-flow.js), and the lens glides along with it.
  let list=row;while(list.parentElement!==scroll)list=list.parentElement;const glide=parseFloat(getComputedStyle(list).translate.split(' ')[1])||0;
  // At the end of setup the whole sidebar is still growing (setup-handoff.js): what is measured then is that much smaller.
  const k=scroll.offsetWidth?b.width/scroll.offsetWidth||1:1;
  return {el:row,x:(a.left-b.left)/k+scroll.scrollLeft,y:(a.top-b.top)/k+scroll.scrollTop-glide,w:a.width/k,h:a.height/k};}
 // The lens sits in the list its observer watches, and classList writes the attribute even when nothing changes: only
 // real changes are written, or every measurement would ask for the next one, forever.
 const lit=on=>{if(lens.classList.contains('on')!==on)lens.classList.toggle('on',on);};
 function placeLens(animate){const to=lensTarget();
  if(!to){lit(false);root.removeAttribute('data-lens');shown=null;return;}
  const from=shown;shown=to;root.dataset.lens='';lit(true);
  lens.style.transform=`translate(${to.x}px,${to.y}px)`;lens.style.width=to.w+'px';lens.style.height=to.h+'px';
  if(!animate||!from||reduced()||from.el===to.el&&from.y===to.y)return;
  const dy=from.y-to.y,dx=from.x-to.x,sy=from.h/to.h;if(Math.abs(dy)<1&&Math.abs(dx)<1)return;
  lensAnim?.cancel();
  // A little stretch along the path, like a drop of glass that is pulled and lets go.
  const stretch=Math.min(.18,Math.abs(dy)/400);
  lensAnim=lens.animate([{transform:`translate(${from.x}px,${from.y}px) scale(1,${sy})`},{transform:`translate(${to.x+dx*.5}px,${to.y+dy*.5}px) scale(${1-stretch*.4},${1+stretch})`,offset:.35},{transform:`translate(${to.x}px,${to.y}px)`}],{duration:parseFloat(getComputedStyle(root).getPropertyValue('--t-lens'))||440,easing:spring('lens'),composite:'replace'});}
 // One measurement per frame; a move asked for in that frame stays a move even if a plain re-measure comes after it.
 let lensFrame=0,lensMove=false;const queueLens=animate=>{lensMove=lensMove||animate;if(lensFrame)return;lensFrame=requestAnimationFrame(()=>{lensFrame=0;const m=lensMove;lensMove=false;placeLens(m);
  // Rows still gliding to their places are measured again next frame, until they rest.
  if(shown&&window.PrismHitbox?.gliding(scroll,lens))queueLens(false);});};
 let lastActive=null;
 // Tab rows are rebuilt or moved by renderTabs()/ui-motion.js; the lens re-measures after the list settles.
 if(scroll){new MutationObserver(()=>queueLens(false)).observe(scroll,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
  new ResizeObserver(()=>{if(lensMove)queueLens(false);else placeLens(false);}).observe(scroll);}

 // ---- Space header (0.68): the spaces are names in one box next to the logo. The current one is the button (spaces-ui.js);
 // the next ones wait beside it, faded. The box is lit by a lamp in the current space's colour: brightest on the left end,
 // fading along the top and bottom edges to the right. A new space's lamp enters at the right end, runs along the edges
 // and settles on the left. Order is the swipe's order: the spaces, then Private.
 const switcher=$q('.space-switcher'),button=$q('#space-button'),picker=$q('#space-picker');
 const names=document.createElement('div'),row=document.createElement('div'),before=document.createElement('span'),frame=document.createElement('span');
 names.className='space-names';row.className='space-row';before.className='space-peek space-before';before.setAttribute('aria-hidden','true');frame.className='space-frame';frame.setAttribute('aria-hidden','true');frame.innerHTML='<i class="frame-base"></i><i class="frame-halo"><i class="frame-ring"></i></i><i class="frame-fill"></i><i class="frame-ring"></i>';const slots=[...frame.querySelectorAll('.frame-ring,.frame-fill')];
 if(button){button.before(names);names.append(row);row.append(before,button);const box=document.createElement('div');box.className='space-box';names.before(box);box.append(frame,names);}
 const PRIVATE={id:'private',name:'Private',icon:'lock',color:'#9275b5'},label=sp=>window.prismLocale?.t?.(sp.name)||sp.name;
 let spaceKey='',order=[],peeks=[],shift=0,shiftFrame=0,dragging=false,rowAnim=null,ghost=null,copy=null,lamp=null,coming=null,shownSpace=null;
 // Same colour rule as spaces-ui.js: '' = theme accent, "preset:Name" = that preset's accent, else the hex.
 function colorOf(color){if(!color)return '';const m=/^preset:(.+)$/.exec(color);if(m){const p=prismPresets.find(x=>x.name===m[1]);return p?(root.dataset.theme==='dark'?p.dark[6]:p.light[6]):'';}return /^#[0-9a-f]{6}$/i.test(color)?color:'';}
 const tint=(el,sp)=>{const c=colorOf(sp?.color);if(c)el.style.setProperty('--beam',c);else el.style.removeProperty('--beam');};
 // Switches on press, like the tabs; the click that follows is only for the keyboard and VoiceOver.
 function pressable(el,sp){el.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch'||sp.id===state?.space)return;el.dataset.pressed='';act('space',sp.id);});
  el.addEventListener('click',()=>{if('pressed' in el.dataset){delete el.dataset.pressed;return;}if(sp.id!==state?.space)act('space',sp.id);});}
 function peek(el,sp){const g=sp.icon==='lock'?icon('lock'):window.spaceIcon?.(sp.icon)||'';const text=document.createElement('span');text.textContent=label(sp);el.replaceChildren(g,text);tint(el,sp);return el;}
 const reach=()=>button.offsetWidth+4;
 function renderSpaces(s){if(!button)return;order=[...(s.settings?.spaces||[]),PRIVATE];const at=Math.max(0,order.findIndex(x=>x.id===s.space)),key=JSON.stringify([order.map(x=>[x.id,x.icon,x.color,x.name]),s.space,s.settings.language,root.dataset.theme]);
  if(key===spaceKey)return;spaceKey=key;
  // After a swipe the row glides on from where the fingers left it; after a press the old names fade out under the new ones.
  const from=shift&&shownSpace&&shownSpace!==s.space?(()=>{const x=peeks.find(p=>p.dataset.space===s.space)?.offsetLeft;if(x!==undefined)return x+shift;const was=order.findIndex(x=>x.id===shownSpace);return at<was?shift-before.offsetWidth-4:shift+reach();})():0;
  const dir=shownSpace&&shownSpace!==s.space?Math.sign(at-order.findIndex(x=>x.id===shownSpace))||1:0,fade=dir&&!shift&&!reduced();ghost?.remove();ghost=null;
  if(fade)ghost=copy;
  peeks=order.slice(at+1,at+4).map(sp=>{const b=document.createElement('button');b.type='button';b.tabIndex=-1;b.className='space-peek';b.dataset.space=sp.id;b.setAttribute('aria-hidden','true');peek(b,sp);pressable(b,sp);return b;});
  row.replaceChildren(before,button,...peeks);if(at>0)peek(before,order[at-1]);else before.replaceChildren();
  clearTimeout(waiting);shownSpace=s.space;shift=0;row.style.transform='';names.classList.remove('sliding');
  if(from&&!reduced()){rowAnim?.cancel();rowAnim=row.animate([{transform:`translateX(${from}px)`},{transform:'none'}],{duration:440,easing:spring('lens')});}
  if(fade){const g=ghost;names.append(g);g.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${-14*dir}px)`}],{duration:130,easing:'ease-out',fill:'forwards'}).onfinish=()=>g.remove();
   rowAnim?.cancel();rowAnim=row.animate([{opacity:0,transform:`translateX(${22*dir}px)`},{opacity:0,transform:`translateX(${18*dir}px)`,offset:.2},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});}
  copy=picture();settle(at,dir);}
 // The names as they look now. spaces-ui.js has already renamed the button when a switch arrives here, so the copy that
 // fades out has to be taken beforehand.
 function picture(){const c=row.cloneNode(true);c.classList.add('space-ghost');c.setAttribute('aria-hidden','true');for(const el of c.querySelectorAll('[id]'))el.removeAttribute('id');for(const el of c.querySelectorAll('button'))el.tabIndex=-1;return c;}
 // A lamp is one soft blob of colour in each layer of the box (halo, fill, edge), moved by transform only. Its place p is
 // 0 at rest on the left, 1 past the right end, -1 gone to the left, so a swipe back plays the same way in reverse.
 const hue=sp=>colorOf(sp?.color)||'var(--accent)',pose=p=>p>=0?{transform:`translateX(${(p*103).toFixed(2)}%)`,opacity:Math.min(1,(1-p)/.16)}:{transform:`translateX(${(p*45).toFixed(2)}%)`,opacity:Math.max(0,1+p)};
 const makeLamp=(color,p)=>{const els=slots.map(slot=>{const b=document.createElement('b');b.style.setProperty('--c',color);Object.assign(b.style,pose(p));slot.append(b);return b;});return {els,color};};
 const put=(l,p)=>{for(const b of l.els)Object.assign(b.style,pose(p));},drop=l=>l?.els.forEach(b=>b.remove());
 // Moves a lamp from where it is on screen now, so a quick second switch never jumps.
 function send(l,p,duration,easing,done){const path=[...(p===0&&l.fresh?[pose(l.fresh),{...pose(l.fresh*.84),offset:.16}]:[]),pose(p)];l.fresh=0;
  for(const [i,b] of l.els.entries()){const c=getComputedStyle(b),now={transform:c.transform,opacity:c.opacity};for(const a of b.getAnimations())a.cancel();Object.assign(b.style,pose(p));const a=b.animate(path.length>1?path:[now,...path],{duration,easing});if(!i&&done)a.onfinish=done;}}
 function settle(at,dir){const color=hue(order[at]);
  if(!lamp||!dir||reduced()){drop(lamp);drop(coming);coming=null;lamp=makeLamp(color,0);return;}
  const old=lamp;let next=coming?.dir===dir?coming:null;if(coming&&!next)drop(coming);coming=null;
  if(next){for(const b of next.els)b.style.setProperty('--c',color);}else{next=makeLamp(color,dir);next.fresh=dir;}
  lamp=next;send(next,0,next.fresh?760:460,next.fresh?'cubic-bezier(.3,.55,.15,1)':spring('lens'));send(old,-dir,380,'ease-in-out',()=>drop(old));}
 // Part of the way to a neighbour while the fingers move: 1 is the next space, -1 the one before.
 function follow(f,neighbour){if(!lamp)return;const dir=Math.sign(f);if(coming&&(coming.dir!==dir||!neighbour)){drop(coming);coming=null;}
  if(neighbour&&dir&&!coming){coming=makeLamp(hue(neighbour),dir);coming.dir=dir;}if(coming)put(coming,dir-f);put(lamp,-f);}
 // space-swipe.js calls these during a sidebar swipe with how far it is: -1 is the whole way to the next space, 1 to the one before.
 let waiting=0;
 function goBack(){if(dragging||!shift)return;const from=shift,back=coming;shift=0;coming=null;row.style.transform='';names.classList.remove('sliding');if(reduced()){drop(back);if(lamp)put(lamp,0);return;}
  if(lamp)send(lamp,0,440,spring('lens'));if(back)send(back,back.dir,300,'ease-out',()=>drop(back));rowAnim?.cancel();rowAnim=row.animate([{transform:`translateX(${from}px)`},{transform:'none'}],{duration:440,easing:spring('lens')});}
 window.prismSpaceStrip={track(part){if(!button)return;const at=order.findIndex(x=>x.id===state?.space),next=order[at+(part<0?1:-1)],f=Math.max(-1,Math.min(1,-part));if(!dragging){dragging=true;clearTimeout(waiting);rowAnim?.cancel();}
   shift=next?-f*(f>0?reach():before.offsetWidth+4):-Math.sign(f)*Math.pow(Math.abs(f)*240,.6);
   if(!shiftFrame)shiftFrame=requestAnimationFrame(()=>{shiftFrame=0;if(!dragging)return;names.classList.add('sliding');row.style.transform=`translateX(${shift}px)`;follow(next?f:Math.sign(f)*Math.min(.08,Math.abs(f)*.2),next);});window.prismSpaceLogo?.follow(-f);},
  // going: the swipe goes to another space. The names wait where they are until that space arrives and glide on from there.
  release(going=false){if(!dragging)return;dragging=false;if(shiftFrame){cancelAnimationFrame(shiftFrame);shiftFrame=0;}window.prismSpaceLogo?.follow(null);clearTimeout(waiting);if(going)waiting=setTimeout(goBack,1500);else goBack();}};

 // ---- Page light
 let lightKey='';
 // 0.68: a site without a theme colour lends the most colourful part of its icon instead (sampled once per icon,
 // 16 x 16 pixels; icons from other origins that cannot be read are skipped).
 const iconColors=new Map();
 function iconColor(img){const src=img?.currentSrc||img?.src;if(!src||!img.complete||!img.naturalWidth)return '';if(iconColors.has(src))return iconColors.get(src);
  let out='';try{const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,16,16);
   const d=g.getImageData(0,0,16,16).data;let r=0,gg=0,b=0,w=0;
   for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]),sat=mx?(mx-mn)/mx:0;if(sat<.25||mx<40)continue;const k=sat*sat;r+=d[i]*k;gg+=d[i+1]*k;b+=d[i+2]*k;w+=k;}
   // A black or grey icon has no colour to lend; its light would only make the sidebar look dirty.
   const top=Math.max(r,gg,b)/w,low=Math.min(r,gg,b)/w;if(w>2&&top>=90&&(top-low)/top>=.3)out='#'+[r,gg,b].map(v=>Math.round(v/w).toString(16).padStart(2,'0')).join('');}catch{}
  iconColors.set(src,out);return out;}
 window.prismIconColor=iconColor;
 function pageLight(s){const t=s.tabs?.find(x=>x.id===s.activeId);let c=t&&!t.sleeping&&/^#[0-9a-f]{6}$/i.test(t.themeColor||'')?t.themeColor:'';
  if(!c&&t&&!t.sleeping){const img=scroll?.querySelector('.tab.selected .tab-icon img');if(img){c=iconColor(img);if(!c&&!img.complete)img.addEventListener('load',()=>state&&pageLight(state),{once:true});}}
  if(c===lightKey)return;lightKey=c;if(c){root.style.setProperty('--page-light',c);root.dataset.pageLight='';}else{delete root.dataset.pageLight;}}

 window.prism.onState(s=>{const moved=state&&s.activeId!==state.activeId&&s.space===state.space;state=s;renderSpaces(s);pageLight(s);
  if(moved||lastActive===null)queueLens(moved);lastActive=s.activeId;});
 
 // ---- Prizma skin switch (prizma.css): only over real window glass, not Solid or Increase Contrast.
 const mac=/Mac/.test(navigator.platform);
 const skin=()=>{const on=root.hasAttribute('data-prizma-force')||mac&&/^(liquid|frosted)$/.test(root.dataset.nativeGlass||'')&&root.dataset.material!=='solid'&&root.dataset.contrast!=='high';
  if(on!==root.hasAttribute('data-prizma'))root.toggleAttribute('data-prizma',on);};
 new MutationObserver(skin).observe(root,{attributes:true,attributeFilter:['data-native-glass','data-material','data-contrast','data-prizma-force']});skin();
 // Light under the pointer: only the control under it gets --mx/--my, at most once a frame.
 let over=null,litFrame=0,lx=0,ly=0;const side=$q('#sidebar');
 side?.addEventListener('pointermove',e=>{lx=e.clientX;ly=e.clientY;const el=e.target.closest?.('#sidebar .tab,#favorites .favorite');over=el;if(!el||litFrame||!root.hasAttribute('data-prizma'))return;
  litFrame=requestAnimationFrame(()=>{litFrame=0;if(!over)return;const r=over.getBoundingClientRect();over.style.setProperty('--mx',(lx-r.left)+'px');over.style.setProperty('--my',(ly-r.top)+'px');});},{passive:true});

 // ---- Spectral rim
 function sweep(el){if(!el||reduced())return;el.classList.remove('rim-sweep');void el.offsetWidth;el.classList.add('rim-sweep');
  clearTimeout(el._rim);el._rim=setTimeout(()=>el.classList.remove('rim-sweep'),900);}
 const form=$q('#address-form');$q('#address')?.addEventListener('focus',()=>sweep(form));
 window.prismRimSweep=sweep;
})();
