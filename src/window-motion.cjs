// Motion for Prism's own small windows (Lens, messages; 0.1.1). A window moves and fades on a damped spring and keeps its
// size, so the page inside is never laid out again on the way. A move that is interrupted goes on from where the window
// is on screen, never from where it was meant to be. macOS only composites a moved or faded window; nothing is drawn.
const FRAME=8;
// 0 → 1 with a hint of overshoot (damping .86), settled to within half a percent at t = 1.
function spring(t){if(t<=0)return 0;if(t>=1)return 1;const w=7.6,z=.86,d=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(d*t)+z*w/d*Math.sin(d*t));}
const leave=t=>t*t;
const running=new WeakMap();
// Moves `win` by (dx, dy) points toward `at` while its opacity goes to `opacity`. Resolves when it is there.
function glide(win,{to,opacity=1,ms=320,fade=ms*.4,ease=spring,now=()=>performance.now()}){
 running.get(win)?.();
 return new Promise(resolve=>{if(win.isDestroyed())return resolve(false);
  const [x0,y0]=win.getPosition(),o0=win.getOpacity?.()??1,start=now();let timer=null,last='';
  const end=done=>{clearInterval(timer);if(running.get(win)===stop)running.delete(win);resolve(done);},stop=()=>end(false);running.set(win,stop);
  // "+0": Electron refuses the -0 that rounding can give.
  const step=()=>{if(win.isDestroyed())return end(false);const t=(now()-start)/ms,k=ease(Math.min(1,t)),f=Math.min(1,(now()-start)/fade);
   if(to){const x=Math.round(x0+(to.x-x0)*k)+0,y=Math.round(y0+(to.y-y0)*k)+0,key=x+','+y;if(key!==last){last=key;win.setPosition(x,y);}}
   win.setOpacity?.(o0+(opacity-o0)*f);if(t>=1&&f>=1)end(true);};
  timer=setInterval(step,FRAME);step();});}
const settle=win=>running.get(win)?.(),gliding=win=>running.has(win);
// Where a window starts from when it opens: a little way back toward the point that asked for it.
function origin(bounds,point,reach=30){if(!point)return {x:bounds.x,y:bounds.y+Math.round(reach/2)};
 const dx=point.x-(bounds.x+bounds.width/2),dy=point.y-(bounds.y+bounds.height/2),l=Math.hypot(dx,dy)||1,k=Math.min(reach,l*.12)/l;return {x:Math.round(bounds.x+dx*k),y:Math.round(bounds.y+dy*k)};}
module.exports={glide,settle,gliding,spring,leave,origin};
