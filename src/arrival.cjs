// A page arrives (0.1.1). Two things that used to flash:
// - A new tab's page is white until the site draws, also in dark mode. Until its first paint the page takes Prism's own
//   page colour; after it the usual white, which sites without a background of their own count on.
// - A site opened from the start page grows out of its tile (start-page.js). Until the page has really drawn itself its
//   view waits just past the window's bottom right corner, where one pixel of it still counts as on screen: a hidden view
//   never paints. Then it takes its place in one step. The wait ends on the page's own first paint, never on a guess;
//   loading that ends without a paint, a failure, or another tab coming to the front end it too.
const FIRST_PAINT=`new Promise(done=>{if(performance.getEntriesByType('paint').length)return done(true);
 try{new PerformanceObserver((list,o)=>{o.disconnect();done(true);}).observe({type:'paint',buffered:true});}catch{requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)));}})`;
// Gives a new page view Prism's page colour until its first paint, then the usual white. Calls done() at that moment.
function tintUntilPainted(view,tint,done=()=>{}){const wc=view.webContents;let drawn=false;if(tint)view.setBackgroundColor(tint);
 const draw=()=>{if(drawn||wc.isDestroyed())return;drawn=true;if(tint)view.setBackgroundColor('#ffffff');done();};
 wc.once('did-navigate',()=>{wc.executeJavaScriptInIsolatedWorld(999,[{code:FIRST_PAINT}]).then(draw,()=>{});});
 wc.once('did-stop-loading',()=>setTimeout(draw,60));}
const ASK_MS=600,LONGEST_MS=9000;
function createArrival({layout,emit,color,active}){
 let askedAt=0;const waits=new Map();
 function finish(t){const w=waits.get(t);if(!w)return;waits.delete(t);clearTimeout(w.timer);clearTimeout(w.landing);if(!t.arriving)return;t.arriving=false;layout();emit();}
 const check=t=>{const w=waits.get(t);if(w&&w.painted&&w.landed)finish(t);};
 function painted(t){const w=waits.get(t);if(!w||w.painted)return;w.painted=true;
  // The start page says when its tile has grown to the full page; if it can't, the page doesn't wait for it.
  if(!w.landed)w.landing=setTimeout(()=>finish(t),700);check(t);}
 return {
  ask(){askedAt=Date.now();},
  landed(id){for(const [t,w] of waits)if(t.id===id){w.landed=true;check(t);}},
  leave(id){for(const t of [...waits.keys()])if(t.id!==id)finish(t);},
  forget:finish,
  // Called once for every new page view, before it loads.
  watch(t,view){   if(Date.now()-askedAt<ASK_MS&&t.id===active()){askedAt=0;t.arriving=true;waits.set(t,{painted:false,landed:false,timer:setTimeout(()=>finish(t),LONGEST_MS)});}
   tintUntilPainted(view,color(),()=>{if(t.view===view)painted(t);});}
 };}
module.exports={createArrival,tintUntilPainted,FIRST_PAINT};
