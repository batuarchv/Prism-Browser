// Swiping between spaces (0.69). Two fingers on the sidebar page through the spaces the way macOS pages through desktops:
// the tabs of the next space sit beside the current ones and both follow the fingers exactly; letting go carries on at the
// speed of the fingers, to the next space or back. Favorites and pinned bookmarks belong to every space, so they stay put.
// - Fingers: glass.node reports when they touch and lift (scroll-phase from main.cjs). Without it (Windows, a mouse with a
//   sideways wheel) swipe-tracker.js guesses from the wheel events as before.
// - The sliding pages are still copies in one layer moved by transform only; the real list is re-rendered underneath and
//   shown when they come to rest, so a busy page or a slow switch never stops the movement.
(root=>{
 // Turns phases and wheel events into start / move / end. `end` gets the direction to go (1 previous, -1 next, 0 stay) and
 // the speed in px per ms. Kept free of the DOM for test/space-swipe.test.cjs.
 function createGesture({width=()=>240,start=()=>{},move=()=>{},end=()=>{},fallback=null}={}){
  let mode='idle',phased=false,touching=false,ax=0,ay=0,offset=0,samples=[],early=[],momentum=false;
  // Where the swipe would come to rest at this speed decides, as in a paging scroll view: a slow drag needs 40% of the
  // width, a flick much less, and moving back before letting go stays.
  function decide(v){const rest=offset+v*150;return Math.abs(offset)>=10&&Math.sign(rest)===Math.sign(offset)&&Math.abs(rest)>=width()*.4?Math.sign(offset):0;}
  function finish(cancelled,now){if(mode!=='track')return;mode='done';const recent=samples.filter(([t])=>now-t<=90),span=recent.length>1?Math.max(16,now-recent[0][0]):0;
   const v=span?recent.slice(1).reduce((s,[,d])=>s+d,0)/span:0;end(cancelled?0:decide(v),offset,v);}
  return {
   phase(code,now=performance.now()){
    // The first wheel events can overtake the news that the fingers are down; they still count (early).
    if(!phased){phased=true;fallback?.cancel();}
    if(code===1){finish(false,now);touching=true;mode='pending';offset=0;samples=[];ax=ay=0;for(const [t,x,y] of early)if(now-t<60){ax+=x;ay+=y;}early=[];}
    else if(code===2||code===3){touching=false;finish(code===3,now);mode='idle';early=[];}
    else early=[];momentum=code===4;},
   // Returns true when the event belongs to a sideways swipe and must not scroll anything.
   wheel({deltaX=0,deltaY=0,timeStamp=performance.now()}={},accept=()=>true){
    if(!phased)return fallback?fallback.feed({deltaX,deltaY,timeStamp})==='track':false;
    if(!touching){if(!momentum){early.push([timeStamp,deltaX,deltaY]);if(early.length>8)early.shift();}return false;}
    if(mode==='pending'){ax+=deltaX;ay+=deltaY;if(Math.abs(ax)+Math.abs(ay)<5)return false;
     if(Math.abs(ax)<=Math.abs(ay)){if(Math.abs(ay)>24)mode='skip';return false;}
     if(!accept()){mode='skip';return false;}
     mode='track';offset=-ax;samples=[[timeStamp,-ax]];start();move(offset);return true;}
    if(mode!=='track')return false;
    offset-=deltaX;samples.push([timeStamp,-deltaX]);if(samples.length>40)samples.shift();move(offset);return true;},
   get state(){return mode;}};
 }
 // Past the first or last space the page gives way less and less, never more than a bit over half the width.
 const rubber=(x,w)=>Math.sign(x)*(1-1/(Math.abs(x)*.55/w+1))*w;
 if(typeof module!=='undefined'&&module.exports){module.exports={createGesture,rubber};return;}
 if(new URLSearchParams(location.search).has('tool'))return;

 const side=document.getElementById('sidebar'),scroll=side?.querySelector('.sidebar-scroll'),list=document.getElementById('tabs');if(!scroll||!list)return;
 const GAP=14,doc=document.documentElement;
 const reduced=()=>doc.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 let state=null,previews=new Map(),layer=null,strip=null,top=0,inset=0,base=null,origin=0,shift=0,frame=0,settling=null,asked=0;
 const kept=new Map(); // the last look of a space, for swiping out of Private, where the other spaces' icons are not known
 const width=()=>scroll.clientWidth||240,order=()=>[...document.getElementById('space-picker').options].map(o=>o.value);
 const beside=step=>{const o=order(),i=o.indexOf(base);return i<0?undefined:o[i+step];};

 function bare(el){el.setAttribute('aria-hidden','true');el.removeAttribute('id');for(const x of el.querySelectorAll('[id]'))x.removeAttribute('id');for(const x of el.querySelectorAll('button,[tabindex]'))x.tabIndex=-1;return el;}
 function page(rows){const p=document.createElement('div');p.className='space-page';p.append(...rows);return p;}
 // What sits under the tabs (the Archived row) belongs to the page that slides, too.
 const below=()=>{const out=[];for(let el=list.nextElementSibling;el;el=el.nextElementSibling)if(!el.hidden)out.push(el.cloneNode(true));return out;};
 function currentPage(){return bare(page([...list.children].map(x=>x.cloneNode(true)).concat(below())));}
 // Rows of a space that is not on screen, drawn by the same code as the real ones (renderer.js).
 function otherPage(id){
  if(id==='private'){const p=page([]);p.classList.add('is-private');const text=document.createElement('span');text.textContent=window.prismLocale?.t?.('Private')||'Private';p.append(icon('lock'),text);return bare(p);}
  const data=previews.get(id);if(!data)return kept.get(id)?.cloneNode(true)||page([]);
  if(state.space==='private'&&kept.has(id))return kept.get(id).cloneNode(true);
  const tabs=[...data.tabs].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)),rows=[];
  tabs.forEach((t,i)=>{if(t.group&&tabs[i-1]?.group!==t.group){const known=groupHeads.has(t.group);rows.push(groupHead(t,tabs.filter(x=>x.group===t.group).length).cloneNode(true));if(!known)groupHeads.delete(t.group);}
   const row=tabRow(t);row.classList.toggle('selected',t.id===data.activeId);if(t.id===data.activeId)row.classList.remove('group-folded');rows.push(row);});
  return bare(page(rows.concat(below())));}
 // The layer is as wide as the sidebar, so pages leave at its edges and not at the list's. In a scrolled list the page of
 // another space sits where that shorter or longer list will be.
 const listTop=()=>list.offsetTop-scroll.scrollTop;
 function fill(){if(!strip)return;const w=width()+GAP;strip.replaceChildren();
  for(const step of [-1,0,1]){const id=step?beside(step):base;if(!id)continue;const p=!step&&id===state.space?currentPage():otherPage(id);p.style.cssText=`left:${step*w+inset}px;width:${width()}px;top:${top}px`;strip.append(p);
   if(step&&scroll.scrollTop)p.style.top=list.offsetTop-Math.min(scroll.scrollTop,Math.max(0,list.offsetTop+p.offsetHeight+12-scroll.clientHeight))+'px';}}
 function open(){
  if(!layer){const a=side.getBoundingClientRect(),b=scroll.getBoundingClientRect();layer=document.createElement('div');layer.className='space-pager';layer.setAttribute('aria-hidden','true');strip=document.createElement('div');strip.className='space-pages';layer.append(strip);
   top=listTop();inset=b.left-a.left;layer.style.top=b.top-a.top+'px';layer.style.height=b.height+'px';}
  if(!layer.isConnected){side.append(layer);scroll.classList.add('paging');}fill();}
 function settleDown(){if(!layer)return;settling=null;layer.remove();layer=strip=null;scroll.classList.remove('paging');base=null;origin=shift=0;window.prismSpaceSwipe=null;}
 const visualX=()=>{const m=new DOMMatrix(getComputedStyle(strip).transform);return m.e;};
 const draw=()=>{frame=0;if(strip)strip.style.transform=`translateX(${shift}px)`;};
 function ask(){const n=++asked;act('space-preview').then(all=>{if(n!==asked||!Array.isArray(all))return;previews=new Map(all.map(x=>[x.id,x]));if(strip&&!settling)fill();}).catch(()=>{});}

 function start(){
  if(reduced())return;
  // Fingers down again while the last swipe is still gliding: carry on from exactly where it is.
  if(settling){const x=visualX(),to=settling.to;settling.anim.cancel();if(settling.next){base=settling.next;origin=x-to;}else origin=x;settling=null;}
  else{base=state.space;origin=0;}
  open();ask();}
 // A light tick under the fingers where letting go would change the space, and again on the way back.
 let past=false;function tick(next){if(next===past)return;past=next;act('haptic');}
 function move(offset){const w=width();{const dir=offset>0?1:-1;tick(Math.abs(offset)>=w*.4&&!!beside(-dir));}if(reduced()){window.prismSpaceStrip?.track(offset/w);return;}
  const x=origin+offset;shift=beside(x<0?1:-1)?Math.max(-w-GAP,Math.min(w+GAP,x)):rubber(x,w);if(!frame)frame=requestAnimationFrame(draw);
  if(base===state.space)window.prismSpaceStrip?.track(shift/(w+GAP));}
 function end(dir,offset,v){
  past=false;
  if(reduced()){const o=order(),next=dir?o[o.indexOf(state.space)+(dir<0?1:-1)]:undefined;window.prismSpaceStrip?.release(!!next);if(next)act('space',next);return;}
  if(!strip)return;if(frame){cancelAnimationFrame(frame);draw();}
  const w=width()+GAP,next=dir?beside(dir<0?1:-1):undefined,to=next?dir*w:0,from=shift,pending=base!==state.space;
  window.prismSpaceStrip?.release(!!next);
  if(next){if(base===state.space&&base!=='private')kept.set(base,currentPage());if(kept.size>12)kept.delete(kept.keys().next().value);window.prismSpaceSwipe={dir};act('space',next);}
  // The curve starts at four times its average speed, so this length lets the page leave at the speed of the fingers.
  const left=Math.abs(to-from),speed=Math.max(.35,Math.sign(v)===Math.sign(to-from)?Math.abs(v):0),duration=left<1?1:Math.max(180,Math.min(420,4*left/speed));
  strip.style.transform=`translateX(${to}px)`;
  const anim=strip.animate([{transform:`translateX(${from}px)`},{transform:`translateX(${to}px)`}],{duration,easing:'cubic-bezier(.2,.8,.2,1)'}),mine=settling={anim,next,to};
  anim.onfinish=()=>{if(settling!==mine)return;const goal=next||(pending?base:null);
   if(!goal||state.space===goal){settleDown();return;}
   mine.goal=goal;setTimeout(()=>{if(settling===mine)settleDown();},1500);};}

 const gestures=()=>!!state?.settings.trackpadGestures&&!window.tabsDragging&&!window.favoritesDragging;
 const fallback=PrismSwipe.createSwipe({threshold:70,accept:gestures,start,move,end:(dir,offset,v)=>end(dir,offset,v)});
 const gesture=createGesture({width,start,move,end,fallback});
 window.prism.onScrollPhase?.(code=>gesture.phase(code));
 window.prism.onState(s=>{const was=state?.space;state=s;if(!layer||was===s.space)return;
  // Private has no bookmarks, so the list can move up or down when it opens or closes: the pages glide along with it.
  requestAnimationFrame(()=>{if(!layer)return;const now=listTop();if(now!==top){for(const p of strip.children)p.style.top=now+'px';strip.animate([{translate:`0 ${top-now}px`},{translate:'0 0'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});top=now;}});
  if(settling?.goal===s.space)requestAnimationFrame(()=>{if(settling?.goal===s.space)settleDown();});});
 side.addEventListener('wheel',event=>{if(event.ctrlKey||event.target.closest('input,textarea,select,[contenteditable]'))return;
  const natural=state?.naturalScroll!==false;if(gesture.wheel({deltaX:natural?event.deltaX:-event.deltaX,deltaY:event.deltaY,timeStamp:event.timeStamp},gestures))event.preventDefault();},{passive:false});
})(typeof window!=='undefined'?window:globalThis);
