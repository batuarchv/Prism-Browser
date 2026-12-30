// The light of a loading page (0.1.1): a fine line of light runs along the foot of the address field while the page in
// front loads, slower the longer it takes, and runs out to the end when the page is there. It is one animation from start
// to finish, not a loop, and a page that is there at once never shows it.
(()=>{
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const form=document.getElementById('address-form');if(!form)return;const root=document.documentElement;
 const holder=document.createElement('span'),ray=document.createElement('i');holder.className='load-light';holder.setAttribute('aria-hidden','true');holder.append(ray);form.append(holder);
 const reduced=()=>root.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 let tab=null,wait=0,run=null;
 const now=()=>{const m=new DOMMatrixReadOnly(getComputedStyle(ray).transform);return m.a||0;};
 function stop(){clearTimeout(wait);wait=0;for(const a of [...ray.getAnimations(),...holder.getAnimations()])a.cancel();run=null;}
 function start(id){stop();tab=id;wait=setTimeout(()=>{wait=0;holder.animate([{opacity:0},{opacity:1}],{duration:160,fill:'forwards'});
   run=ray.animate(reduced()?[{transform:'scaleX(1)'},{transform:'scaleX(1)'}]:[{transform:'scaleX(.04)'},{transform:'scaleX(.55)',offset:.12},{transform:'scaleX(.8)',offset:.4},{transform:'scaleX(.94)'}],{duration:12000,easing:'cubic-bezier(.1,.7,.3,1)',fill:'forwards'});},140);}
 function finish(){if(wait||!run){stop();return;}const from=now();run.cancel();run=null;ray.animate([{transform:`scaleX(${from})`},{transform:'scaleX(1)'}],{duration:180,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'});
  holder.animate([{opacity:1},{opacity:1,offset:.45},{opacity:0}],{duration:420,easing:'ease-out',fill:'forwards'}).onfinish=()=>{if(!run&&!wait)stop();};}
 window.prism.onState(s=>{const t=s.tabs?.find(x=>x.id===s.activeId),loading=!!t?.loading&&!!t.url;
  if(tab!==null&&(t?.id!==tab)){stop();tab=null;}
  if(loading&&tab===null)start(t.id);else if(!loading&&tab!==null){tab=null;finish();}});
})();
