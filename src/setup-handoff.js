// From setup into the browser. The small Prism on setup's page is the browser you were making, so it does not fade away:
// it grows into the real one. Its frame opens to the window's edges, its sidebar becomes the sidebar and its page the
// page, and every picture is measured against the window as it is at that moment, so it holds at any size and while the
// window itself grows. This file leads that growth as well: with each picture it asks for the next bit of window
// (welcome-flow.cjs), so a page that is held up for a moment never stands in a window that has run ahead of it. Out of the middle of the small page comes the glass prism; it turns
// as it comes nearer and falls into its place on the start page, with the same tick it will have under the hand, and the
// light goes through it. A key or a click hurries it along. onboarding.js decides when this runs, and not at all with
// Reduce Motion or when a page is in front.
(function(root){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,p)=>a+(b-a)*p,ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 const box=(a,b,p)=>({x:mix(a.x,b.x,p),y:mix(a.y,b.y,p),w:mix(a.w,b.w,p),h:mix(a.h,b.h,p)});
 // How far the small Prism has grown after t seconds: it starts from rest and comes to rest, with no end to run into.
 const GROW=8.6,grown=t=>t<=0?0:1-Math.exp(-GROW*t)*(1+GROW*t);
 // The prism's way: out of the page with a small spring, then over to its place while it comes nearer. near is its size
 // (1 in its place), way how far along it is, lift the height of its arc, turns in quarter turns (ends on a rest).
 // The window is as large as the browser a little before the small Prism is.
 const WIDE=.46,SOFT=130,widened=t=>t>=WIDE?1:ease(t/WIDE);
 const OUT=.07,LEAVE=.25,LAND=1.06,SMALL=.42,TURNS=5;
 function flight(t){const s=t-OUT;if(s<=0)return {near:0,way:0,lift:0,turns:-TURNS,nod:0,done:false};
  const pop=SMALL*(1-Math.exp(-13*s)*Math.cos(15*s)),x=clamp((t-LEAVE)/(LAND-LEAVE)),u=ease(x)*.45+x*.55,way=1-Math.pow(1-u,2.5),arc=Math.sin(Math.PI*way);
  const q=-TURNS*Math.pow(1-clamp(s/(LAND-OUT)),2.1),hold=ease((q+1.6)/1.1),seat=q-.55*Math.sin(Math.PI*2*q)/(Math.PI*2);
  return {near:mix(pop,1,way)+arc*.05,way,lift:arc,turns:mix(q,seat,hold),nod:-arc*.13,done:t>=LAND};}
 // The window grew by this much since the start; grow says how much of that went to the left and to the top, so what
 // stood still on the screen still does.
 const shifted=(r,dx,dy)=>({...r,x:r.x+dx,y:r.y+dy});

 // What is slow the first time, done while nothing moves yet: the glass's shader and the sound card. Resolves when both
 // are there, or after at most this long; without the live glass its still picture makes the same way.
 function prepare(most=900){const L=root.PrismLive,quiet=!L||L.still?.();if(!quiet)L.hold(true);
  return Promise.race([Promise.resolve(quiet||L.warm()).then(()=>new Promise(r=>setTimeout(()=>{root.PrismTick?.warm();r();}))),new Promise(r=>setTimeout(r,most))]).catch(()=>{});}
 // grow: left and top, and step(part) when the window grows too.
 function run({setup,plan,grow={left:.5,top:.5},start}){
  const $=id=>document.getElementById(id),sidebar=$('sidebar'),main=document.querySelector('main'),welcome=$('welcome'),header=main.querySelector(':scope>header'),shell=setup.querySelector('.setup-shell');
  const at=el=>{const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};},W0=innerWidth,H0=innerHeight;
  const from={frame:at(plan),side:at(plan.querySelector('.fr-plan-side')),page:at(plan.querySelector('.fr-plan-page')),shell:at(shell)},wide0=from.frame.w/(plan.currentCSSZoom||1),tall0=from.frame.h/(plan.currentCSSZoom||1),zoom=from.frame.w/wide0;
  const set=(el,props)=>{for(const [k,v]of Object.entries(props))el.style[k]=v;};
  // ---- Under the real parts: the window's glass and the frame that opens. Over them: the small Prism's own drawing and
  // the glass prism. The real sidebar and page lie in between, drawn small.
  const under=document.createElement('div'),frame=document.createElement('i'),glow=document.createElement('i'),over=document.createElement('div'),mini=plan.cloneNode(true),leaf=document.createElement('i');under.className='handoff-under';frame.className='handoff-frame';over.className='handoff-over';glow.className='handoff-glow';under.append(glow,frame);over.append(leaf,mini);
  mini.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));under.style.setProperty('--plan',getComputedStyle(plan).getPropertyValue('--plan')||'var(--accent)');document.body.prepend(under);setup.append(over);
  // The small page's own colour stays exactly on the page that grows out of it.
  {const page=getComputedStyle(plan.querySelector('.fr-plan-page'));set(leaf,{position:'fixed',backgroundColor:page.backgroundColor,backgroundImage:page.backgroundImage});set(mini.querySelector('.fr-plan-page'),{background:'none',boxShadow:'none'});}
  const wide=document.documentElement.dataset.welcome==='window';under.toggleAttribute('data-glass',wide);
  set(shell,{position:'fixed',margin:'0',left:from.shell.x+'px',top:from.shell.y+'px',width:from.shell.w+'px',height:from.shell.h+'px'});set(plan,{visibility:'hidden'});
  set(mini,{position:'fixed',left:'0',top:'0',margin:'0',width:wide0+'px',height:tall0+'px',transformOrigin:'0 0'});
  set(sidebar,{transformOrigin:'0 0',willChange:'transform,opacity',backgroundColor:'transparent'});set(main,{backgroundColor:'transparent'});
  // ---- The glass
  const V=300,L=root.PrismLive,view=L&&!L.still?.()&&L.ready()?L.view(V,'large',Math.min(2,devicePixelRatio||1)):null;let glass=null;
  if(start){if(view&&L.paint(view,0,0,0)){glass=view.canvas;}else{glass=document.createElement('img');glass.src=start.picture();glass.width=glass.height=V;}
   set(glass,{position:'fixed',left:'0',top:'0',transformOrigin:'50% 50%',opacity:'0'});over.append(glass);start.wait();}
  delete document.documentElement.dataset.welcome;setup.dataset.leaving='';
  const fades=[...shell.children].map(el=>el.animate([{opacity:1},{opacity:0}],{duration:150,easing:'ease-out',fill:'forwards'}));

  function draw(t){const dx=(innerWidth-W0)*grow.left,dy=(innerHeight-H0)*grow.top,p=grown(t),W=innerWidth,H=innerHeight;
   set(shell,{left:from.shell.x+dx+'px',top:from.shell.y+dy+'px'});
   const f=box(shifted(from.frame,dx,dy),{x:0,y:0,w:W,h:H},p),round=mix(18*zoom,16,p);set(glow,{opacity:String(.5*(1-ease(t/.5)))});if(grow.step){const u=clamp(t/(WIDE+.12));under.style.setProperty('--soft',Math.round(SOFT*4*u*(1-u))+'px');}set(frame,{left:f.x+'px',top:f.y+'px',width:f.w+'px',height:f.h+'px',borderRadius:round+'px',opacity:String(1-ease((p-.5)/.5))});
   // The small Prism's own drawing goes with its frame while it gives way to the real parts.
   set(mini,{transform:`translate(${f.x}px,${f.y}px) scale(${f.w/wide0})`,opacity:String(1-ease(t/.13))});
   const w=sidebar.offsetWidth,s=box(shifted(from.side,dx,dy),{x:sidebar.offsetLeft,y:sidebar.offsetTop,w,h:H},p),k=s.w/w;
   set(sidebar,{transform:`translate(${s.x-sidebar.offsetLeft}px,${s.y-sidebar.offsetTop}px) scale(${k})`,clipPath:`inset(0 0 max(0px,100% - ${s.h/k}px) 0 round ${round/k}px 0 0 ${round/k}px)`,opacity:String(ease((t-.07)/.17))});
   // Measured from the page's own top left corner, so a window that grows between two frames doesn't pull it wider.
   const a={x:main.offsetLeft+welcome.offsetLeft,y:main.offsetTop+welcome.offsetTop,w:welcome.offsetWidth,h:welcome.offsetHeight},c=box(shifted(from.page,dx,dy),a,p);
   set(welcome,{clipPath:`inset(${c.y-a.y}px calc(100% - ${c.x+c.w-a.x}px) calc(100% - ${c.y+c.h-a.y}px) ${c.x-a.x}px round ${mix(12*zoom,13,p)}px)`});set(leaf,{left:c.x+'px',top:c.y+'px',width:c.w+'px',height:c.h+'px',borderRadius:mix(12*zoom,13,p)+'px',opacity:String(1-ease(t/.3))});if(header)set(header,{opacity:String(ease((p-.7)/.3))});
   if(!glass)return true;const g=flight(t),to=start.box();if(!to)return g.done;const mid={x:from.page.x+dx+from.page.w/2,y:from.page.y+dy+from.page.h/2},size=to.size*g.near;
   if(view)L.paint(view,g.turns*Math.PI/2,g.nod,0);const full=view?V*(1+L.geo.PAD*2):V;
   set(glass,{width:full+'px',height:full+'px',transform:`translate(${mix(mid.x,to.x+to.size/2,g.way)-full/2}px,${mix(mid.y,to.y+to.size/2,g.way)-g.lift*34-full/2}px) scale(${Math.max(.001,size/V)})`,opacity:String(g.near>0?ease((t-OUT)/.05):0)});return g.done;}

  return new Promise(done=>{let t=0,last=performance.now(),rate=1,calm=0,size='',landed=!glass,lighted=!glass,over1=false,asked=grow.step?0:1,asking=false;const hurry=()=>{rate=5;};
   for(const type of ['keydown','pointerdown'])addEventListener(type,hurry,true);
   // One step at a time: the next is asked for when the window has taken the last one.
   function widen(){const g=widened(t);if(asking||g<=asked)return;asked=g;asking=true;Promise.resolve(grow.step(g)).catch(()=>{}).then(()=>{asking=false;});}
   function finish(){if(over1)return;over1=true;L?.hold?.(false);for(const type of ['keydown','pointerdown'])removeEventListener(type,hurry,true);
    for(const el of [sidebar,main,welcome,header,shell,plan])if(el)for(const k of ['transform','transformOrigin','clipPath','opacity','willChange','backgroundColor','position','left','top','width','height','margin','visibility'])el.style[k]='';
    under.remove();delete setup.dataset.leaving;setup.hidden=true;for(const a of fades)a.cancel();over.remove();done();}
   function step(now){if(over1)return;t+=Math.min(.05,(now-last)/1000)*rate;last=now;const there=draw(t);widen();
    // The light sets out a moment before the glass has settled, so it reaches the glass just as it is there.
   if(!lighted&&t>LAND-.15){lighted=true;start?.light();}
   if(!landed&&there){landed=true;start.land();root.PrismTick?.play({speed:4});glass.animate([{opacity:1},{opacity:0}],{duration:140,delay:40,easing:'ease-out',fill:'both'});}
    const now2=innerWidth+'x'+innerHeight;calm=now2===size?calm+1:0;size=now2;
    // The window has stopped growing and everything is where the page itself would put it.
    if(t>(glass?LAND+.2:.9)&&calm>3&&asked>=1&&!asking){finish();return;}requestAnimationFrame(step);}
   root.PrismTick?.ready();draw(0);requestAnimationFrame(now=>{last=now;step(now);});
   // A window that is not being drawn (hidden, minimised) must not keep setup on the screen.
   setTimeout(()=>{start?.land();finish();},4000);});}

 const api={run,prepare,grown,widened,flight,box,LAND};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismHandoff=api;
})(typeof window!=='undefined'?window:globalThis);
