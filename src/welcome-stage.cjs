// The first launch's stage (0.1 Beta): a clear, borderless window over the whole display that plays Prism's arrival
// (welcome-stage.html/.js) before the setup window exists, and then lands the glass logo in that window's own logo.
// It owns its window, its channel and its timeouts, and needs nothing else from main.cjs. Any failure means "no stage":
// open() answers false, land() answers at once, and the setup window simply shows itself.
//   const stage=createWelcomeStage({BrowserWindow,screen,nativeTheme,ipcMain,app,settings:()=>settings,accent:()=>'#386f9d',dark:()=>bool});
//   if(stage.supported()&&await stage.open()){ … await stage.land({x,y,size,dark},{onReveal:ms=>fadeSetupWindowIn(ms)}); }
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const CHANNEL='prism-welcome-stage';
// ---- Pure parts (test/welcome-stage.test.cjs)
// The desktop picture is read only from places that can never bring up a privacy question: the system's own pictures
// and the person's Pictures folder (never a Photos library). Not Desktop, Documents, Downloads, iCloud or other disks.
const PICTURE=/\.(heic|heif|jpe?g|png|tiff?|webp|bmp|gif)$/i;
function wallpaperAllowed(file,home=os.homedir()){if(typeof file!=='string'||!path.isAbsolute(file)||file.includes('\0'))return false;const f=path.normalize(file),h=path.normalize(home||'/nonexistent');
 if(!PICTURE.test(f)||/\.photoslibrary(\/|$)/i.test(f)||/(^|\/)\.\.(\/|$)/.test(f))return false;
 const roots=['/System/Library/','/Library/Desktop Pictures/','/Library/Application Support/com.apple.idleassetsd/',path.join(h,'Library/Application Support/com.apple.mobileAssetDesktop')+'/',path.join(h,'Pictures')+'/'];
 return roots.some(r=>f.startsWith(r));}
// Screen points to the stage window's own points.
function toStage(target,bounds){return {x:target.x-bounds.x,y:target.y-bounds.y,size:target.size};}
const validTarget=t=>!!t&&[t.x,t.y,t.size].every(Number.isFinite)&&t.size>=16&&t.size<=1024;
const WAIT={ready:4000,playing:2500,land:6000,idle:25000,wallpaper:1500};

function createWelcomeStage({BrowserWindow,screen,nativeTheme,ipcMain,app,settings=()=>({}),accent=()=>'#386f9d',dark=()=>!!nativeTheme?.shouldUseDarkColors,level='screen-saver',log=null}={}){
 const page=path.join(__dirname,'welcome-stage.html');
 let win=null,display=null,opening=null,playing=false,finished=false,pending=null,idle=null,waits=new Map(),seen=new Set();
 const alive=()=>!!win&&!win.isDestroyed();
 const send=message=>{if(alive()&&!win.webContents.isDestroyed())win.webContents.send(CHANNEL,message);};
 const once=(type,ms)=>new Promise(resolve=>{if(seen.has(type)){resolve(true);return;}const timer=setTimeout(()=>{waits.delete(type);resolve(false);},ms);timer.unref?.();waits.set(type,()=>{clearTimeout(timer);waits.delete(type);resolve(true);});});
 const settle=(ok)=>{const p=pending;pending=null;if(!p)return;clearTimeout(p.timer);if(!p.revealed){p.revealed=true;try{p.onReveal?.(0);}catch{}}p.resolve(ok);};
 function close(){finished=true;clearTimeout(idle);for(const done of [...waits.values()])done();const w=win;win=null;playing=false;settle(false);if(w&&!w.isDestroyed())try{w.destroy();}catch{}}
 ipcMain?.on(CHANNEL,(event,type,value)=>{
  // Only the stage's own page, in its own window, may speak here.
  if(!alive()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||!String(event.senderFrame?.url||'').startsWith(require('node:url').pathToFileURL(page).href))return;
  log?.('page: '+type,value);
  if(type==='ready'||type==='playing'){seen.add(type);if(type==='playing')playing=true;waits.get(type)?.();}
  else if(type==='reveal'){if(pending&&!pending.revealed){pending.revealed=true;const ms=Number(value?.ms);try{pending.onReveal?.(Number.isFinite(ms)?Math.max(0,Math.min(1000,ms)):0);}catch{}}}
  else if(type==='landed'){try{win.setIgnoreMouseEvents(true);}catch{}settle(true);setTimeout(close,1200).unref?.();}
  else if(type==='gone'||type==='failed')close();
 });
 function supported(){const s=settings()||{};
  if(process.env.PRISM_NO_STAGE==='1')return false;
  if(process.platform!=='darwin'&&process.env.PRISM_TEST_STAGE!=='1')return false;
  // Reduce Transparency is about reading text over see-through surfaces; the stage carries no text, so only Reduce Motion skips it.
  if(s.hardwareAcceleration===false||s.reduceMotion)return false;
  try{if(require('electron').systemPreferences?.getAnimationSettings?.().prefersReducedMotion)return false;}catch{}
  return true;}
 // The desktop's picture, small, as a data URL; null when it can't be had quietly.
 async function wallpaper(){
  try{const {nativeImage}=require('electron');const test=process.env.PRISM_TEST_WALLPAPER;
   if(test){const img=nativeImage.createFromPath(test);if(img.isEmpty())return null;const {width}=img.getSize();return (width>512?img.resize({width:512,quality:'good'}):img).toDataURL();}
   if(process.platform!=='darwin')return null;
   // AppKit asked from JavaScript for Automation: it sends no Apple events to other apps, so macOS asks nothing.
   const script='ObjC.import("AppKit");var p="";try{var u=$.NSWorkspace.sharedWorkspace.desktopImageURLForScreen($.NSScreen.mainScreen);p=ObjC.unwrap(u.path)||"";}catch(e){}p';
   const file=await new Promise(resolve=>{try{require('node:child_process').execFile('/usr/bin/osascript',['-l','JavaScript','-e',script],{timeout:WAIT.wallpaper,windowsHide:true},(error,out)=>resolve(error?'':String(out||'').trim()));}catch{resolve('');}});
   if(!wallpaperAllowed(file))return null;let real=file;try{real=await fs.promises.realpath(file);}catch{return null;}
   if(!wallpaperAllowed(real))return null;const stat=await fs.promises.stat(real);if(!stat.isFile()||stat.size<1||stat.size>400*1024*1024)return null;
   const img=await nativeImage.createThumbnailFromPath(real,{width:512,height:512});if(!img||img.isEmpty())return null;
   return 'data:image/jpeg;base64,'+img.toJPEG(84).toString('base64');
  }catch{return null;}}
 function open(){if(opening)return opening;
  opening=(async()=>{try{
    if(finished||!supported())return false;
    try{display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint());}catch{}display=display||screen.getPrimaryDisplay();const b=display.bounds;
    const {clearCanvas}=require('./window-look.cjs');
    win=new BrowserWindow({x:b.x,y:b.y,width:b.width,height:b.height,show:false,frame:false,transparent:true,backgroundColor:'#00000000',hasShadow:false,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,hiddenInMissionControl:true,enableLargerThanScreen:true,roundedCorners:false,acceptFirstMouse:true,title:'Prism',
     webPreferences:{preload:path.join(__dirname,'welcome-stage-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,spellcheck:false}});
    const mine=win;mine.on('closed',()=>{if(win===mine)close();});mine.webContents.on('render-process-gone',()=>{if(win===mine)close();});
    if(log)mine.webContents.on('console-message',(_e,...rest)=>log('console',typeof rest[0]==='object'?rest[0].message:rest[1]));mine.webContents.setWindowOpenHandler(()=>({action:'deny'}));mine.webContents.on('will-navigate',event=>event.preventDefault());
    try{mine.setAlwaysOnTop(true,level);}catch{}try{mine.setBounds(b);}catch{}clearCanvas(mine);
    const ready=once('ready',WAIT.ready),picture=wallpaper();
    await mine.loadFile(page,{query:{dark:nativeTheme?.shouldUseDarkColors?'1':'0',accent:String(accent()||''),...(process.env.PRISM_TEST_STAGE==='1'?{soft:'1'}:{})}});
    if(!await ready||win!==mine)throw Error('The stage did not start.');
    // Where the window really is on its display (macOS may keep it under the menu bar): the page centres on the display.
    const place=()=>{if(!alive())return;const wb=mine.getBounds();send({type:'place',origin:{x:wb.x-b.x,y:wb.y-b.y},display:{w:b.width,h:b.height}});};
    place();const test=process.env.PRISM_TEST_STAGE_BACKDROP;if(test)try{send({type:'backdrop',url:'data:image/png;base64,'+fs.readFileSync(test).toString('base64')});}catch{}
    picture.then(url=>{if(url&&win===mine)send({type:'wallpaper',url});});
    const began=once('playing',WAIT.playing);mine.show();place();send({type:'play'});
    if(!await began||win!==mine)throw Error('The stage did not play.');
    // Never left up by mistake: if nobody lands it, it goes away by itself.
    idle=setTimeout(close,WAIT.idle);idle.unref?.();return true;
   }catch(error){log?.('open failed',String(error?.message||error));close();return false;}})();
  return opening;}
 // target: where the setup window's logo image sits, in screen points ({x,y,size} of the box, dark = that window's look).
 function land(target,{onReveal}={}){
  if(!alive()||!playing||!validTarget(target)){try{onReveal?.(0);}catch{}if(alive())close();return Promise.resolve(false);}
  if(pending)return pending.promise;clearTimeout(idle);
  let resolve;const promise=new Promise(r=>{resolve=r;});pending={resolve,promise,onReveal,revealed:false,timer:setTimeout(()=>{settle(false);close();},WAIT.land)};pending.timer.unref?.();
  send({type:'land',...toStage(target,win.getBounds()),dark:!!target.dark});return promise;}
 return {supported,open,land,close,active:()=>alive()&&!finished,display:()=>display||screen.getPrimaryDisplay(),hurry:()=>send({type:'hurry'}),window:()=>win};
}
module.exports={createWelcomeStage,wallpaperAllowed,toStage,validTarget,CHANNEL};
