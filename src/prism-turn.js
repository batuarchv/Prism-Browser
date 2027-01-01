// The start page's prism, turned by hand: drag it sideways, swipe over it with two fingers, or press it. It has four
// rests, one every quarter turn, because the pyramid looks the same there. Each rest it falls into moves the sites on the
// right one place along, and gives one tick under the finger with one small sound (prism-tick.js).
// This file knows turning only: where the prism stands between two rests, when it has fallen into the next one, and how
// it comes to rest. What a step does is start-page.js's business.
(function(root){
 'use strict';
 const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mod=(a,n)=>((a%n)+n)%n,ease=p=>p*p*(3-2*p);
 // A rest holds the prism a little and lets go in between: the glass lags behind the finger near a rest and catches up half way.
 const HOLD=.55,detent=q=>q-HOLD*Math.sin(TAU*q)/TAU;
 // The rest the prism is in, for a turn of q rests. It changes a little past half way, and back a little before it, so a
 // finger resting on the edge cannot tick twice.
 const PAST=.07,rest=(now,q)=>q>now+.5+PAST?Math.ceil(q-.5-PAST):q<now-.5-PAST?Math.floor(q+.5+PAST):now;
 // Where every site stands for a turn of q rests: the list is a ring, and a step to the right moves each site one place
 // down. They go one after another, each into the place the one before it has just left: the last one leaves the fan, the
 // rest follow from the bottom up, and the next one of the ring comes in at the top. Turning back runs the same way
 // backwards. slot is the place (0 at the top), seen how much of it shows, from the place it comes from.
 const WAVE=.44;
 function places(q,shown,pool){const n=Math.min(shown,pool),out=[];if(!n)return out;const base=Math.floor(q),f=q-base;
  if(pool<2||f<1e-6||f>1-1e-6){const at=pool<2?0:Math.round(q);for(let m=0;m<n;m++)out.push({item:mod(m-at,pool),slot:m,seen:1,from:m});return out;}
  for(let m=-1;m<n;m++){const wait=(n-1-m)/n*WAVE,p=ease(clamp((f-wait)/(1-WAVE),0,1)),seen=m<0?clamp(p*1.7-.7,0,1):m===n-1?clamp(1-p*1.7,0,1):1;
   // With no more sites than places, the one that leaves at the bottom is the one that comes in at the top.
   if(pool===n&&(m<0?f<.5:m===n-1&&f>=.5))continue;out.push({item:mod(m-base,pool),slot:m+p,seen,from:m});}
  return out;}
 // Where a push ends: in the rest it is in, or as many rests further as it has speed for.
 const settle=(now,q,speed)=>Math.abs(speed)<.9?now:clamp(Math.round(q+speed*.17),now-5,now+5);

 // surface: the grip over the glass. glass(): the still picture. size(): its width. step(dir,{by}) is called for each rest
 // it falls into (plain: only the glass was asked to turn) and may refuse (false) at an end. ready(quiet) is
 // called when a turn begins. move(q): the turn between rests. rest(): it stands still again.
 function create({surface,glass,size,step,move=()=>{},rest:still=()=>{},tick=()=>{},ready=()=>{},blocked=()=>false}){
  const live=()=>root.PrismLive,quiet=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  // q: the turn as it shows. want: the turn the hand asks for. at: the rest it is in. goal: the rest it is heading for.
  let q=0,want=0,v=0,at=0,goal=0,mode='rest',held=null,raf=0,last=0,silent=false,view=null,late=false,lean=0,leanTo=0,tilt=0,tiltTo=0,idle=0,axis='',spun=0,plain=false;
  const px=()=>clamp(size()*.3,54,92);
  // ---- The glass, drawn only while it moves; at rest the still picture is back.
  // Glass that is not ready yet is asked for and joins when it is, at a rest; the sites don't wait for it.
  function open(){if(view)return true;const L=live();if(!L||L.still?.())return false;if(!L.ready()){if(!late){late=true;L.warm().then(ok=>{if(ok)wake();else late=false;});}return false;}
   if(late&&mode!=='rest'&&Math.abs(q-Math.round(q))>.06)return false;late=false;const img=glass(),box=img?.offsetWidth;if(!box||!img.offsetParent)return false;
   const made=L.view(box,'large',Math.min(2,devicePixelRatio||1)),css=box*(1+L.geo.PAD*2);if(!L.paint(made,0,0,0))return false;view=made;const c=made.canvas;c.className='prism-live';c.setAttribute('aria-hidden','true');
   for(const [k,val]of Object.entries({position:'absolute',pointerEvents:'none',width:css+'px',height:css+'px',left:img.offsetLeft+box/2-css/2+'px',top:img.offsetTop+box/2-css/2+'px'}))c.style[k]=val;
   img.after(c);img.dataset.live='moving';return true;}
  function shut(){if(!view)return;const c=view.canvas;view=null;delete glass()?.dataset.live;c.style.opacity='0';setTimeout(()=>c.remove(),200);live()?.rest?.();}
  // Past an end the prism gives a little and comes back.
  const give=(w,a)=>{const d=w-a;return blocked(Math.sign(d))?a+Math.sign(d)*.34*(1-Math.exp(-Math.abs(d)/.34)):w;};
  function crossed(){for(let i=0;i<12;i++){const to=rest(at,q);if(to===at)return;const dir=Math.sign(to-at);if(step(dir,{plain})===false){want=q=at+clamp(q-at,-.34,.34);goal=at;return;}at+=dir;if(!silent)tick({dir,speed:Math.abs(v)});}}
  function frame(now){raf=0;const dt=Math.min(.04,(now-last)/1000||.016);last=now;const before=q;
   if(mode==='hand'||mode==='wheel'){const to=give(want,at);q=mode==='hand'?to:q+(to-q)*(1-Math.exp(-dt*42));v+=((q-before)/Math.max(dt,.004)-v)*Math.min(1,dt*26);}
   else if(mode==='settle'){for(let i=0;i<4;i++){const h=dt/4;v+=((goal-q)*270-v*26)*h;q+=v*h;}if(Math.abs(goal-q)<.0016&&Math.abs(v)<.02){q=goal;v=0;mode='rest';}}
   crossed();lean+=(leanTo-lean)*Math.min(1,dt*9);tilt+=(tiltTo-tilt)*Math.min(1,dt*9);
   const leaning=Math.abs(leanTo-lean)>.001||Math.abs(tiltTo-tilt)>.001;
   if(quiet()){if(mode==='settle'){q=goal;v=0;crossed();mode='rest';}move(at,false);}
   else{if(open())live().paint(view,detent(q)*Math.PI/2+lean,tilt,0);move(q,mode!=='rest');}
   if(mode!=='rest'||leaning){raf=requestAnimationFrame(frame);return;}
   silent=plain=false;if(!leanTo&&!tiltTo){lean=tilt=0;shut();}still();}
  const wake=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}};
  const release=speed=>{goal=blocked(Math.sign(speed))?at:settle(at,q,speed);mode='settle';wake();};

  // ---- The hand
  function begin(){silent=plain=false;ready();}
  const down=e=>{if(e.button!==0)return;e.preventDefault();surface.setPointerCapture(e.pointerId);begin();held={x:e.clientX,from:e.clientX,moved:0,trail:[[performance.now(),e.clientX]]};want=q;leanTo=tiltTo=0;mode='hand';v=0;surface.dataset.held='';wake();};
  const drag=e=>{if(!held){hover(e);return;}const dx=e.clientX-held.x;held.x=e.clientX;held.moved=Math.max(held.moved,Math.abs(e.clientX-held.from));held.trail.push([performance.now(),e.clientX]);if(held.trail.length>12)held.trail.shift();want+=dx/px();if(blocked(Math.sign(want-at)))want=clamp(want,at-1.2,at+1.2);wake();};
  const up=e=>{if(!held)return;const h=held;held=null;delete surface.dataset.held;if(e.type==='pointercancel'){release(0);return;}
   // A press without a drag is one step.
   if(h.moved<4){v=0;if(blocked(1)){release(0);return;}goal=at+1;mode='settle';wake();return;}
   const now=performance.now(),t=h.trail.find(p=>now-p[0]<90),speed=t&&now-t[0]>8?(e.clientX-t[1])/px()/((now-t[0])/1000):0;v=speed;release(speed);};
  function hover(e){if(e.pointerType==='touch'||quiet())return;const r=surface.getBoundingClientRect();leanTo=clamp((e.clientX-r.left)/r.width-.5,-.5,.5)*.3;tiltTo=clamp((e.clientY-r.top)/r.height-.5,-.5,.5)*.12;wake();}
  const leave=()=>{leanTo=tiltTo=0;if(view)wake();};
  surface.addEventListener('pointerdown',down);surface.addEventListener('pointermove',drag);surface.addEventListener('pointerup',up);surface.addEventListener('pointercancel',up);surface.addEventListener('pointerleave',leave);
  // Two fingers: to the right, or down the list, is a step to the right. One direction for the whole swipe; the swipe's
  // own run-out keeps turning it, and when that has gone quiet it falls into its rest.
  function wheel(e){if(e.ctrlKey||held)return false;const x=e.deltaX,y=e.deltaY;if(!axis)axis=Math.abs(x)>=Math.abs(y)?'x':'y';const d=axis==='x'?x:y;
   clearTimeout(idle);idle=setTimeout(()=>{axis='';spun=0;if(mode==='wheel')release(0);},110);
   if(mode!=='wheel'){if(Math.abs(d)<1)return true;begin();want=q;mode='wheel';spun=0;}
   spun+=Math.abs(d);want-=d*(e.deltaMode===1?16:1)/px()*.8;if(blocked(Math.sign(want-at)))want=clamp(want,at-1.2,at+1.2);
   if(Math.abs(d)<1.5&&spun>40&&Math.abs(want-at)<.4){release(0);return true;}wake();return true;}
  // One step without the hand: the arrow keys. They move the sites and the glass, and stay quiet. only: the glass alone.
  function nudge(dir,only=false){if(held||mode==='wheel')return false;if(mode==='rest'||plain!==only)ready(true);if(!only&&blocked(dir))return false;if(mode!=='settle')goal=at;goal=clamp(goal+dir,at-6,at+6);silent=true;plain=only;mode='settle';wake();return true;}
  // A new page starts from its first place.
  function reset(){clearTimeout(idle);cancelAnimationFrame(raf);raf=0;held=null;axis='';delete surface.dataset.held;q=want=v=0;at=goal=0;lean=leanTo=tilt=tiltTo=0;mode='rest';shut();}
  return {wheel,nudge,reset,stats:()=>({q,at,goal,mode,live:!!view,lean,held:!!held})};}

 const api={create,detent,rest,places,settle,HOLD,WAVE};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismTurn=api;
})(typeof window!=='undefined'?window:globalThis);
