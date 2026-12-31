// Messages (0.1.1): the short notes and the Undo offer. They used to sit at the bottom of the window, under the page (a
// page is a native view above everything this window draws), so with a site open nobody saw them. Now one small glass
// card comes up at the foot of the sidebar; with the sidebar hidden the same card floats over the page (message-window.cjs).
// Only one shows at a time. Push it to the left with two fingers, or drag it, and it goes.
(()=>{
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const root=document.documentElement,foot=document.querySelector('#sidebar .sidebar-bottom'),plain=document.getElementById('toast');if(!plain)return;
 const reduced=()=>root.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const spring=()=>window.prismMotion?.snap||'ease-out';
 let live=null,shown=null,timer=0;window.prism.onState(s=>{live=s;});
 const hiddenSide=()=>root.dataset.collapsed==='true'||root.dataset.compact==='hidden',page=()=>!!live?.tabs?.find(t=>t.id===live.activeId)?.url;
 function clear(el,dx=0){clearTimeout(timer);if(!el||el.hidden)return;if(shown===el)shown=null;if(el.dataset.away!==undefined){delete el.dataset.away;window.prism.action('message-hide');el.hidden=true;return;}
  for(const a of el.getAnimations())a.cancel();if(reduced()||document.hidden){el.hidden=true;return;}
  const from=el.style.translate||'none';el.animate([{opacity:1,translate:from},{opacity:0,translate:dx?`${dx}px 0`:'0 6px'}],{duration:130,easing:'cubic-bezier(.45,0,.85,.5)',fill:'forwards'}).onfinish=a=>{if(shown===el)return;el.hidden=true;el.style.translate='';a.target.cancel();};}
 // Shows a card where it can be seen. `ms` later it leaves by itself and `done` hears about it.
 function show(el,{ms=6500,text='',button='',done}={}){if(shown&&shown!==el){const other=shown;other._gone?.();clear(other);other.hidden=true;}shown=el;el._gone=done;clearTimeout(timer);for(const a of el.getAnimations())a.cancel();el.style.translate='';
  const away=hiddenSide()&&page();
  if(away){el.dataset.away='';el.hidden=true;window.prism.action('message-show',{text,button});}
  else{if(el.dataset.away!==undefined){delete el.dataset.away;window.prism.action('message-hide');}const home=foot&&!hiddenSide()?foot:document.body;if(el.parentElement!==home)home.append(el);el.classList.add('message');el.hidden=false;
   if(!reduced())el.animate([{opacity:0,translate:'0 10px',scale:'.97'},{opacity:1,offset:.3},{opacity:1,translate:'0 0',scale:'1'}],{duration:388,easing:spring()});}
  const leave=()=>{if(shown!==el)return;if(el.matches(':hover,:focus-within')){timer=setTimeout(leave,1500);return;}el._gone=null;if(el.dataset.away!==undefined)el.hidden=false;clear(el);done?.();};timer=setTimeout(leave,ms);}
 // Follows the fingers to the left; far or fast enough and it is gone, otherwise it springs back.
 function swipe(el,gone){let x=0,idle=0,held=null;const put=v=>{x=Math.min(8,v);el.style.translate=x+'px 0';el.style.opacity=String(Math.max(.25,1+x/220));};
  const release=fast=>{if(x<-64||fast){el.style.opacity='';gone(x-60);}else if(x){const from=x;el.style.translate='';el.style.opacity='';el.animate([{translate:from+'px 0'},{translate:'0 0'}],{duration:reduced()?1:388,easing:spring()});}x=0;};
  el.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;e.preventDefault();e.stopPropagation();put(x-e.deltaX);clearTimeout(idle);idle=setTimeout(()=>release(false),90);},{passive:false});
  el.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('button'))return;el.setPointerCapture(e.pointerId);held={x:e.clientX,at:performance.now(),v:0,last:e.clientX};});
  el.addEventListener('pointermove',e=>{if(!held)return;const now=performance.now();held.v=(e.clientX-held.last)/Math.max(1,now-held.at);held.last=e.clientX;held.at=now;put(e.clientX-held.x);});
  const up=()=>{if(!held)return;const fast=held.v<-.5;held=null;release(fast);};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);}
 swipe(plain,dx=>clear(plain,dx));
 window.prismMessages={say(message){const text=String(message||'');if(!text)return true;plain.textContent=text;show(plain,{text});return true;},show,clear,swipe,visible:()=>shown};
})();
