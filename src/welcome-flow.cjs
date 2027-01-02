// The first launch (0.1 Beta). Setup happens in a small window in the middle of the screen, not a full one, and on the
// Mac the stage (welcome-stage.cjs) plays over the desktop first: the glass logo arrives, the light opens, and the logo
// turns and lands in the setup window's own logo. main.cjs asks this module four things: the window's frame while
// setup runs, how to show it, where the logo sits (reported by onboarding.js), and to grow the window when setup ends.
// Without a stage (Windows, Linux, Reduce Motion, any failure) the window simply shows and plays its own short intro.
const SIZE={width:880,height:620};
// The setup window sits a little above the middle of the work area, as a sheet would.
function compactFrame(area,size=SIZE){const width=Math.min(size.width,area.width),height=Math.min(size.height,area.height);
 return {x:Math.round(area.x+(area.width-width)/2),y:Math.round(area.y+(area.height-height)*.44),width,height};}
// The browser's frame after setup: the usual frame, centred on the same screen when it has no place of its own yet.
function grownFrame(frame,area){const width=Math.min(Math.round(frame.width),area.width),height=Math.min(Math.round(frame.height),area.height);
 const inside=Number.isFinite(frame.x)&&Number.isFinite(frame.y)&&frame.x>=area.x&&frame.y>=area.y&&frame.x+width<=area.x+area.width&&frame.y+height<=area.y+area.height;
 return inside?{x:Math.round(frame.x),y:Math.round(frame.y),width,height}:{x:Math.round(area.x+(area.width-width)/2),y:Math.round(area.y+(area.height-height)/2),width,height};}
const validRect=r=>!!r&&[r.x,r.y,r.size].every(Number.isFinite)&&r.size>=16&&r.size<=1024&&r.x>=-8&&r.y>=-8&&r.x<8000&&r.y<8000;
// A first launch speaks the computer's language when Prism does: the first of the person's languages it has.
function pickLanguage(preferred,supported,fallback='en'){for(const tag of Array.isArray(preferred)?preferred:[]){const code=String(tag).toLowerCase().split(/[-_]/)[0];if(supported.includes(code))return code;}return fallback;}
const WAIT={report:7000,grow:3000};

function createWelcome({BrowserWindow,screen,nativeTheme,ipcMain,app,settings,accent,dark,first,landed=()=>{},usual=()=>null,stageFactory=null,log=null}){
 const stage=(stageFactory||require('./welcome-stage.cjs').createWelcomeStage)({BrowserWindow,screen,nativeTheme,ipcMain,app,settings,accent,dark,log});
 // phase: none (no stage), pending (the stage is playing and waits for the window), landed.
 let compact=false,phase='none',win=null,landing=false,watchdog=null,fade=null;
 const alive=()=>!!win&&!win.isDestroyed();
 function area(){let d=null;try{d=stage.active()?stage.display():null;}catch{}try{d=d||screen.getDisplayNearestPoint(screen.getCursorScreenPoint());}catch{}return (d||screen.getPrimaryDisplay()).workArea;}
 // Called once Electron is ready, before the heavy start-up: the stage covers the wait.
 function start(){if(!first())return false;compact=true;let can=false;try{can=stage.supported();}catch{}
  if(can){phase='pending';Promise.resolve().then(()=>stage.open()).then(ok=>{if(!ok)settle(false);}).catch(()=>settle(false));}return true;}
 const frame=()=>compact?compactFrame(area()):null;
 // While setup runs the window keeps its size, so the logo's landing place cannot move.
 function attach(w){win=w;if(!compact)return;for(const set of ['setResizable','setMaximizable','setFullScreenable'])try{w[set](false);}catch{}}
 function opacity(value){if(alive())try{win.setOpacity(value);}catch{}}
 function reveal(ms){if(!alive())return;clearInterval(fade);fade=null;if(!(ms>0)){opacity(1);return;}const t0=Date.now();
  fade=setInterval(()=>{const p=Math.min(1,(Date.now()-t0)/ms);opacity(1-Math.pow(1-p,3));if(p>=1){clearInterval(fade);fade=null;}},16);}
 function settle(ok){if(phase!=='pending')return;phase='landed';clearTimeout(watchdog);if(!fade)opacity(1);if(!ok)try{stage.close();}catch{}if(alive())try{win.focus();}catch{}landed();}
 // Shown clear while the stage plays, so its page lays out and can say where the logo is; the stage asks for the fade.
 function show(w){win=w;if(!compact||phase!=='pending'){w.show();return;}opacity(0);w.show();watchdog=setTimeout(()=>settle(false),WAIT.report);watchdog.unref?.();}
 // From the setup page: its logo's box, in the window's own points.
 async function ready(rect){if(phase!=='pending'||landing||!alive())return {stage:phase};
  if(!validRect(rect)){settle(false);return {stage:phase};}landing=true;clearTimeout(watchdog);const b=win.getContentBounds();let ok=false;
  try{ok=await stage.land({x:b.x+rect.x,y:b.y+rect.y,size:rect.size,dark:!!dark()},{onReveal:reveal});}catch{}settle(ok);return {stage:phase};}
 function skip(){try{stage.hurry?.();}catch{}}
 // How much of the growth goes to the left and to the top: what the page wants to keep in place on the screen has to move
 // by that much inside the window (setup-handoff.js).
 function growth(){if(!compact||!alive())return null;try{const b=win.getBounds(),g=grownFrame(usual()||b,screen.getDisplayMatching(b).workArea),w=g.width-b.width,h=g.height-b.height;return {left:w?(b.x-g.x)/w:.5,top:h?(b.y-g.y)/h:.5};}catch{return null;}}
 // Setup is over: the small window grows into the browser. macOS can animate that by itself, but then the window runs ahead
 // of a page that is busy for a moment and stands there half empty. So the page leads (held): it says how far to go
 // (0 to 1) with every picture it draws, and the window is never further than that. A page that stops asking is helped out.
 let way=null;
 function grow(part){if(!way||!alive()){way=null;return false;}const p=Math.min(1,Math.max(0,Number(part)||0)),{from,to}=way;if(p>=1){clearTimeout(way.late);way=null;}
  const width=Math.round(from.width+(to.width-from.width)*p),height=Math.round(from.height+(to.height-from.height)*p),side=(a,b,k)=>k?(a-b)/k:0;
  // The corner follows the size that was really set, so what stands still on the screen does not tremble by a point.
  try{win.setBounds(p>=1?to:{x:Math.round(from.x-(width-from.width)*side(from.x,to.x,to.width-from.width)),y:Math.round(from.y-(height-from.height)*side(from.y,to.y,to.height-from.height)),width,height},false);}catch{}return true;}
 function finish(usual,{held=false}={}){if(!compact)return false;compact=false;if(phase==='pending')settle(false);if(!alive())return false;
  for(const set of ['setResizable','setMaximizable','setFullScreenable'])try{win[set](true);}catch{}
  let work=null;try{work=screen.getDisplayMatching(win.getBounds()).workArea;}catch{}const to=grownFrame(usual,work||area());
  if(held){way={from:win.getBounds(),to,late:setTimeout(()=>grow(1),WAIT.grow)};way.late.unref?.();}else try{win.setBounds(to,false);}catch{}return true;}
 return {start,frame,attach,show,ready,skip,growth,grow,finish,state:()=>({compact,stage:phase}),holding:()=>phase==='pending'&&!win,stage};}
module.exports={createWelcome,pickLanguage,compactFrame,grownFrame,validRect,SIZE};
