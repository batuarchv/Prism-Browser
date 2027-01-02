// Lens (0.32, a quick browser since 0.46): a link opens in a floating glass window over the page instead of replacing
// it. Shift-click any link, choose Open Link in Lens, or follow a link to another site from a pinned tab or favorite.
// Esc or a click on the page closes it; Open as tab keeps it. Lens is a small browser of its own: its address field
// takes an address or a search, and it has back, forward, reload and a clean Copy link. "Keep open" lifts it off the
// page into a Lens window (also ⌥⌘N, and links from other apps when that is chosen in Settings): a small glass window
// that stays when you click elsewhere, moves and resizes, remembers where it was, and can become a tab at any time.
// Only one Lens over the page exists at a time; Lens windows can be several. Each is destroyed when it closes.
// Mission Control (0.70.1, batu): every Lens is a window of its own, so the three-finger swipe up (Mission Control) or
// down (App Exposé) shows it beside the browser instead of hiding it. The Lens over the page used to be a macOS child
// window of the browser, and macOS leaves child windows out of Mission Control; it now follows the browser window by
// itself and closes when the browser window is clicked, minimised or hidden, as before. Only over a browser in full
// screen does it stay a child window, so it opens in the browser's full-screen space and not on the desktop.
// Reader (0.63.1) opens in Lens too: the page is then Prism's own book view (reader.cjs) instead of a web page, the bar
// shows the article's title, and Open as tab opens the article's address as a normal tab.
// A tab can be pulled out of the browser window into a Lens window (0.71): the page itself moves (live), so a video keeps
// playing and typed text stays; Open as tab hands the same page back to the browser.
// Motion (0.1.1): it comes from the direction of the link that opened it and goes back that way, on a spring that moves
// and fades the window without resizing it (window-motion.cjs), so the page inside is laid out once.
// 0.1 Beta: a Lens window is Prism's second window (File → New Window), so it zooms and goes full screen like any
// window; a video that goes full screen in it takes the whole window. A window that a page opens for itself (a sign-in,
// a payment) is a Lens window too, of the kind 'popup': its bar has only the close button and the address, which can be
// read but not changed, because the page must stay connected to the page that opened it.
const HEADER=46,{INSET}=require('./corners.cjs'),motion=require('./window-motion.cjs');
function peekBounds(content,area){
 const width=Math.round(Math.max(Math.min(area.width-48,1100),Math.min(area.width-16,480))),height=Math.round(Math.max(Math.min(area.height-40,area.height*.92),Math.min(area.height-16,360)));
 return {x:Math.round(content.x+area.x+(area.width-width)/2),y:Math.round(content.y+area.y+Math.max(8,(area.height-height)/2)),width,height};
}
// A Lens window: the saved place when it is still on a screen, otherwise the top right of the work area. Further
// windows step down and left so they never sit exactly on top of each other.
function windowBounds(work,saved,index=0){const fits=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>=360&&b.height>=300&&b.x<work.x+work.width-40&&b.y<work.y+work.height-40&&b.x+b.width>work.x+40&&b.y>=work.y-4;
 const step=index*28,width=Math.min(500,work.width-32),height=Math.min(780,work.height-64);
 if(fits(saved))return {x:Math.round(saved.x-step),y:Math.round(saved.y+step),width:Math.round(saved.width),height:Math.round(saved.height)};
 return {x:Math.round(work.x+work.width-width-24-step),y:Math.round(work.y+32+step),width,height};}
// What the address field shows when it is not being edited: the host and the path, without the scheme or "www.".
function display(url){try{const u=new URL(url);if(!/^https?:$/.test(u.protocol))return '';const path=(u.pathname+u.search).replace(/\/$/,'');let shown=path;try{shown=decodeURI(path);}catch{}return u.host.replace(/^www\./,'')+(path.length>1?shown.slice(0,140):'');}catch{return '';}}
// Where a tab pulled out of the window lands: under the pointer, at the size Lens windows have, whole on that screen.
function dropBounds(work,saved,at){const size=saved&&saved.width>=360&&saved.height>=300?saved:windowBounds(work,null),width=Math.round(Math.min(size.width,work.width-16)),height=Math.round(Math.min(size.height,work.height-16));
 return {x:Math.round(Math.max(work.x+8,Math.min(work.x+work.width-width-8,at.x-width/2))),y:Math.round(Math.max(work.y+8,Math.min(work.y+work.height-height-8,at.y-HEADER/2))),width,height};}
function createPeek({BrowserWindow,WebContentsView,screen,parent,pageArea,webPreferences,configure,openTab,surfaces,reduceMotion,dark,language=()=>'en',normalize=v=>v,cleanLink=v=>v,copy=()=>{},opened=()=>{},glass=()=>{},savedBounds=()=>null,saveBounds=()=>{},pageColor=()=>''}){
 let current=null,mayOpen=null;const windows=new Set();
 const all=()=>[...(current?[current]:[]),...windows];
 function name(l,title){const text=String(title||'').slice(0,200)||'Lens';if(l.win.getTitle()!==text)l.win.setTitle(text);}
 function state(l){if(!l||l.win.isDestroyed())return;const wc=l.view.webContents;if(wc.isDestroyed())return;
  if(l.content){const c=l.content;let host='';try{host=new URL(c.url).hostname.replace(/^www\./,'');}catch{}name(l,c.title||host);surfaces.send(l.win.webContents,{kind:l.kind,reader:true,title:c.title||host,host,url:c.url,display:c.title||host,icon:c.icon||'',loading:false,canBack:false,canForward:false,secure:c.url.startsWith('https:'),blank:false,dark:dark(),language:language()});return;}
  const url=wc.getURL();let host='';try{host=new URL(url).hostname.replace(/^www\./,'');}catch{}
  if(l.kind==='popup'){const a=require('./popup-guard.cjs').popupAddress(url);name(l,a.host||wc.getTitle());surfaces.send(l.win.webContents,{kind:'popup',title:a.blank?'':url,host:a.host,path:a.path,url:'',display:'',icon:'',loading:wc.isLoading(),canBack:false,canForward:false,secure:a.secure,blank:a.blank,dark:dark(),language:language()});return;}
  const blank=!/^https?:/.test(url);name(l,blank?'':wc.getTitle()||host);
  surfaces.send(l.win.webContents,{kind:l.kind,title:blank?'':wc.getTitle()||host,host,url:blank?'':url,display:blank?'':display(url),icon:l.icon||'',loading:wc.isLoading(),canBack:wc.navigationHistory.canGoBack(),canForward:wc.navigationHistory.canGoForward(),secure:url.startsWith('https:'),blank,dark:dark(),language:language()});}
 function place(l){if(!l||l.win.isDestroyed())return;const [w,h]=l.win.getContentSize();if(l.full&&l.kind==='window'){l.view.setBounds({x:0,y:0,width:w,height:h});return;}l.view.setBounds({x:INSET,y:HEADER,width:Math.max(1,w-INSET*2),height:Math.max(1,h-HEADER-INSET)});}
 // Takes a live page out of its Lens without closing it.
 function release(l){windows.delete(l);l.unfull?.();if(!l.win.isDestroyed()){if(l.kind==='window')saveBounds(l.win.getBounds());try{l.win.contentView.removeChildView(l.view);}catch{}l.win.destroy();}}
 // A pulled-out tab with typed text asks before it closes, like any tab.
 async function leave(l){if(l.live&&!await l.live.mayClose())return;close(l);}
 function close(l=current){if(!l||l.live&&!windows.has(l))return;if(l.live){release(l);l.live.closed();return;}if(l===current)current=null;l.unbind?.();l.unbind=null;windows.delete(l);if(l.content&&!l.closed){l.closed=true;try{l.content.closed?.();}catch{}}if(l.leaving)return;l.leaving=true;const {win,view}=l;if(l.kind==='window'&&!win.isDestroyed())saveBounds(win.getBounds());
  const end=()=>{if(!win.isDestroyed())win.destroy();if(!view.webContents.isDestroyed())view.webContents.close();};
  // It is closed for everyone else from here on; only its picture leaves.
  if(win.isDestroyed()||!win.isVisible()||reduceMotion()){end();return;}
  try{view.webContents.setAudioMuted(true);win.setIgnoreMouseEvents(true);}catch{}
  const [x,y]=win.getPosition(),b=win.getBounds(),back=l.from?{x:x+Math.round((l.from.x-b.x)*.6),y:y+Math.round((l.from.y-b.y)*.6)}:{x,y:y+8};
  if(win.isFocused()){const o=parent();if(o&&!o.isDestroyed()&&o.isVisible())o.focus();}
  motion.glide(win,{to:back,opacity:0,ms:130,fade:120,ease:motion.leave}).then(end);}
 function promote(l=current){if(!l)return;if(l.live){if(!windows.has(l))return;release(l);l.live.back();return;}const url=l.content?l.content.url:l.view.webContents.getURL(),space=l.space;close(l);if(/^https?:/.test(url))openTab(url,space);}
 function go(l,input){const url=normalize(String(input||'').trim());if(!url)return;l.hidden=false;l.view.setVisible(true);l.view.webContents.loadURL(url).catch(()=>{});l.view.webContents.focus();}
 // Lifts the Lens over the page into a Lens window: same page, same history, now its own window.
 function detach(l=current){if(!l||l.kind!=='peek'||l.win.isDestroyed())return null;current=null;l.kind='window';windows.add(l);l.unbind?.();l.unbind=null;motion.settle(l.win);l.win.setOpacity(1);
  try{l.win.setParentWindow(null);}catch{}try{l.win.setHiddenInMissionControl?.(false);}catch{}l.win.setMovable(true);l.win.setResizable(true);l.win.setMinimizable(true);l.win.setSkipTaskbar(false);
  const work=screen.getDisplayMatching(l.win.getBounds()).workArea,to=windowBounds(work,savedBounds(),windows.size-1);l.win.setBounds(to,!reduceMotion());setTimeout(()=>place(l),220);state(l);l.win.focus();return l;}
 function make(kind,space,bounds,url,content=null,live=null){
  const owner=parent();
  const win=new BrowserWindow({...(kind==='peek'&&owner&&!owner.isDestroyed()&&owner.isFullScreen()?{parent:owner}:{}),...bounds,show:false,frame:false,...require('./window-look.cjs').windowLook(),vibrancy:'popover',visualEffectState:'active',roundedCorners:true,hasShadow:true,resizable:kind!=='peek',movable:kind!=='peek',minimizable:kind!=='peek',maximizable:kind==='window',fullscreenable:kind==='window',skipTaskbar:false,hiddenInMissionControl:false,minWidth:360,minHeight:300,webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  const view=content?content.view:live?live.view:new WebContentsView({webPreferences:webPreferences(space)});view.setBorderRadius(require('./corners.cjs').corners.page);if(!content&&!live){view.setBackgroundColor('#ffffff');require('./arrival.cjs').tintUntilPainted(view,pageColor());}win.contentView.addChildView(view);
  const l={kind,win,view,space,icon:live?.icon||'',content,live};place(l);glass(win);require('./window-look.cjs').clearCanvas(win);
  surfaces.register(win.webContents,{command:(name,value)=>{if(!all().includes(l))return;const nav=view.webContents.navigationHistory;
   if(name==='close')leave(l);else if(l.kind==='popup'&&!['back','forward','reload','ready'].includes(name)){}
   else if(name==='tab')promote(l);else if(name==='detach')detach(l);
   else if(content&&name!=='copy'&&name!=='ready'){}
   else if(name==='back'&&nav.canGoBack())nav.goBack();else if(name==='forward'&&nav.canGoForward())nav.goForward();
   else if(name==='reload'){if(view.webContents.isLoading())view.webContents.stop();else view.webContents.reload();}
   else if(name==='go'&&typeof value==='string'&&value.length<8192)go(l,value);
   else if(name==='copy'){const url=content?content.url:view.webContents.getURL();if(/^https?:/.test(url))copy(cleanLink(url)||url);}
   else if(name==='ready')state(l);}});
  // Mission Control and the Window menu show the page's title, not the bar's own "Lens".
  win.webContents.on('page-title-updated',event=>event.preventDefault());
  const wc=view.webContents;if(!content){if(!live)configure(wc,space);
  wc.setWindowOpenHandler(({url})=>{if(mayOpen&&!mayOpen(wc))return {action:'deny'};if(/^https?:\/\//i.test(url))openTab(url,space);return {action:'deny'};});}
  // A video that goes full screen in a Lens window takes the whole window, bar included.
  {const full=on=>()=>{l.full=on;place(l);},enter=full(true),exit=full(false);wc.on('enter-html-full-screen',enter);wc.on('leave-html-full-screen',exit);win.on('enter-full-screen',()=>place(l));win.on('leave-full-screen',()=>{l.full=false;place(l);});
   l.unfull=()=>{l.full=false;if(!wc.isDestroyed()){wc.removeListener('enter-html-full-screen',enter);wc.removeListener('leave-html-full-screen',exit);}};}
  for(const event of ['did-start-loading','did-stop-loading','page-title-updated','did-navigate','did-navigate-in-page'])wc.on(event,()=>state(l));
  wc.on('page-favicon-updated',(_e,icons)=>{l.icon=/^https:\/\//.test(icons[0]||'')?icons[0]:'';state(l);});
  // Keys work the same whether the page or the Lens bar has focus.
  const keys=(event,input)=>{if(input.type!=='keyDown'||win.isDestroyed())return;const k=String(input.key||'').toLowerCase(),nav=wc.navigationHistory;let done=true;
   if(input.key==='Escape'&&!input.meta&&l.kind==='peek')close(l);else if(l.kind==='popup'&&input.meta&&(input.key==='Enter'||!input.shift&&k==='l'))done=false;else if(input.meta&&input.key==='Enter')promote(l);
   else if(content&&!(input.meta&&(k==='w'||input.shift&&k==='c')))done=false;
   else if(input.meta&&!input.shift&&k==='l'){win.webContents.focus();surfaces.send(win.webContents,{focusAddress:true});}
   else if(input.meta&&!input.shift&&k==='w')leave(l);else if(input.meta&&!input.shift&&k==='r')wc.reload();else if(input.meta&&input.shift&&k==='r')wc.reloadIgnoringCache();
   else if(input.meta&&input.key==='[')nav.canGoBack()&&nav.goBack();else if(input.meta&&input.key===']')nav.canGoForward()&&nav.goForward();
   else if(input.meta&&input.shift&&k==='c'){const url=content?content.url:wc.getURL();if(/^https?:/.test(url))copy(cleanLink(url)||url);}
   else done=false;if(done)event.preventDefault();};
  wc.on('before-input-event',keys);win.webContents.on('before-input-event',keys);
  wc.on('render-process-gone',()=>{if(all().includes(l))close(l);});
  win.on('blur',()=>setTimeout(()=>{if(l.kind!=='peek'||current!==l||win.isDestroyed())return;if(owner?.isFocused())close(l);},0));
  win.once('closed',()=>{if(all().includes(l))close(l);});
  let timer;const remember=()=>{if(l.kind!=='window')return;clearTimeout(timer);timer=setTimeout(()=>{if(!win.isDestroyed())saveBounds(win.getBounds());},400);};
  win.on('resize',()=>{place(l);remember();});win.on('move',remember);
  win.loadFile(surfaces.page('peek.html')).catch(()=>{});
  if(content||live){}else if(url)wc.loadURL(url).catch(()=>{});else{l.hidden=true;view.setVisible(false);}
  return l;}
 // The Lens over the page is not a child window (see the top), so it does what a child window did by itself: it moves
 // with the browser window, and it goes when the browser window is clicked (the same as a click on the page),
 // minimised or hidden. Coming back to Prism with ⌘Tab, the Dock or Mission Control's Lens thumbnail keeps it.
 function bind(l,owner){l.opened=Date.now();const gone=()=>{if(current===l&&l.kind==='peek')close(l);},
   // A focus that lands while the Lens is still opening (the click that opened it, or a tab Prism just focused) is not
   // a click on the browser window.
   focus=()=>{if(current===l&&l.kind==='peek'&&Date.now()-l.opened>700&&!l.win.isDestroyed()&&!l.win.isFocused())close(l);},
   moved=()=>{if(current===l&&l.kind==='peek'&&!l.win.getParentWindow())follow();};
  const events={focus,move:moved,minimize:gone,hide:gone,closed:gone};for(const [event,handler] of Object.entries(events))owner.on(event,handler);
  l.unbind=()=>{if(owner.isDestroyed())return;for(const [event,handler] of Object.entries(events))owner.removeListener(event,handler);};}
 // Lens over the page.
 function open(url,space,content=null){
  if(!/^https?:\/\//i.test(url))return false;const owner=parent();if(!owner||owner.isDestroyed())return false;if(!content)opened();
  if(!content&&current&&!current.content&&current.space===space){current.view.webContents.loadURL(url).catch(()=>{});current.win.focus();return true;}close();
  const area=pageArea();if(!area)return false;const bounds=peekBounds(owner.getContentBounds(),area),still=reduceMotion();
  const l=current=make('peek',space,bounds,url,content),{win,view}=l;bind(l,owner);
  win.once('ready-to-show',()=>{if(current!==l)return;if(still){win.show();return;}
   // From a little way back toward the link that asked for it, into its place.
   l.at=JSON.stringify(bounds);l.from=motion.origin(bounds,screen.getCursorScreenPoint?.());win.setOpacity(0);win.setPosition(l.from.x,l.from.y);win.showInactive();win.focus();view.webContents.focus();
   motion.glide(win,{to:{x:bounds.x,y:bounds.y},ms:360,fade:110}).then(()=>{if(!win.isDestroyed()&&current===l)win.setOpacity(1);});});
  return true;}
 // A tab pulled out of the window: it grows from the pointer into its place, and live is its page, still running.
 function openDropped({url,space,at,live=null}){const work=screen.getDisplayNearestPoint(at).workArea,bounds=dropBounds(work,savedBounds(),at),still=reduceMotion();
  const l=make('window',space,bounds,live?'':url,null,live);windows.add(l);
  l.win.once('ready-to-show',()=>{if(!windows.has(l))return;if(!still){const w=Math.round(bounds.width*.72),h=Math.round(bounds.height*.72);l.win.setBounds({x:Math.round(at.x-w/2),y:Math.round(at.y-HEADER/2),width:w,height:h});l.win.show();l.win.setBounds(bounds,true);setTimeout(()=>{if(windows.has(l)&&!l.win.isDestroyed())place(l);},260);}else l.win.show();l.win.focus();l.view.webContents.focus();});
  return l;}
 // A Lens window (⌥⌘N, or a link from another app). With no address it opens with the address field ready.
 function openWindow(url,space){opened();const owner=parent();const near=owner&&!owner.isDestroyed()?owner.getBounds():{...screen.getCursorScreenPoint(),width:1,height:1};
  const work=screen.getDisplayMatching(near).workArea;
  const l=make('window',space,windowBounds(work,savedBounds(),windows.size),/^https?:\/\//i.test(url||'')?url:'');windows.add(l);
  l.win.once('ready-to-show',()=>{if(!windows.has(l))return;l.win.show();l.win.focus();if(!l.hidden)l.view.webContents.focus();else{l.win.webContents.focus();surfaces.send(l.win.webContents,{focusAddress:true});}});
  return l;}
 // A window a page opened for itself. webContents is the page Chromium made for it; it closes with the window, and
 // the window closes when the page closes itself or the page that opened it goes away.
 function openPopup({webContents,space,bounds}){const view=new WebContentsView({webContents});
  const l=make('popup',space,bounds,'',null,{view,icon:'',mayClose:async()=>true,closed:()=>{if(!webContents.isDestroyed())webContents.close();},back:()=>{}});windows.add(l);
  webContents.once('destroyed',()=>{if(!windows.has(l))return;windows.delete(l);if(!l.win.isDestroyed())l.win.destroy();});
  l.win.once('ready-to-show',()=>{if(!windows.has(l))return;l.win.show();l.win.focus();if(!webContents.isDestroyed())webContents.focus();});
  return l;}
 // Reader in Lens: content = {view, url, title, icon, closed()}. The view is Prism's reader page; Lens owns it from
 // here and closes it with the Lens.
 function openReader(content,space){if(!content?.view||!/^https?:\/\//i.test(content.url||''))return null;return open(content.url,space,content)?current:null;}
 // The browser window moved or changed: the Lens stays over its page. A layout that changes nothing leaves an opening Lens alone.
 function follow(){if(!current||current.win.isDestroyed())return;const owner=parent(),area=pageArea();if(!owner||!area)return;const b=peekBounds(owner.getContentBounds(),area),key=JSON.stringify(b);if(key===current.at&&motion.gliding(current.win))return;
  if(motion.gliding(current.win)){motion.settle(current.win);current.win.setOpacity(1);}current.at=key;current.win.setBounds(b);place(current);}
 function restyle(){for(const l of all())state(l);}
 return {openPopup,guard:fn=>{mayOpen=typeof fn==='function'?fn:null;},leaveWindow:w=>{const l=all().find(x=>x.win===w);if(l)leave(l);return !!l;},closeView:view=>{const l=all().find(x=>x.view===view);if(l)close(l);return !!l;},open,openReader,openWindow,openDropped,detach:()=>detach(),close:()=>close(),closeAll:()=>{for(const l of all())close(l);},closeSpace:space=>{for(const l of all())if(l.space===space)close(l);},promote:l=>promote(l),follow,restyle,isOpen:()=>!!current,windows:()=>[...windows],url:()=>current?.view.webContents.getURL()||'',lens:()=>current};
}
module.exports={createPeek,peekBounds,windowBounds,dropBounds,display};
