// One-shot transform/opacity animations: no idle loop or retained page snapshots.
const uiMotion=(()=>{
 // 0.66: springs from motion.css (linear() curves work in WAAPI too); read once, the tokens never change at run time.
 const seen={},token=(name,fallback)=>seen[name]||(seen[name]=getComputedStyle(document.documentElement).getPropertyValue(name).trim()||fallback);
 window.prismMotion={get flip(){return token('--e-flip','cubic-bezier(.2,.7,.2,1)');},get snap(){return token('--e-snap','cubic-bezier(.2,.7,.2,1)');},get lens(){return token('--e-lens','cubic-bezier(.2,.9,.3,1.06)');},close:'cubic-bezier(.45,0,.85,.5)'};
 // 0.1.1: a closed tab leaves too. Its row, as it looked, slips to the side and fades while the rows below close the gap.
 // Only a few at a time and only in the space on screen; clearing many tabs or changing space stays immediate.
 const LEAVING=3;let lastSpace;
 function leavers(next){const same=lastSpace===undefined||lastSpace===next.space;lastSpace=next.space;if(!same)return [];const ids=new Set(next.tabs.map(t=>'tab-'+t.id));const gone=[...document.querySelectorAll('#tabs .tab[data-motion-id^="tab-"]')].filter(el=>!ids.has(el.dataset.motionId)&&el.offsetParent);
  if(!gone.length||gone.length>LEAVING)return [];return gone.map(el=>{const r=el.getBoundingClientRect(),c=el.cloneNode(true);c.removeAttribute('id');for(const x of c.querySelectorAll('[id]'))x.removeAttribute('id');c.removeAttribute('data-motion-id');c.classList.add('tab-leaving');c.classList.remove('selected');c.setAttribute('aria-hidden','true');c.inert=true;return {c,r,selected:el.classList.contains('selected')};});}
 function leave(list){const host=document.querySelector('#sidebar .sidebar-scroll');if(!host)return;for(const old of host.querySelectorAll('.tab-leaving'))old.remove();const b=host.getBoundingClientRect();for(const {c,r} of list){if(r.bottom<b.top||r.top>b.bottom)continue;Object.assign(c.style,{left:r.left-b.left+host.scrollLeft+'px',top:r.top-b.top+host.scrollTop+'px',width:r.width+'px',height:r.height+'px'});host.append(c);
   c.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(-14px) scale(.97)'}],{duration:120,easing:'cubic-bezier(.2,.6,.4,1)',fill:'forwards'}).onfinish=()=>c.remove();}}
 let signature;const running=new Set(),media=matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>media.matches||!!state?.settings.reduceMotion;
 function stop(){for(const a of running)a.cancel();running.clear();}
 media.addEventListener('change',()=>{if(reduced())stop();});
 function nodes(){return [...document.querySelectorAll('#tabs [data-motion-id],#favorites [data-motion-id],#bookmarks [data-motion-id]')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight;}).slice(0,150);}
 function before(next){if(next.settings.reduceMotion)stop();const key=JSON.stringify([next.tabs.map(t=>[t.id,t.pinned,t.favoriteId]),next.bookmarks.map(b=>[b.id,b.favorite,b.folder]),next.folders]);if(key===signature)return null;const initial=signature===undefined;signature=key;if(initial||toolMode||reduced())return null;const gone=leavers(next),map=new Map(nodes().map(el=>[el.dataset.motionId,{left:el.getBoundingClientRect().left,top:el.getBoundingClientRect().top,pinned:el.classList.contains('pinned')}]));map.gone=gone;return map;}
 // During a space swipe the rows already arrive with the fingers (space-swipe.js).
 function after(previous){if(!previous||reduced()||document.querySelector('.sidebar-scroll.paging'))return;stop();if(previous.gone?.length)leave(previous.gone);const frames=nodes().map(el=>{const old=previous.get(el.dataset.motionId),r=el.getBoundingClientRect();return {el,old,dx:old?old.left-r.left:0,dy:old?old.top-r.top:0};});for(const {el,old,dx,dy}of frames){const pinChanged=old&&old.pinned!==el.classList.contains('pinned');if(old&&!pinChanged&&Math.abs(dx)<1&&Math.abs(dy)<1)continue;const a=el.animate(old?[{transform:`translate(${dx}px,${dy}px) scale(${pinChanged?'.98':'1'})`},{transform:'translate(0,0)'}]:[{opacity:0,transform:'translateY(5px) scale(.98)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:old?425:240,easing:old?window.prismMotion.flip:window.prismMotion.snap});running.add(a);a.onfinish=a.oncancel=()=>running.delete(a);}}
 return {before,after};
})();
