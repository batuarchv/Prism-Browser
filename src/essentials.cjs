// Browser basics (0.1 Beta): the things every browser does that Prism did not do yet, in one place, so main.cjs only
// calls in at a few points.
//  · Pop-ups: a page opens a window or tab only after a click or key press (popup-guard.cjs). A blocked one says so
//    once per page, with Open; a site can be allowed for good in its site settings.
//  · Windows a page opens (sign-in, payment) show their address in a bar of their own (peek.cjs openPopup).
//  · Sound waits for a click: a page that starts playing by itself is held silent until the person clicks or types in
//    it (autoplay.cjs says where that does not apply). The tab shows a speaker; clicking it mutes or unmutes.
//  · Closing the window on the Mac hides it and keeps Prism running, as Mac apps do; the Dock icon, a new tab or a
//    link from another app brings it back with its tabs. Close Window is ⇧⌘W.
//  · Certificate errors explain themselves and offer a way through (cert-trust.cjs, error-page.cjs).
//  · Files on this Mac open from File → Open File…, a drop on the window or the Finder (local-files.cjs).
//  · Bookmarks export as the file every browser imports (bookmark-export.cjs).
//  · View Page Source opens the page's source in a tab beside it.
const path=require('node:path'),fs=require('node:fs');
const {createPopupGuard,mayOpen,isGesture,popupBounds}=require('./popup-guard.cjs');
const autoplay=require('./autoplay.cjs'),certs=require('./cert-trust.cjs'),local=require('./local-files.cjs'),bookmarkExport=require('./bookmark-export.cjs');
const {origin}=require('./site-permissions.cjs');
require('./essentials-locales.js');
const SOURCE='view-source:';
// "example.com/page" for the tab and the address field of a source view.
function sourceName(url){try{const u=new URL(String(url).replace(/^view-source:/i,''));const rest=(u.pathname+u.search).replace(/\/$/,'');return u.host.replace(/^www\./,'')+(rest.length>1?rest.slice(0,80):'');}catch{return '';}}
// Menu commands that must not bring a closed window back: they have a window of their own, or they are about closing.
// (Menu rows carry no id, so they are known by the name they were built with.)
const {COMMANDS}=require('./shortcut-keys.js');
const nameOf=id=>COMMANDS.find(c=>c.id===id)?.label||'';
const WINDOWLESS=[nameOf('lens-window'),nameOf('lens-anywhere'),nameOf('board'),'Close Window'].filter(Boolean);
function createEssentials(ctx){
 const {app,dialog,shell,screen,settings,isMac,smoke}=ctx;
 const guard=createPopupGuard(),trust=certs.createTrust();let files=null;
 const F=()=>files||(files=local.createLocalFiles({file:path.join(app.getPath('userData'),'local-files.json')}));
 const tabOf=wc=>ctx.tabs().find(t=>t.view?.webContents===wc),active=()=>ctx.tabs().find(t=>t.id===ctx.activeId());
 const decision=(url,key)=>{const site=origin(url);return site&&ctx.permissions()?.decision?.(site,key)||'ask';};
 const note=(t,url,key)=>{const site=origin(url);if(site&&t.space!=='private')ctx.permissions()?.noted(site,key);};
 const mainWindow=()=>{const w=ctx.win();return w&&!w.isDestroyed()?w:null;};

 // ---- Local pages are served under Prism's own address in every session (tabs, Private, profiles, Lens).
 app.on('session-created',ses=>{try{ses.protocol.handle(local.SCHEME,request=>{try{return local.respond(F(),request);}catch{return Response.error();}});}catch{}});

 // ---- Clicks and key presses, per page: what lets a page open a window and lets its sound through.
 app.on('web-contents-created',(_event,wc)=>{const id=wc.id;
  wc.on('before-mouse-event',(_e,mouse)=>{if(isGesture('mouse',mouse))pressed(wc,id);});
  wc.on('before-input-event',(_e,input)=>{if(isGesture('key',input))pressed(wc,id);});
  wc.once('destroyed',()=>{guard.forget(id);trust.forget(id);});});
 function pressed(wc,id){guard.gesture(id);const t=tabOf(wc);if(!t)return;t.soundSite=autoplay.hostOf(wc.getURL());if(t.held){t.held=false;applyMute(t);ctx.emitLazy();}}

 // ---- Pop-ups
 // Wraps a tab's window-open handler: an opening nobody asked for is refused and remembered; a real window gets the
 // address bar.
 function opener(t,wc,original){return details=>{
  const from=wc.getURL();
  if(!mayOpen({on:settings.blockPopups!==false,decision:t.space==='private'?'ask':decision(from,'popups'),gesture:guard.take(wc.id)})){blocked(t,from,details);return {action:'deny'};}
  const answer=original(details);
  return answer?.action==='allow'?{...answer,outlivesOpener:false,createWindow:options=>popup(t,wc,options)}:answer;};}
 function blocked(t,from,{url,disposition}){
  note(t,from,'popups');const fresh=t.popupsFor!==t.navigationVersion;if(fresh){t.popupsFor=t.navigationVersion;t.popups=[];}
  if(/^https?:\/\//i.test(url||''))t.popups=[...t.popups.slice(-4),{url,window:disposition==='new-window'}];
  if(fresh){t.popupNotice=true;announce();}}
 // Says "Pop-up blocked" once per page, when its tab is in front and no Undo is on the screen.
 let announcing=null;
 function announce(){const t=active(),w=mainWindow();if(!t?.popupNotice||!w||!w.isVisible()||announcing)return;
  const wait=Math.max(0,7200-(Date.now()-(ctx.undoAt()||0)));announcing=setTimeout(()=>{announcing=null;const now=active();if(now!==t||!t.popupNotice||t.popupsFor!==t.navigationVersion)return;t.popupNotice=false;
   ctx.feedback('offer',{message:'Pop-up blocked',button:'Open',action:'popup-open'});},wait);announcing.unref?.();}
 function popup(t,openerContents,options){
  const guest=options.webContents,w=mainWindow(),near=w?w.getBounds():{x:0,y:0,width:1,height:1},work=screen.getDisplayMatching(near).workArea;
  const width=Number.isFinite(options.width)?options.width:520,height=Number.isFinite(options.height)?options.height:640;
  const bounds=popupBounds({width,height,x:Number.isFinite(options.x)?options.x:near.x+Math.round((near.width-width)/2),y:Number.isFinite(options.y)?options.y:near.y+Math.round((near.height-height)/3)},work);
  const isPrivate=t.space==='private';
  for(const event of ['will-navigate','will-redirect'])guest.on(event,(e,url)=>{if(!ctx.allowedTabURL(url)){e.preventDefault();ctx.openExternalLink(guest,url,isPrivate);}});
  const peek=ctx.peek();
  if(peek?.openPopup)peek.openPopup({webContents:guest,space:t.space,bounds});
  else{const child=new ctx.BrowserWindow({...bounds,webContents:guest,autoHideMenuBar:true,fullscreenable:false});child.once('closed',()=>{});}
  return guest;}
 // Lens and pop-up windows follow the same rule for what their own pages open.
 const lensMayOpen=wc=>mayOpen({on:settings.blockPopups!==false,decision:decision(wc.getURL(),'popups'),gesture:guard.take(wc.id)});

 // ---- Sound
 function applyMute(t){const wc=t.view?.webContents;if(wc&&!wc.isDestroyed())wc.setAudioMuted(!!t.muted||!!t.held);}
 const soundLifted=url=>autoplay.maySound({url,on:settings.blockAutoplay!==false,decision:decision(url,'autoplay')});
 // A page arrived in a tab: is its sound held, is it a page on this Mac, a source view, a page behind a warning?
 function arrived(t,wc,url){
  const host=autoplay.hostOf(url),choice=t.space==='private'?'ask':decision(url,'autoplay');
  t.held=!!host&&!autoplay.maySound({url,on:settings.blockAutoplay!==false,decision:choice})&&(choice==='block'||host!==t.soundSite);applyMute(t);
  t.unverified=trust.unverified(url);t.file=local.isLocal(url)?{name:F().nameOf(url),path:F().pathOf(url)}:null;
  if(t.sourceTitle&&!String(url).startsWith(SOURCE)){delete t.customTitle;delete t.sourceTitle;}
  if(t.popupsFor!==t.navigationVersion){t.popups=[];t.popupNotice=false;}}
 let peekGuarded=false;
 function attach(t,view,wc){
  if(!peekGuarded&&ctx.peek()?.guard){ctx.peek().guard(lensMayOpen);peekGuarded=true;}
  applyMute(t);const mine=()=>t.view===view;
  wc.on('audio-state-changed',event=>{if(!mine())return;const on=!!event.audible;if(t.sound===on)return;t.sound=on;if(on)note(t,wc.getURL(),'autoplay');ctx.emitLazy();});
  // (A source view reports its page's address here; the view itself knows it is one.)
  wc.on('did-navigate',(_e,url)=>{if(mine())arrived(t,wc,wc.getURL()||url);});
  // A file dropped on a page opens in a tab of its own. A page can't send a tab to a local address (the engine refuses
  // that before it gets here), and anything a page did start is only stopped.
  wc.on('will-navigate',(event,url)=>{if(!mine())return;
   if(/^file:/i.test(url)){event.preventDefault();const file=event.initiator?'':local.pathFrom(url);if(file&&local.openable(file))openFiles([file],t.space);return;}
   if(local.isLocal(url)&&!F().sameFolder(wc.getURL(),url))event.preventDefault();});
  wc.on('will-frame-navigate',event=>{if(local.isLocal(event.url)&&!F().sameFolder(wc.getURL(),event.url))event.preventDefault();});
 }
 // Links main.cjs should leave to this file: local pages and dropped files.
 const claims=(wc,url)=>/^file:/i.test(String(url||''))||local.isLocal(url);
 function toggleMute(t){if(!t)return;if(t.held){t.held=false;t.soundSite=autoplay.hostOf(t.url);}else t.muted=!t.muted;applyMute(t);ctx.emit();return {muted:!!t.muted};}
 const tabMenu=t=>t?.view&&(t.sound||t.muted)?[{label:t.muted||t.held?'Unmute Tab':'Mute Tab',click:()=>toggleMute(t)}]:[];

 // ---- The window: closing it keeps Prism running on the Mac.
 let closed=false,quitting=0,unsaved=false;
 app.on('before-quit',()=>{quitting=Date.now();const w=mainWindow();if(closed&&w&&(unsaved||ctx.busy()))w.show();});
 app.on('browser-window-focus',()=>{if(quitting&&Date.now()-quitting>1500)quitting=0;});
 app.on('activate',(_event,hasVisibleWindows)=>{if(closed&&!hasVisibleWindows)reveal();});
 const keepsRunning=()=>isMac&&!quitting&&!ctx.leaving()&&!ctx.welcome()&&(!smoke||process.env.PRISM_TEST_KEEP_RUNNING==='1');
 // From the window's close event: true when the window was hidden instead.
 function hideInstead(event){if(!keepsRunning())return false;event?.preventDefault();hide();return true;}
 function hide(){const w=mainWindow();if(!w)return;closed=true;ctx.closeOverlays();
  const gone=()=>{if(closed&&!w.isDestroyed())w.hide();};
  if(w.isFullScreen()){w.once('leave-full-screen',gone);w.setFullScreen(false);}else gone();
  settle().catch(()=>{});}
 // With the window gone, a page that was playing stops (its tab sleeps and comes back where it was); tabs set to
 // never sleep, and a video in picture in picture, carry on. Everything is saved as it would be before quitting.
 async function settle(){unsaved=false;
  for(const t of [...ctx.tabs()]){const wc=t.view?.webContents;if(!wc||wc.isDestroyed())continue;
   if(await ctx.holdsInput(wc).catch(()=>false)){unsaved=true;continue;}
   if(!closed)return;
   if((t.sound||wc.isCurrentlyAudible())&&!t.keepAwake&&!t.pip&&t.view){await Promise.resolve(ctx.captureScroll(t)).catch(()=>{});if(closed&&t.view)ctx.dispose(t);}}
  ctx.persist();ctx.flush();ctx.emit();}
 function reveal(){const w=mainWindow();if(!w)return false;const was=closed;closed=false;
  if(w.isMinimized())w.restore();w.show();w.focus();
  if(was){const t=active();if(t&&!t.view&&t.url)ctx.selectTab(t.id);announce();}return was;}
 // A tab was opened and chosen: the window comes back for it.
 function shown(){if(closed)reveal();}
 function closeWindow(){const focused=ctx.BrowserWindow.getFocusedWindow(),w=mainWindow();
  if(focused&&focused!==w){if(!ctx.peek()?.leaveWindow?.(focused))focused.close();return;}
  if(!w||!w.isVisible())return;if(keepsRunning())hide();else w.close();}
 // The menu bar works with the window closed: a command brings it back first. Close Tab only brings it back, so
 // nothing closes unseen.
 function menuReady(menu){const apart=new Set(WINDOWLESS.map(ctx.menuLabel)),closeTab=ctx.menuLabel(nameOf('close-tab'));
  const walk=items=>{for(const item of items||[]){if(item.submenu)walk(item.submenu.items);if(item.role||typeof item.click!=='function'||apart.has(item.label))continue;
   const run=item.click;item.click=(...args)=>{if(closed){reveal();if(item.label===closeTab)return;}return run.apply(item,args);};}};
  try{walk(menu?.items);}catch{}}

 // ---- Certificates
 app.on('certificate-error',(event,wc,url,error,certificate,callback,isMainFrame)=>{
  if(trust.allowed(url,certificate?.fingerprint)){event.preventDefault();callback(true);return;}
  if(wc&&isMainFrame!==false)trust.note(wc.id,url,error,certificate);});
 // A site that asked browsers to insist on a valid certificate: its plain address is turned to https inside the
 // browser before anything is sent. Nothing else is waited for, so a site without the rule costs 300 ms at most.
 function insists(wc,url){return new Promise(resolve=>{let done=false,request;const end=value=>{if(done)return;done=true;try{request?.abort();}catch{}resolve(value);};
  try{const host=new URL(url).hostname;request=ctx.net.request({method:'HEAD',url:'http://'+host+'/',session:wc.session,redirect:'manual',useSessionCookies:false});
   request.on('redirect',(status,_method,_to,headers)=>{const why=Object.entries(headers||{}).find(([k])=>k.toLowerCase()==='non-authoritative-reason')?.[1];end(status===307&&String(why).includes('HSTS'));});
   request.on('response',()=>end(false));request.on('error',()=>end(false));request.end();}catch{end(false);}
  setTimeout(()=>end(false),300).unref?.();});}
 const pageOptions=()=>({lang:settings.language,dark:ctx.nativeTheme.shouldUseDarkColors,colors:ctx.designColors()});
 // From main.cjs when a page fails to load: true when this file showed its own page for it.
 function failed(t,wc,code,description,url){
  if(local.isLocal(url)){t.failed={code,description};t.error='';ctx.emit();
   wc.executeJavaScript(require('./error-page.cjs').script({code,description:'',url,file:F().nameOf(url),...pageOptions()})).catch(()=>{});return true;}
  const info=certs.isCertCode(code)&&trust.noted(wc.id,url);if(!info)return false;
  t.failed={code,description};t.error='';ctx.emit();certificatePage(t,wc,url,info).catch(()=>{});return true;}
 async function certificatePage(t,wc,url,info){
  const strict=await insists(wc,url);if(wc.isDestroyed()||!t.failed)return;
  const proceed=certs.canProceed(info,strict),back=wc.navigationHistory.canGoBack();
  const choice=await wc.executeJavaScript(require('./error-page.cjs').certificateScript({info,url,proceed,leave:back?'back':'again',...pageOptions()}),true).catch(()=>null);
  if(wc.isDestroyed()||!choice)return;
  if(choice==='proceed'&&proceed){trust.allow(url,info.raw);wc.loadURL(url).catch(()=>{});}
  else if(choice==='leave'){if(wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();else wc.loadURL(url).catch(()=>{});}}

 // ---- Files on this Mac
 const waiting=[];let ready=false;
 app.on('open-file',(event,file)=>{event.preventDefault();if(ready)openFiles([file]);else waiting.push(file);});
 function openFiles(list,space=ctx.space()){let opened=0;
  for(const file of (list||[]).slice(0,20)){const url=typeof file==='string'&&local.openable(file)?F().grant(file):'';if(!url)continue;const t=ctx.makeTab(url,true,space);t.file={name:F().nameOf(url),path:F().pathOf(url)};t.title=t.file.name;opened++;}
  if(opened){ctx.persist();ctx.emit();const w=mainWindow();if(w){if(w.isMinimized())w.restore();w.show();w.focus();}}return opened;}
 async function chooseFiles(){const w=mainWindow();shown();
  const result=await dialog.showOpenDialog(w,{title:ctx.menuLabel('Open File…').replace('…',''),properties:['openFile','multiSelections'],filters:[{name:ctx.menuLabel('Pages and documents'),extensions:local.OPENABLE}]});
  if(result.canceled||!result.filePaths.length)return;if(!openFiles(result.filePaths))return {error:'This file can’t be opened in Prism.'};}
 // An address the person typed that is a file or a source view: the address, or '' when it is neither.
 function typed(value){const text=String(value||'').trim();if(!text)return '';
  if(local.isLocal(text))return F().known(text)?text:'';
  if(text.toLowerCase().startsWith(SOURCE)){const rest=text.slice(SOURCE.length);return /^https?:\/\//i.test(rest)?SOURCE+rest:'';}
  const file=local.pathFrom(text);if(!file)return '';
  if(/^file:/i.test(text))return F().grant(file)||'missing';
  try{return fs.statSync(file).isFile()&&local.openable(file)?F().grant(file):'';}catch{return '';}}
 function go(url){const t=active();if(!t){ctx.makeTab(url,true,ctx.space());ctx.persist();return;}
  t.url=url;t.error='';if(t.view)t.view.webContents.loadURL(url).catch(()=>{});else ctx.attach(t);ctx.emit();ctx.persist();}
 function viewSource(){const t=active();if(!t?.view||!/^https?:\/\//i.test(t.url||'')||t.failed)return {error:'Open a web page to see its source.'};
  const tabs=ctx.tabs(),s=ctx.makeTab(SOURCE+t.url,true,t.space),from=tabs.indexOf(s);
  if(from>=0){tabs.splice(from,1);tabs.splice(tabs.indexOf(t)+1,0,s);}s.customTitle=sourceName(t.url);s.sourceTitle=true;ctx.persist();ctx.emit();}
 async function exportBookmarks(){const library=ctx.library(),w=mainWindow();
  if(!bookmarkExport.count(library.bookmarks,library.folders))return {error:'There are no bookmarks to export.'};
  const result=await dialog.showSaveDialog(ctx.BrowserWindow.getFocusedWindow()||w,{title:ctx.menuLabel('Export Bookmarks…').replace('…',''),defaultPath:path.join(app.getPath('documents'),'Prism Bookmarks.html'),filters:[{name:'HTML',extensions:['html']}]});
  if(result.canceled||!result.filePath)return;
  try{await fs.promises.writeFile(result.filePath,bookmarkExport.exportHTML(library.bookmarks,library.folders,{names:{favorites:ctx.menuLabel('Favorites'),pinned:ctx.menuLabel('Pinned')}}));}catch{return {error:'The bookmarks could not be saved there.'};}
  return {message:'Bookmarks exported.',file:result.filePath};}

 // ---- Actions from the window and the menus
 const OWN=new Set(['tab-mute','popup-open','open-file','open-dropped','view-source','close-window','bookmarks-export','bookmarks-list','file-show']);
 function handles(name,value){if(OWN.has(name))return true;if(name==='navigate')return typeof value==='string'&&value.length<8192&&!!typed(value);
  return (name==='site-info'||name==='site-zoom')&&!!active()?.file;}
 async function action(name,value){const t=active();
  if(name==='tab-mute')return toggleMute(Number.isInteger(value)?ctx.tabs().find(x=>x.id===value):t);
  if(name==='popup-open'){const next=t?.popups?.pop();if(next)ctx.makeTab(next.url,true,t.space);ctx.persist();return;}
  if(name==='open-file')return chooseFiles();
  if(name==='open-dropped'){const list=Array.isArray(value?.paths)?value.paths.filter(p=>typeof p==='string'&&path.isAbsolute(p)):[];if(list.length&&!openFiles(list))return {error:'This file can’t be opened in Prism.'};return;}
  if(name==='view-source')return viewSource();
  if(name==='close-window'){closeWindow();return;}
  if(name==='bookmarks-export')return exportBookmarks();
  // Settings windows are not sent the bookmarks with every state; the Bookmarks tab asks for them.
  if(name==='bookmarks-list'){const library=ctx.library();return ctx.space()==='private'?{bookmarks:[],folders:[]}:{bookmarks:library.bookmarks,folders:library.folders};}
  if(name==='file-show'){if(t?.file?.path)shell.showItemInFolder(t.file.path);return;}
  if(name==='navigate'){const url=typed(value);if(url==='missing')return {error:'This file can’t be found.'};if(url)go(url);return;}
  if(name==='site-zoom'&&t?.view){const wc=t.view.webContents,d=Number(value?.direction)||0,steps=[.5,.67,.75,.8,.9,1,1.1,1.25,1.5,1.75,2,2.5,3],now=wc.getZoomFactor();
   const next=d===0?1:d>0?steps.find(s=>s>now+.001)||3:[...steps].reverse().find(s=>s<now-.001)||.5;wc.setZoomFactor(next);}
  if(name==='site-info'||name==='site-zoom')return t?.file?{site:null,file:t.file,host:t.file.name,zoom:Math.round((t.view?.webContents.getZoomFactor()||1)*100)}:{site:null};
 }
 // What the window is told with every state: nothing of its own; it tidies what only this file knows.
 function snapshot(){for(const t of ctx.tabs())if(!t.view&&(t.sound||t.held)){t.sound=false;t.held=false;}if(active()?.popupNotice)setImmediate(announce);return {};}
 function start(){ready=true;if(waiting.length)openFiles(waiting.splice(0));}
 // Files handed over while Prism was still starting open once its tabs are back.
 const boot=setInterval(()=>{if(!ctx.ready())return;clearInterval(boot);start();},250);boot.unref?.();
 return {opener,attach,claims,tabMenu,toggleMute,hideInstead,stay:()=>{quitting=0;},shown,reveal,hide,closeWindow,menuReady,failed,handles,action,snapshot,start,openFiles,
  hidden:()=>closed,files:F,trust,guard,sameFolder:(a,b)=>F().sameFolder(a,b)};
}
module.exports={createEssentials,sourceName,SOURCE};
