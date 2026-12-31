// Page views that slide into place (0.1.1): a side panel or the second page of a split comes in from its own side and
// goes out the same way. A sliding view keeps its size, so its page is never laid out again on the way. main.cjs's
// layout() stays the one that says where a view belongs; at() only adds how far it still is from there, and a slide
// that is turned around goes on from where the view is on screen.
const {spring,leave:away}=require('./window-motion.cjs');
const FRAME=8,IN_MS=380,OUT_MS=190;
function createSlides({reduced=()=>false,now=()=>performance.now()}={}){
 const running=new Map();
 const dead=view=>!view.webContents||view.webContents.isDestroyed();
 const shift=(b,o)=>({...b,x:Math.round(b.x+o.x),y:Math.round(b.y+o.y)});
 function stop(view){const s=running.get(view);if(s){clearInterval(s.timer);running.delete(view);}return s;}
 function run(view,s,to,ms,ease,done){const from={...s.offset},start=now();clearInterval(s.timer);s.done=done;running.set(view,s);
  const step=()=>{if(dead(view)){stop(view);return;}const t=Math.min(1,(now()-start)/ms),k=ease(t);s.offset={x:from.x+(to.x-from.x)*k,y:from.y+(to.y-from.y)*k};if(s.target)view.setBounds(shift(s.target,s.offset));if(t>=1){stop(view);done?.();}};
  s.timer=setInterval(step,FRAME);s.timer.unref?.();}
 // A side panel is two things moving as one: the page here and the strip above it, which the window draws. The page waits
 // for go(), which the window sends as its strip sets off; if that never comes it leaves by itself.
 let held=null;const go=()=>{const h=held;held=null;if(h){clearTimeout(h.timer);h.start();}};
 const hold=start=>{go();held={start,timer:setTimeout(go,180)};held.timer.unref?.();};
 return {
  go,
  // Comes in from {x,y} beyond its place, or from where it is if it was still on its way out.
  enter(view,by,{together=false}={}){const old=stop(view);if(reduced())return;const s={offset:old?old.offset:{x:0,y:0,...by},target:null,leaving:false},start=()=>{if(!together||running.get(view)===s)run(view,s,{x:0,y:0},IN_MS,spring);};
   if(together){running.set(view,s);hold(start);}else start();},
  // Goes out to {x,y} beyond its place; done() hides it. Until then leaving() tells layout() to let it be.
  leave(view,by,done,{ms=OUT_MS,together=false}={}){const old=stop(view);if(reduced()||dead(view)){done();return;}const target=old?.target||view.getBounds();const s={offset:old?old.offset:{x:0,y:0},target,leaving:true},start=()=>{if(!together||running.get(view)===s)run(view,s,{x:0,y:0,...by},ms,away,done);};
   if(together){running.set(view,s);hold(start);}else start();},
  at(view,bounds){const s=running.get(view);if(!s||s.leaving)return bounds;s.target=bounds;return shift(bounds,s.offset);},
  leaving:view=>!!running.get(view)?.leaving,moving:view=>running.has(view),stop};
}
module.exports={createSlides,IN_MS,OUT_MS};
