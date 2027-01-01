/* Prism Handbook: lays the pages in a book and turns them. Nothing here writes HTML from data: pages are made on the
   server, and a sheet in the air is made of copies of them. */
(()=>{'use strict';
const root=document.documentElement;root.classList.add('on');
const TURN=440,STRIPS=10,MAX=4,calm=matchMedia('(prefers-reduced-motion: reduce)');
const el=(tag,cls,parent)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(parent)parent.append(e);return e;};
function start(){
 const book=document.querySelector('.book'),stage=document.querySelector('.stage'),live=document.querySelector('.live'),tabs=[...document.querySelectorAll('.tabs a')],pages=[...book.querySelectorAll('.page')],say=book.dataset;
 const floor=el('div','floor'),bl=el('div','board l'),br=el('div','board r'),el_=el('div','edge l'),er=el('div','edge r');book.prepend(floor,bl,br,el('div','spine'));bl.append(el_);br.append(er);
 const castL=el('div','cast l',book),castR=el('div','cast r',book),air=el('div','air',book),sky=el('div','',air);air.setAttribute('aria-hidden','true');air.inert=true;
 const arrow=dir=>{const b=el('button','turn '+dir,book);b.type='button';b.setAttribute('aria-label',say[dir]);b.title=say[dir];const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 16 16');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',dir==='next'?'M5.5 2.5 11 8l-5.5 5.5':'M10.5 2.5 5 8l5.5 5.5');s.append(p);b.append(s);b.addEventListener('click',()=>go(at+(dir==='next'?1:-1)));return b;};
 const prev=arrow('prev'),next=arrow('next');

 // A leaf is a sheet of paper: pages 2k and 2k+1 in a spread, one page with a plain back when pages are shown singly.
 // `at` is how many leaves lie on the left.
 let single=false,at=0,u=10,shownL=null,shownR=null;
 const front=k=>single?pages[k]:pages[2*k],back=k=>single?null:pages[2*k+1],leaves=()=>single?pages.length:Math.ceil(pages.length/2),last=()=>single?pages.length-1:leaves();
 const placeOf=i=>single?i:Math.ceil(i/2),pageAt=()=>single?at:Math.max(0,2*at-1);
 const stiff=k=>single?k===0||k>=pages.length-2:k===0||k===leaves()-1;

 // ---- what lies still under the sheets in the air
 function lie(l,r){if(l!==undefined)shownL=l;if(r!==undefined)shownR=r;for(const p of pages)p.classList.toggle('show',p===shownL||p===shownR);}
 const settle=()=>lie(single||!at?null:back(at-1),at<leaves()?front(at):null);
 // The photos on the next and the last page are ready before they are seen.
 const ready=()=>{for(let k=at-2;k<=at+1;k++)for(const p of[front(k),back(k)])p&&p.querySelector('img')?.decode().catch(()=>{});};
 function dress(){const n=leaves(),shut=at===0?'first':at===last()&&(!single)?'last':single&&at===last()?'last':'';book.dataset.at=shut;root.toggleAttribute('data-shut',!!shut);root.toggleAttribute('data-single',single);
  book.style.transform=single||!shut?'':`translateX(${shut==='first'?-26:26}rem)`;
  el_.style.width=(.1+.45*at/n).toFixed(2)+'rem';er.style.width=(.55-.45*at/n).toFixed(2)+'rem';prev.hidden=at===0;next.hidden=at===last();
  const open=[shownL,shownR].filter(Boolean),ch=(single?[pages[at]]:[back(at-1),front(at)]).map(p=>p&&p.dataset.chapter).filter(Boolean);const now=ch.at(-1);for(const a of tabs)a.dataset.chapter===now?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current');return open;}
 // The address is written whole: the book lives at an address with no path (prism-notes://handbook), where "#page"
 // alone is not resolved the way it is on the web.
 const here=()=>location.href.split('#')[0],mark=()=>{const i=location.href.indexOf('#');if(i<0)return '';try{return decodeURIComponent(location.href.slice(i+1));}catch{return '';}};
 const openPages=()=>(single?[pages[at]]:[at?back(at-1):null,at<leaves()?front(at):null]).filter(Boolean);
 function tell(){const o=openPages();live.textContent=o.filter(p=>p.dataset.label).map(p=>{const i=pages.indexOf(p);return p.classList.contains('cover')?p.dataset.label:`${say.page} ${i}: ${p.dataset.label}`;}).join('. ');
  const id=(o.find(p=>p.dataset.chapter)||o[o.length-1]).id;if(!(mark()&&o.some(p=>p.id===mark())))try{history.replaceState(null,'',id==='cover'?here():here()+'#'+id);}catch{}}

 // ---- a sheet in the air
 const sheets=[];let raf=0,then=0,first=0;
 const copy=p=>{const c=p.cloneNode(true);c.removeAttribute('id');c.classList.remove('show','fresh');for(const e of c.querySelectorAll('[id]'))e.removeAttribute('id');return c;};
 function sheet(k,dir,fine){const hard=stiff(k),n=hard?1:fine?STRIPS:4,W=52*u,cut=i=>i===n?W:Math.round(i*W/n),lap=hard?0:1.2,leaf=el('div','leaf'+(hard?' stiff':'')),strips=[];let host=leaf;
  for(let i=0;i<n;i++){const s=el('div','strip',host);const w=cut(i+1)-cut(i);s.style.width=w+'px';s.style.left=i?cut(i)-cut(i-1)+'px':'0';const mk=(cls,page,x)=>{const f=el('div','face '+cls,s);f.style.right=(i<n-1?-lap:0)+'px';if(page){const c=copy(page);c.style.left=x+'px';f.append(c);}else el('div','plain',f);return el('div','shade',f);};
   strips.push({s,a:mk('a',front(k),-cut(i)),b:mk('b',back(k),cut(i+1)-W+(i<n-1?lap:0))});host=s;}
  sky.append(leaf);const o={k,leaf,strips,p:dir>0?0:1,dir,wait:0,n};sheets.push(o);return o;}
 const ease=t=>t<.5?2*t*t*(1+.0*t):1-Math.pow(-2*t+2,2)/2;
 const dark=a=>{const s=Math.sin(a*Math.PI/180);return[(s*.17).toFixed(3),(s*.1).toFixed(3)];};
 function pose(o){const p=ease(Math.max(0,Math.min(1,o.p))),base=180*p,bend=o.n>1?74*Math.sin(2*Math.PI*p)+(o.dir>0?26:-26)*Math.sin(Math.PI*p):0;let was=0;
  o.strips.forEach((q,i)=>{const a=Math.max(0,Math.min(180,base+bend*((i+.5)/o.n-.42)));const e=i<o.n-1?Math.max(0,Math.min(180,base+bend*((i+1)/o.n-.42))):a,d=o.n>1?Math.max(0,Math.min(180,base+bend*(i/o.n-.42))):a;q.s.style.transform=`${i?'':`translateZ(${(p<.5?first-o.k:o.k-first-60)*.4}px) `}rotateY(${was-a}deg)`;was=a;
   // Light falls from the upper left: each strip is shaded from its own tilt to its neighbour's, so the sheet looks round.
   const A=dark(d),B=dark(e);q.a.style.background=`linear-gradient(90deg,rgb(70 62 48/${A[0]}),rgb(70 62 48/${B[0]}))`;q.b.style.background=`linear-gradient(270deg,rgb(70 62 48/${A[1]}),rgb(70 62 48/${B[1]}))`;});
  if(single)o.leaf.style.opacity=p>.5?Math.max(0,1-(p-.5)*2.6):1;
  return p;}
 function frame(now){const dt=Math.min(40,now-then);then=now;let L=0,R=0;
  for(const o of [...sheets]){if(o.wait>0){o.wait-=dt;pose(o);continue;}o.p+=o.dir*dt/TURN;
   if(o.dir>0?o.p>=1:o.p<=0){if(o.n===1)delete book.dataset.from;sheets.splice(sheets.indexOf(o),1);o.leaf.remove();if(o.dir>0){if(!single)lie(back(o.k));}else lie(undefined,front(o.k));continue;}
   const p=pose(o),s=Math.sin(Math.PI*p);if(p<.62)R=Math.max(R,s*(1-p*.6));if(p>.38)L=Math.max(L,s*(.4+p*.6));}
  castL.style.opacity=(L*.5).toFixed(3);castR.style.opacity=(R*.5).toFixed(3);
  if(sheets.length)raf=requestAnimationFrame(frame);else{raf=0;settle();ready();}}
 function drop(){cancelAnimationFrame(raf);raf=0;for(const o of sheets)o.leaf.remove();sheets.length=0;delete book.dataset.from;castL.style.opacity=castR.style.opacity=0;}

 // ---- going somewhere. A turn can be joined or reversed by the next at any moment.
 function go(to,{still=false,quiet=false}={}){to=Math.max(0,Math.min(last(),to));if(to===at&&!still)return;closeZoom();const was=at,dir=to>was?1:-1;at=to;
  if(still||calm.matches){drop();settle();dress();ready();if(!still)for(const p of openPages()){p.classList.remove('fresh');void p.offsetWidth;p.classList.add('fresh');}if(!quiet)tell();return;}
  for(const o of sheets){const want=o.k<to?1:-1;if(want!==o.dir){o.dir=want;o.wait=0;}}
  let ks=[];for(let k=Math.min(was,to);k<Math.max(was,to);k++)if(!sheets.some(o=>o.k===k))ks.push(k);if(dir<0)ks.reverse();
  // A long way is a riffle: a few sheets stand for all of them, the first and the last being the real ones.
  if(ks.length>MAX){const pick=new Set();for(let i=0;i<MAX;i++)pick.add(ks[Math.round(i*(ks.length-1)/(MAX-1))]);ks=[...pick];}
  ks.forEach((k,i)=>{sheet(k,dir,ks.length<3).wait=i*(ks.length>1?52:0);});if(!single&&(was===0||was===last()))book.dataset.from=was?'last':'first';first=Math.min(...sheets.map(o=>o.k));for(const o of sheets)pose(o);
  if(dir>0)lie(undefined,to<leaves()?front(to):null);else lie(single||!to?null:back(to-1),single?undefined:undefined);
  dress();if(!quiet)tell();if(!raf){then=performance.now();raf=requestAnimationFrame(frame);}}

 // ---- size: two pages when there is room, one when there is not
 function fit(){const W=innerWidth,H=innerHeight,m=W<1000?16:28,two=Math.min((W-m)/106.2,(H-m)/68.2),one=Math.min((W-m)/71.6,(H-m)/64.6),was=single;const mid=pageAt();
  single=!(two>=7.9&&two>=one*.8);u=Math.min(17,Math.max(5.5,single?one:two));root.style.fontSize=u+'px';
  if(was!==single){drop();at=Math.max(0,Math.min(last(),placeOf(mid)));pen();}else if(sheets.length)drop();settle();dress();ready();}

 // ---- handwriting beside a photo. The column is narrow: when a word does not fit it, the photo first gives up a
 // little room, and then the note is written smaller until the word fits. Sizes are in rem, so they hold at any window.
 function pen(){for(const p of pages){const n=p.querySelector('.aside .note'),low=p.querySelector('.low');if(!n||!low)continue;const wide=()=>n.scrollWidth>n.clientWidth+1;
  n.style.fontSize='';n.classList.remove('split');low.classList.remove('roomy');if(!wide())continue;low.classList.add('roomy');
  for(let s=1.8;wide()&&s>=1.35;s-=.09)n.style.fontSize=s.toFixed(2)+'rem';if(wide())n.classList.add('split');}}

 // ---- a photo, closer
 let zoom=null,from=null;
 function openZoom(a){if(zoom)return;from=a;zoom=el('button','zoom');zoom.type='button';zoom.setAttribute('aria-label',`${say.close}: ${a.getAttribute('aria-label')}`);const s=el('span','',zoom),im=a.querySelector('img').cloneNode();s.append(im);el('i','',s);document.body.append(zoom);stage.inert=true;zoom.focus({preventScroll:true});
  zoom.addEventListener('click',closeZoom);if(!calm.matches)s.animate([{transform:move(s,a)},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});}
 const move=(s,a)=>{const b=s.getBoundingClientRect(),c=a.getBoundingClientRect();return`translate(${c.x+c.width/2-b.x-b.width/2}px,${c.y+c.height/2-b.y-b.height/2}px) scale(${c.width/b.width})`;};
 function closeZoom(){if(!zoom)return;const z=zoom,a=from;zoom=from=null;stage.inert=false;a.focus({preventScroll:true,focusVisible:false});z.classList.add('out');z.style.pointerEvents='none';const s=z.firstChild;if(calm.matches)z.remove();else s.animate([{transform:'none'},{transform:move(s,a)}],{duration:190,easing:'cubic-bezier(.4,0,.4,1)',fill:'forwards'}).finished.then(()=>z.remove(),()=>z.remove());}

 // ---- hands
 addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;const k=e.key;if(k==='Escape'&&zoom){e.preventDefault();closeZoom();}
  else if(k==='ArrowRight'||k==='PageDown')go(at+1);else if(k==='ArrowLeft'||k==='PageUp')go(at-1);else if(k==='Home')go(0);else if(k==='End')go(last());else return;e.preventDefault();});
 // The page itself turns too: right half forward, left half back. Words can still be selected.
 let px=0,py=0;book.addEventListener('pointerdown',e=>{px=e.clientX;py=e.clientY;});
 book.addEventListener('click',e=>{const a=e.target.closest('a');if(a){if(a.classList.contains('photo')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();openZoom(a);}return;}
  if(e.target.closest('button')||!e.target.closest('.page')||!getSelection().isCollapsed||Math.hypot(e.clientX-px,e.clientY-py)>6)return;
  const r=(single?pages[at]:book).getBoundingClientRect(),x=(e.clientX-r.x)/r.width;go(at+(at===0?1:at===last()?-1:single?(x<.25?-1:1):x<.5?-1:1));});
 // Two fingers: one swipe, one page. The tail of the swipe is let go by.
 let sum=0,held=0,seen=0,low=0;addEventListener('wheel',e=>{const x=Math.abs(e.deltaX),now=e.timeStamp;if(e.ctrlKey||x<=Math.abs(e.deltaY))return;e.preventDefault();
  // Quiet for a moment, or a fresh push while the last one is dying down: that is a new swipe.
  if(now-seen>130||held&&now-held>260&&x>low*2+12){sum=0;held=0;}seen=now;low=held?Math.min(low,x):x;if(held)return;sum+=e.deltaX;if(Math.abs(sum)>42){held=now;low=x;go(at+Math.sign(sum));}},{passive:false});
 let tx=null,ty=0;addEventListener('touchstart',e=>{tx=e.touches.length===1?e.touches[0].clientX:null;ty=e.touches[0].clientY;},{passive:true});addEventListener('touchend',e=>{if(tx===null)return;const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;tx=null;if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.5)go(at-Math.sign(dx));},{passive:true});
 // A link to a page of the book (a chapter tab, a line of the contents) turns to it.
 addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(!a||e.defaultPrevented)return;const i=pages.findIndex(p=>p.id===a.getAttribute('href').slice(1));if(i<0)return;e.preventDefault();go(placeOf(i));});
 const byHash=()=>{const i=pages.findIndex(p=>p.id===mark());return i<0?-1:placeOf(i);};
 addEventListener('hashchange',()=>{const n=byHash();if(n>=0&&n!==at)go(n);});
 let soon=0;addEventListener('resize',()=>{cancelAnimationFrame(soon);soon=requestAnimationFrame(fit);});

 fit();pen();document.fonts?.ready.then(pen);const n=byHash();if(n>0){go(n,{still:true,quiet:true});}scrollTo(0,0);requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.add('ready')));
}
document.readyState==='loading'?addEventListener('DOMContentLoaded',start):start();
})();
