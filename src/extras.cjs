// What 0.71's page extras need from the app: a video's frame, watched pages, a site's daily time, your own filter
// lists, and the page's own "leave?" question. Each piece's rules live in its own file; this one joins them to Prism.
const fs=require('node:fs'),path=require('node:path');
const {WebContentsView,Notification,net,nativeImage}=require('electron');
const {grabFrame}=require('./video-frame.cjs');
const WATCH_WORLD=1071;
function createExtras(d){
 const T=d.T,data=d.userData,note=(message,name)=>d.feedback('note',{message,name});
 const readJSON=file=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return null;}};
 const writeJSON=(file,value)=>{try{fs.writeFileSync(file+'.tmp',JSON.stringify(value),{mode:0o600});fs.renameSync(file+'.tmp',file);}catch{}};

 // ───────── Video frame ─────────
 async function videoFrame(t,how,{frame=null,point=null,board=null}={}){const wc=t?.view?.webContents;if(!wc||wc.isDestroyed())return {error:T('Open a page first.')};
  let got;try{got=await grabFrame({wc,frame,point,nativeImage});}catch(error){const message=T(error.message);note(message);return {error:message};}
  if(how==='copy'){const done=await require('./copy-image.cjs').copyImage(got.image);const message=T(done?'Video frame copied':'The picture could not be copied.');note(message);if(!done)return {error:message};return {width:got.image.getSize().width};}
  if(how==='board'){if(t.space==='private')return {error:T('Not in Private.')};try{const r=await d.moodboard().catchImage({url:got.image.toDataURL(),page:wc.getURL(),wc,point,board});d.boardSaved(r);return {board:r.board};}catch(error){note(error.message);return {error:error.message};}}
  const dir=d.downloads(),{name:base,ext}=path.parse(got.name);let file=path.join(dir,base+ext);for(let n=2;fs.existsSync(file);n++)file=path.join(dir,base+' '+n+ext);
  try{await fs.promises.writeFile(file,got.image.toPNG());}catch{const message=T('The frame could not be saved.');note(message);return {error:message};}
  d.feedback('screenshot',{file,message:'Video frame saved'});return {file};}
 // The rows of the page's menu. YouTube puts its own layer over the video, so its whole page has them.
 function frameMenu(t,params){const how=(kind,more)=>()=>videoFrame(t,kind,{frame:params.mediaType==='video'?params.frame:null,...more});
  let site='';try{site=new URL(t.url).hostname;}catch{}return {page:/(^|\.)youtube\.com$/.test(site)&&/\/(watch|shorts|live)/.test(t.url),copy:how('copy'),save:how('save'),board:t.space==='private'||!d.moodboard()?null:id=>videoFrame(t,'board',{frame:params.mediaType==='video'?params.frame:null,board:id})};}

 // ───────── The page's own "leave?" question ─────────
 // Chrome asks only on pages you have clicked or typed on; so does Prism. The page is asked the way a browser asks it,
 // which also lets Discord put its sign-in away.
 const PROBE=`(()=>{if(!navigator.userActivation?.hasBeenActive)return false;const e=document.createEvent('BeforeUnloadEvent');e.initEvent('beforeunload',false,true);dispatchEvent(e);return e.defaultPrevented||!!e.returnValue;})()`;
 const leaveBox=url=>{let host='';try{host=new URL(url).hostname.replace(/^www\./,'');}catch{}return {type:'question',message:T('Leave this page?'),detail:T('{site} says changes you made may not be saved.').replace('{site}',host||T('This page')),buttons:[T('Stay'),T('Leave')],defaultId:0,cancelId:0};};
 // true: close it. The tab is shown first, so you can see which page is asking.
 async function mayLeave(t,{show=true,window=d.window()}={}){const wc=t?.view?.webContents;if(!wc||wc.isDestroyed()||t.hung||wc.isCrashed())return true;
  if(!await d.within(wc.executeJavaScript(PROBE),1500,false))return true;if(show)d.selectTab(t.id);const answer=await d.dialog.showMessageBox(...(window?[window]:[]),leaveBox(wc.getURL()));return answer.response===1;}
 // Going to another page or reloading: Electron would silently stay, so the question is asked here.
 function guard(wc,t){wc.on('will-prevent-unload',event=>{if(wc._prismClosing||wc.isDestroyed())return;const w=d.window();if(!w||w.isDestroyed()){event.preventDefault();return;}
  if(d.dialog.showMessageBoxSync(w,leaveBox(wc.getURL()))===1)event.preventDefault();else{t.loading=false;d.emit();}});}

 // ───────── Daily time ─────────
 let toldSite='';
 const limits=require('./site-limits.cjs').createSiteLimits({limits:()=>d.settings.siteLimits||{},time:host=>d.spectrum.timeOn(host),day:()=>require('./spectrum.cjs').dayKey(Date.now()),
  notify:({host,minutes})=>{toldSite=host;d.feedback('offer',{message:T('{time} on {site} today. That’s the time you set.').replace('{time}',span(minutes)).replace('{site}',host),button:'10 more minutes',action:'site-limit-more'});}});
 const span=minutes=>minutes<60?T('{m} min').replace('{m}',minutes):minutes%60?T('{h} h {m} min').replace('{h}',Math.floor(minutes/60)).replace('{m}',minutes%60):T('{h} h').replace('{h}',minutes/60);
 const checkLimit=()=>{if(!Object.keys(d.settings.siteLimits||{}).length)return null;const front=d.front();return front&&front.space!=='private'?limits.check(front.host):null;};
 function setLimit(value){const {cleanHost,normalizeLimits}=require('./site-limits.cjs'),host=cleanHost(value?.host);if(!host)return {error:T('Enter a website.')};const next={...d.settings.siteLimits};if(value.minutes)next[host]=Number(value.minutes);else delete next[host];
  d.settings.siteLimits=normalizeLimits(next);limits.reset(host);d.saveSettings();d.emit();return {ok:true};}

 // ───────── Watched pages ─────────
 const READER=fs.readFileSync(path.join(__dirname,'watch-read.js'),'utf8'),specs=new Map();
 const {ipcMain}=require('electron');
 ipcMain.on('prism-watch-spec',event=>{const job=specs.get(event.sender.id);event.returnValue=job&&event.senderFrame===event.sender.mainFrame?job.spec:null;});
 ipcMain.on('prism-watch-result',(event,got)=>{const job=specs.get(event.sender.id);if(job&&event.senderFrame===event.sender.mainFrame)job.done(got&&typeof got.value==='string'?{value:got.value.slice(0,20000),title:String(got.title||'').slice(0,300)}:null);});
 // The page opens in a view of its own that is never put in a window: silent, without pictures, popups, dialogs or downloads.
 function look(w){const ses=d.sessionFor(w.space);if(!ses||!net.isOnline())return Promise.resolve(null);
  return new Promise(resolve=>{const view=new WebContentsView({webPreferences:{session:ses,preload:path.join(__dirname,'watch-preload.cjs'),images:false,disableDialogs:true,backgroundThrottling:false,sandbox:true,contextIsolation:true,nodeIntegration:false,autoplayPolicy:'user-gesture-required'}}),wc=view.webContents,id=wc.id;
   let over=false;const noFiles=(event,_item,from)=>{if(from===wc)event.preventDefault();};
   const done=got=>{if(over)return;over=true;clearTimeout(timer);specs.delete(id);ses.off('will-download',noFiles);setImmediate(()=>{if(!wc.isDestroyed())wc.close();});resolve(got);};
   const timer=setTimeout(()=>done(null),45000);wc._prismWatch=true;specs.set(id,{spec:w.spec,done});view.setBounds({x:0,y:0,width:1280,height:900});wc.setAudioMuted(true);wc.setWindowOpenHandler(()=>({action:'deny'}));ses.on('will-download',noFiles);
   wc.on('render-process-gone',()=>done(null));wc.on('did-fail-load',(_e,code,_d,_u,main)=>{if(main&&code!==-3)done(null);});wc.on('did-navigate',(_e,_u,status)=>{if(status>=400)done(null);});wc.loadURL(w.url).catch(()=>{});});}
 let told=null;const watchFile=path.join(data,'page-watches.json');
 const openWatch=w=>d.openIn(w.url,w.space).then(()=>watches.seen(w.url)).catch(()=>{});
 const watches=require('./page-watch.cjs').createPageWatches({load:()=>readJSON(watchFile),save:list=>writeJSON(watchFile,list),read:look,changed:()=>d.emit(),every:()=>d.saving()?3*3600000:3600000,
  notify:(w,change)=>{const hidden=d.locked(w.space),title=hidden?T('A page you’re watching changed'):w.title||w.url,body=hidden?'':change.from?change.from+' → '+change.to:change.to;told?.({title,body});if(told||!Notification.isSupported())return;const n=new Notification({title,body});n.on('click',()=>openWatch(w));n.show();}});
 async function pick(t){const wc=t?.view?.webContents;if(!wc||wc.isDestroyed())return null;return d.within(wc.executeJavaScriptInIsolatedWorld(WATCH_WORLD,[{code:READER+'\n;globalThis.__prismWatch.pick();'}]),2500,null);}
 async function toggleWatch(t){if(!t||t.space==='private'||!/^https?:/i.test(t.url||''))return {error:T('Open a page first.')};const have=watches.find(t.url);
  if(have.length){for(const w of have)watches.remove(w.id);d.offerUndo(T('No longer watching this page'),()=>{for(const w of have)watches.restore(w);});return {on:false};}
  if(!t.view)d.selectTab(t.id);const got=await pick(t);try{if(!got)throw Error('There is nothing to read on this page.');const w=watches.add({url:t.url,title:t.customTitle||t.title,space:t.space,spec:got.spec,value:got.value});
   const what=w.spec.kind==='page'?T('Prism will tell you when this page changes'):T('Prism will tell you when this changes: {what}').replace('{what}',String(got.value).slice(0,60));note(what);return {on:true,kind:w.spec.kind,value:got.value};}catch(error){const message=T(error.message);note(message);return {error:message};}}
 const watchMenu=t=>t.space==='private'||!/^https?:/i.test(t.url||'')?null:{on:watches.find(t.url).length>0,toggle:()=>toggleWatch(t)};

 // ───────── Your own filter lists ─────────
 const lists=require('./filter-lists.cjs').createFilterLists({dir:path.join(data,'filter-lists'),fetch:(url,options)=>net.fetch(url,options),changed:()=>{const b=d.blocker();if(b&&b.extra!==lists?.engine())b.setExtra(lists.engine());d.emit();}});
 d.blocker()?.setExtra(lists.engine());
 async function listAction(value){const c=value?.command;try{if(c==='add')return {ok:true,...await lists.add(value.url)};if(c==='remove')await lists.remove(value.url);else if(c==='toggle')await lists.toggle(value.url,value.on);else if(c==='refresh')await lists.refresh({force:true});return {ok:true};}catch(error){return {error:T(error.message)};}}

 const timers=[];
 function start(){timers.push(setInterval(checkLimit,15000),setInterval(()=>watches.tick().catch(()=>{}),5*60000),setInterval(()=>lists.refresh().catch(()=>{}),3*3600000));
  const first=setTimeout(()=>{watches.tick().catch(()=>{});lists.refresh().catch(()=>{});},60000);for(const t of [...timers,first])t.unref?.();}
 async function action(name,value,t){
  if(name==='site-limits')return {rows:limits.rows(),choices:require('./site-limits.cjs').CHOICES};
  if(name==='site-limit')return setLimit(value);
  if(name==='site-limit-more'){if(toldSite)limits.more(toldSite);return;}
  if(name==='filter-list')return listAction(value);
  if(name==='page-watch')return toggleWatch(value?.id?d.tab(value.id):t);
  if(name==='page-watch-remove'){const w=watches.remove(value);if(w)d.offerUndo(T('No longer watching this page'),()=>watches.restore(w));return;}
  if(name==='page-watch-open'){const w=watches.raw().find(x=>x.id===value);if(w)await openWatch(w);return;}
  if(name==='video-frame')return videoFrame(t,value?.how||'copy',{board:value?.board});
 }
 const NAMES=new Set(['site-limits','site-limit','site-limit-more','filter-list','page-watch','page-watch-remove','page-watch-open','video-frame']);
 return {handles:name=>NAMES.has(name),action,start,frameMenu,videoFrame,guard,mayLeave,watchMenu,watches,limits,checkLimit,lists,seen:url=>watches.seen(url),onNotify:fn=>{told=fn;},
  // For Settings: watched pages of a locked space stay out of the list.
  snapshot:privateMode=>({filterLists:lists.list(),watches:privateMode?[]:watches.list().filter(w=>!d.locked(w.space))})};
}
module.exports={createExtras};
