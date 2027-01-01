// Chrome extension APIs that electron-chrome-extensions 4.9 and Electron leave out (0.57), done for real so the Claude
// in Chrome extension works end to end: debugger (CDP on a tab), tab groups (Prism's own groups, tab-groups.cjs),
// tabs.captureVisibleTab, offscreen documents, identity.launchWebAuthFlow, declarativeNetRequest session rules that set
// request headers, downloads.download/search, runtime.getContexts, and messages from web pages an extension lists in
// externally_connectable (claude.ai finishes Claude's sign-in that way). The page side of each call is in
// extension-compat-preload.cjs (extension pages and service workers) and external-messaging-preload.cjs (web pages).
// Every handler goes through the library's "crx-msg" router, which checks the calling extension and, where given, that
// its manifest has the permission. Only tabs Prism registered with the library (normal, non-private tabs) are reachable.
const {BrowserWindow,ipcMain}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const reach=require('./extension-reach.cjs');

// --- pure helpers (unit-tested) ---------------------------------------------------------------------------------------
// Chrome's tab group colours; Prism keeps the name Chrome uses.
const COLORS=['grey','blue','red','yellow','green','pink','purple','cyan','orange'];
// Converts a Chrome match pattern ("https://*.claude.ai/*", "<all_urls>") to a test on a URL.
function matchPattern(pattern,url){
 let u;try{u=new URL(url);}catch{return false;}
 if(pattern==='<all_urls>')return /^(https?|wss?|file|ftp):$/.test(u.protocol);
 const m=/^(\*|https?|wss?|file|ftp):\/\/(\*|\*\.[^/*]+|[^/*]+)?(\/.*)$/.exec(String(pattern||''));if(!m)return false;
 const [,scheme,host='',pathPart]=m;
 if(scheme==='*'?!/^(https?|wss?):$/.test(u.protocol):u.protocol!==scheme+':')return false;
 if(host&&host!=='*'){if(host.startsWith('*.')){const base=host.slice(2);if(u.hostname!==base&&!u.hostname.endsWith('.'+base))return false;}else if(u.hostname!==host)return false;}
 const re=new RegExp('^'+pathPart.split('*').map(s=>s.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*')+'$');
 return re.test(u.pathname+u.search);
}
// declarativeNetRequest urlFilter: "||" anchors a domain, "|" anchors start or end, "*" is a wildcard, "^" a separator.
function urlFilterMatches(filter,url){
 if(typeof filter!=='string'||!filter)return true;let f=filter,start='',end='';
 if(f.startsWith('||')){f=f.slice(2);start='^[a-z][a-z0-9+.-]*:\\/\\/(?:[^/?#]*\\.)?';}else if(f.startsWith('|')){f=f.slice(1);start='^';}
 if(f.endsWith('|')){f=f.slice(0,-1);end='$';}
 const body=f.split('').map(c=>c==='*'?'.*':c==='^'?'(?:[^a-zA-Z0-9_.%-]|$)':c.replace(/[.+?${}()|[\]\\/]/g,'\\$&')).join('');
 try{return new RegExp(start+body+end,'i').test(url);}catch{return false;}
}
const DNR_TYPES={mainFrame:'main_frame',subFrame:'sub_frame',stylesheet:'stylesheet',script:'script',image:'image',font:'font',object:'object',xhr:'xmlhttprequest',ping:'ping',cspReport:'csp_report',media:'media',webSocket:'websocket',other:'other'};
function ruleMatches(rule,details,initiatorDomain){
 const c=rule?.condition||{},type=DNR_TYPES[details.resourceType]||'other';
 if(!urlFilterMatches(c.urlFilter,details.url))return false;
 if(c.regexFilter){try{if(!new RegExp(c.regexFilter).test(details.url))return false;}catch{return false;}}
 if(Array.isArray(c.resourceTypes)&&!c.resourceTypes.includes(type))return false;
 if(Array.isArray(c.excludedResourceTypes)&&c.excludedResourceTypes.includes(type))return false;
 if(Array.isArray(c.requestMethods)&&!c.requestMethods.includes(String(details.method||'').toLowerCase()))return false;
 let host='';try{host=new URL(details.url).hostname;}catch{}
 const inList=(list,h)=>list.some(d=>h===d||h.endsWith('.'+d));
 if(Array.isArray(c.requestDomains)&&!inList(c.requestDomains,host))return false;
 if(Array.isArray(c.excludedRequestDomains)&&inList(c.excludedRequestDomains,host))return false;
 if(Array.isArray(c.initiatorDomains)&&!inList(c.initiatorDomains,initiatorDomain||''))return false;
 return true;
}
// Applies modifyHeaders rules (highest priority first) to a request header object; returns the new headers.
function applyHeaderRules(rules,headers){
 const out={...headers},key=name=>Object.keys(out).find(k=>k.toLowerCase()===String(name).toLowerCase());
 for(const rule of [...rules].sort((a,b)=>(b.priority||1)-(a.priority||1)))for(const h of rule.action?.requestHeaders||[]){
  if(!h||typeof h.header!=='string'||!/^[!#$%&'*+.^_`|~0-9a-z-]+$/i.test(h.header))continue;const k=key(h.header);
  if(h.operation==='remove'){if(k)delete out[k];}
  else if(h.operation==='set'&&typeof h.value==='string'){if(k)delete out[k];out[h.header]=h.value;}
  else if(h.operation==='append'&&typeof h.value==='string'){if(k)out[k]=out[k]+'; '+h.value;else out[h.header]=h.value;}}
 return out;
}
function validRule(rule){return rule&&Number.isInteger(rule.id)&&rule.id>0&&rule.action&&['block','allow','modifyHeaders','upgradeScheme','redirect','allowAllRequests'].includes(rule.action.type);}
// A safe file name for downloads.download: no folders, no leading dots, no control characters.
function safeFileName(name,fallback='download'){const base=String(name||'').split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*]/g,'_').replace(/^\.+/,'').trim().slice(0,200);return base||fallback;}
function uniquePath(dir,name){const ext=path.extname(name),stem=name.slice(0,name.length-ext.length);let p=path.join(dir,name);for(let i=1;fs.existsSync(p)&&i<1000;i++)p=path.join(dir,`${stem} (${i})${ext}`);return p;}
function parseDataURL(url){const m=/^data:([^,;]*)((?:;[^,;]*)*?)(;base64)?,(.*)$/s.exec(url);if(!m)return null;return {mime:m[1]||'text/plain',data:m[3]?Buffer.from(m[4],'base64'):Buffer.from(decodeURIComponent(m[4]),'utf8')};}

// Extension keyboard shortcuts (manifest "commands" with a suggested_key). Returns the parsed chord or null.
function parseShortcut(text,mac=process.platform==='darwin'){if(typeof text!=='string'||!text)return null;const parts=text.split('+').map(s=>s.trim());const key=parts.pop();if(!key)return null;
 const c={meta:false,control:false,alt:false,shift:false,key:key.length===1?key.toLowerCase():key.toLowerCase()};
 for(const m of parts){const k=m.toLowerCase();if(k==='command')c.meta=true;else if(k==='macctrl')c.control=true;else if(k==='ctrl'){if(mac)c.meta=true;else c.control=true;}else if(k==='alt'||k==='option')c.alt=true;else if(k==='shift')c.shift=true;else return null;}
 if(!c.meta&&!c.control&&!c.alt)return null;return c;}
const KEYS={comma:',',period:'.',space:' ',home:'home',end:'end',pageup:'pageup',pagedown:'pagedown',insert:'insert',delete:'delete',up:'arrowup',down:'arrowdown',left:'arrowleft',right:'arrowright'};
function shortcutMatches(c,input){if(!c||input?.type!=='keyDown')return false;const key=String(input.key||'').toLowerCase(),code=String(input.code||'').toLowerCase();
 const want=KEYS[c.key]||c.key;const same=key===want||code==='key'+want||code==='digit'+want||(want.length>1&&key===want);
 return same&&!!input.meta===c.meta&&!!input.control===c.control&&!!input.alt===c.alt&&!!input.shift===c.shift;}
function commandFor(extensionList,input,mac=process.platform==='darwin'){for(const ext of extensionList){const cmds=ext?.manifest?.commands;if(!cmds||typeof cmds!=='object')continue;
 for(const [name,cmd] of Object.entries(cmds)){const s=cmd?.suggested_key;const text=typeof s==='string'?s:(mac?s?.mac:s?.windows||s?.linux)||s?.default;if(shortcutMatches(parseShortcut(text,mac),input))return {extensionId:ext.id,name};}}return null;}

// --- the APIs ------------------------------------------------------------------------------------------------------------
function createExtensionApis({ses,router,store,tabsApi,groups,sidePanelContexts=()=>[],downloadsDir,openWindow,headerHook=null,log=()=>{},onDebugger=()=>{},allowed=()=>false}){
 const handle=router.apiHandler(),extensions=ses.extensions||ses;
 const send=(id,name,...args)=>{try{router.sendEvent(id,name,...args);}catch(error){log(error);}};
 const tabById=tabId=>{const wc=store.getTabById(Number(tabId));return wc&&!wc.isDestroyed()?wc:null;};
 const need=(tabId)=>{const wc=tabById(tabId);if(!wc)throw Error(`No tab with id: ${tabId}.`);return wc;};
 // Only web pages and a blank page can be debugged or pictured (extension-reach.cjs).
 const restricted=url=>!reach.debuggable(url);

 // debugger: one extension at a time per tab, like Chrome. Prism's own short WebAuthn use (passkeys.cjs) is refused
 // while an extension is attached, and the extension is refused while Prism is.
 const attached=new Map();// webContents id → {extensionId, onMessage, onDetach}
 function detach(wcId,reason){const a=attached.get(wcId);if(!a)return;attached.delete(wcId);onDebugger({tabId:wcId,extensionId:a.extensionId,attached:false});const wc=tabById(wcId);
  if(wc){wc.removeListener('destroyed',a.onGone);wc.debugger.removeListener('message',a.onMessage);wc.debugger.removeListener('detach',a.onDetach);try{if(wc.debugger.isAttached())wc.debugger.detach();}catch{}}
  if(reason)send(a.extensionId,'debugger.onDetach',{tabId:wcId},reason);}
 const target=t=>{const id=t?.tabId??(t?.targetId!=null?Number(t.targetId):undefined);if(!Number.isInteger(Number(id)))throw Error('Either tab id or extension id must be specified.');return Number(id);};
 // A debugger never rides along to a page it could not have been attached to. Every tab is watched from the moment
 // the library knows it: when its main frame sets off for such a page the debugger is detached before the page is
 // asked for, so nothing the extension left behind (a script for new documents, say) runs there. heading is where a
 // tab is going before it gets there, so attaching in that gap is refused too.
 const heading=new WeakMap(),watched=new WeakSet();
 function watch(wc){if(!wc||watched.has(wc)||typeof wc.on!=='function')return;watched.add(wc);
  const leave=url=>{if(restricted(url))detach(wc.id,'target_closed');};
  const start=(event,url,inPlace,main)=>{const to=event?.url??url;if(event?.isSameDocument??inPlace)return;
   // A frame of the page setting off for such a page: which debugger session is that frame's can't be told here,
   // so the extension loses its sessions for every frame of this tab. The tab's own session stays.
   if(!(event?.isMainFrame??main)){if(!reach.inside(to))attached.get(wc.id)?.letGo();return;}
   heading.set(wc,to);leave(to);};
  wc.on('did-start-navigation',start);wc.on('did-redirect-navigation',start);
  wc.on('did-navigate',(_e,url)=>{heading.delete(wc);leave(url);});
  wc.on('did-fail-load',(_e,_code,_text,_url,main)=>{if(main)heading.delete(wc);});wc.on('did-stop-loading',()=>heading.delete(wc));}
 for(const wc of store.tabs||[])watch(wc);store.on?.('tab-added',watch);
 handle('debugger.attach',({extension},t,version='1.3')=>{const tabId=target(t),wc=need(tabId);watch(wc);
  if(restricted(wc.getURL())||heading.has(wc)&&restricted(heading.get(wc)))throw Error('Cannot access a chrome:// URL');
  if(attached.has(tabId)||wc.debugger.isAttached())throw Error(`Another debugger is already attached to the tab with id: ${tabId}.`);
  wc.debugger.attach(typeof version==='string'&&/^1\.\d$/.test(version)?version:'1.3');
  // Frames and workers of the page come as sessions of their own (Target.setAutoAttach). One that is not part of
  // the web, such as another extension's frame inside the page, is let go at once and never reaches the extension.
  // A session arrives before its frame has a page (its address is still empty). Until the address is known the
  // extension may only get the session ready; it can run or read nothing there (ready() below).
  const a={extensionId:extension.id,closed:new Set(),children:new Map(),// session id → {targetId, parent, known}
   // Lets a frame's session go: detached on the tab, refused from then on, and reported to the extension if it knew it.
   drop(sessionId,tell=true){const child=a.children.get(sessionId);a.children.delete(sessionId);a.closed.add(sessionId);wc.debugger.sendCommand('Target.detachFromTarget',{sessionId},child?.parent).catch(()=>{});
    if(tell&&child)send(extension.id,'debugger.onEvent',child.parent?{tabId,sessionId:child.parent}:{tabId},'Target.detachedFromTarget',{sessionId,targetId:child.targetId});},
   letGo(){for(const id of [...a.children.keys()])a.drop(id);},
   // The frame's address as the tab reports it now: true once it is part of the web.
   async ready(sessionId){const child=a.children.get(sessionId);if(!child)return false;if(child.known)return true;
    let url='';try{url=(await wc.debugger.sendCommand('Target.getTargetInfo',{targetId:child.targetId}))?.targetInfo?.url||'';}catch{}
    if(a.children.get(sessionId)!==child)return false;if(url==='')return false;if(!reach.inside(url)){a.drop(sessionId);return false;}child.known=true;return true;},
   onMessage:(_e,method,params,sessionId)=>{
    if(method==='Target.attachedToTarget'&&params?.sessionId){const info=params.targetInfo||{};a.children.set(params.sessionId,{targetId:info.targetId,parent:sessionId,known:!!info.url});if(!reach.inside(info.url)){a.drop(params.sessionId,false);return;}}
    else if(method==='Target.targetInfoChanged'){const info=params?.targetInfo||{};for(const [id,child] of a.children)if(child.targetId===info.targetId){if(!reach.inside(info.url)){a.drop(id);return;}if(info.url)child.known=true;}}
    else if(method==='Target.detachedFromTarget'&&params?.sessionId){a.children.delete(params.sessionId);if(a.closed.has(params.sessionId))return;}
    if(sessionId&&a.closed.has(sessionId))return;
    send(extension.id,'debugger.onEvent',sessionId?{tabId,sessionId}:{tabId},method,params);},
   onDetach:(_e,reason)=>{if(attached.get(tabId)===a){attached.delete(tabId);onDebugger({tabId,extensionId:extension.id,attached:false});wc.removeListener('destroyed',a.onGone);wc.debugger.removeListener('message',a.onMessage);wc.debugger.removeListener('detach',a.onDetach);send(extension.id,'debugger.onDetach',{tabId},reason==='target closed'?'target_closed':'canceled_by_user');}}};
  attached.set(tabId,a);onDebugger({tabId,extensionId:extension.id,attached:true});wc.debugger.on('message',a.onMessage);wc.debugger.on('detach',a.onDetach);
  a.onGone=()=>{if(attached.get(tabId)===a){attached.delete(tabId);onDebugger({tabId,extensionId:extension.id,attached:false});send(extension.id,'debugger.onDetach',{tabId},'target_closed');}};wc.once('destroyed',a.onGone);},{permission:'debugger'});
 handle('debugger.detach',({extension},t)=>{const tabId=target(t),a=attached.get(tabId);if(!a||a.extensionId!==extension.id)throw Error(`Debugger is not attached to the tab with id: ${tabId}.`);detach(tabId);},{permission:'debugger'});
 handle('debugger.sendCommand',async({extension},t,method,params)=>{const tabId=target(t),a=attached.get(tabId);
  if(!a||a.extensionId!==extension.id)throw Error(`Debugger is not attached to the tab with id: ${tabId}.`);
  if(typeof method!=='string'||!/^[A-Za-z]+\.[A-Za-z]+$/.test(method))throw Error('Invalid method.');
  // Commands that reach past the tab (other tabs, files, Prism itself) are refused, as Chrome refuses them
  // (extension-reach.cjs), and so is a frame that was let go.
  const no=reach.refusal(method,params);if(no)throw Error(no);
  if(t?.sessionId!=null){if(!a.children.has(t.sessionId))throw Error('No session with given id.');
   if(!reach.setup(method)&&!await a.ready(t.sessionId))throw Error(a.children.has(t.sessionId)?'This frame has not loaded yet.':'No session with given id.');}
  return need(tabId).debugger.sendCommand(method,params&&typeof params==='object'?params:{},t?.sessionId);},{permission:'debugger'});
 handle('debugger.getTargets',()=>[...store.tabs].filter(wc=>!wc.isDestroyed()).map(wc=>({type:'page',id:String(wc.id),tabId:wc.id,title:wc.getTitle(),url:wc.getURL(),attached:attached.has(wc.id)||wc.debugger.isAttached(),faviconUrl:undefined})),{permission:'debugger'});

 // tabs.update and tabs.create: the library only refuses chrome: and javascript: addresses. A tab goes to the web, a
 // blank page or an installed extension's page, and nowhere else; a relative address is the extension's own page.
 const installed=id=>!!extensions.getExtension?.(id);
 const address=(url,extension)=>{let full;try{full=new URL(url,extension?.url).href;}catch{throw Error('Invalid URL');}if(!reach.tabAddress(full,installed))throw Error('Invalid URL');return full;};
 for(const name of ['tabs.update','tabs.create']){let original=null;try{original=router.getHandler?.(name);}catch{}if(!original?.callback)continue;
  handle(name,(event,...args)=>{for(const arg of args)if(arg&&typeof arg==='object'&&arg.url!=null&&arg.url!=='')address(String(arg.url),event.extension);return original.callback(event,...args);},{extensionContext:original.extensionContext,allowRemote:original.allowRemote,permission:original.permission});}

 // tabs.captureVisibleTab: the window's active tab, as a data: URL (jpeg by default, as in Chrome).
 handle('tabs.captureVisibleTab',async({extension},windowId,options)=>{if(windowId&&typeof windowId==='object'){options=windowId;windowId=undefined;}
  const wc=store.getActiveTabOfCurrentWindow?.();if(!wc||wc.isDestroyed())throw Error('No active tab.');
  // As in Chrome, a picture of the page takes access to it: activeTab, or a host permission that covers it.
  const url=wc.getURL(),active=(extension.manifest?.permissions||[]).includes('activeTab');
  if(restricted(url)||!active&&!hostAccess(extension,url)&&!allowed(extension,url))throw Error('Cannot access contents of the page. Extension manifest must request permission to access the respective host.');
  const image=await wc.capturePage();const png=options?.format==='png';
  return png?image.toDataURL():'data:image/jpeg;base64,'+image.toJPEG(Math.max(0,Math.min(100,Number.isFinite(options?.quality)?options.quality:92))).toString('base64');});

 // Tab groups: Chrome's numeric ids map onto Prism's group ids for this run.
 const toNum=new Map(),toKey=new Map();let nextGroup=1;
 const num=key=>{if(!key)return -1;if(!toNum.has(key)){toNum.set(key,nextGroup);toKey.set(nextGroup,key);nextGroup++;}return toNum.get(key);};
 const groupKey=id=>{const key=toKey.get(Number(id));if(!key||!groups.exists(key))throw Error(`No group with id: ${id}.`);return key;};
 const groupInfo=key=>{const g=groups.info(key);return {id:num(key),title:g.title||'',color:COLORS.includes(g.color)?g.color:'grey',collapsed:!!g.collapsed,windowId:g.windowId??-1};};
 const tabsOf=list=>(Array.isArray(list)?list:[list]).map(id=>need(id));
 handle('tabs.group',(_event,options={})=>{const wcs=tabsOf(options.tabIds);if(!wcs.length)throw Error('No tabs given.');
  const key=options.groupId!=null?groupKey(options.groupId):null,created=!key;const result=groups.group(wcs,key);if(!result)throw Error('These tabs can’t be grouped.');
  const info=groupInfo(result);if(created)send(undefined,'tabGroups.onCreated',info);for(const wc of wcs)tabsApi.updated(wc);return info.id;},{permission:'tabGroups'});
 handle('tabs.ungroup',(_event,ids)=>{const wcs=tabsOf(ids),before=new Set(wcs.map(wc=>groups.keyOf(wc)).filter(Boolean));groups.ungroup(wcs);for(const wc of wcs)tabsApi.updated(wc);
  for(const key of before)if(!groups.exists(key))send(undefined,'tabGroups.onRemoved',{id:num(key),title:'',color:'grey',collapsed:false,windowId:-1});},{permission:'tabGroups'});
 handle('tabGroups.get',(_event,id)=>groupInfo(groupKey(id)),{permission:'tabGroups'});
 handle('tabGroups.query',(_event,q={})=>groups.list().map(groupInfo).filter(g=>(q.title==null||g.title===q.title)&&(q.color==null||g.color===q.color)&&(q.collapsed==null||g.collapsed===q.collapsed)&&(q.windowId==null||q.windowId===-2||g.windowId===q.windowId)),{permission:'tabGroups'});
 handle('tabGroups.update',(_event,id,props={})=>{const key=groupKey(id);groups.update(key,{title:typeof props.title==='string'?props.title.slice(0,60):undefined,color:COLORS.includes(props.color)?props.color:undefined,collapsed:typeof props.collapsed==='boolean'?props.collapsed:undefined});
  const info=groupInfo(key);send(undefined,'tabGroups.onUpdated',info);return info;},{permission:'tabGroups'});
 handle('tabGroups.move',(_event,id)=>groupInfo(groupKey(id)),{permission:'tabGroups'});
 const groupIdOf=wc=>num(groups.keyOf(wc));

 // Offscreen documents: one hidden page per extension, as in Chrome. It runs in Prism's browser session with the
 // extension compatibility preload, so it talks to its service worker with chrome.runtime messages.
 const offscreen=new Map();
 handle('offscreen.createDocument',async({extension},params={})=>{if(offscreen.has(extension.id))throw Error('Only a single offscreen document may be created.');
  const url=new URL(String(params.url||''),extension.url);if(url.protocol!=='chrome-extension:'||url.hostname!==extension.id)throw Error('Invalid offscreen URL.');
  const w=new BrowserWindow({show:false,width:400,height:300,skipTaskbar:true,focusable:false,webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}});
  offscreen.set(extension.id,w);w.on('closed',()=>{if(offscreen.get(extension.id)===w)offscreen.delete(extension.id);});
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());
  try{await w.loadURL(url.href);}catch(error){if(offscreen.get(extension.id)===w)offscreen.delete(extension.id);if(!w.isDestroyed())w.destroy();throw error;}},{permission:'offscreen'});
 handle('offscreen.closeDocument',({extension})=>{const w=offscreen.get(extension.id);if(!w)throw Error('No current offscreen document.');offscreen.delete(extension.id);if(!w.isDestroyed())w.destroy();},{permission:'offscreen'});
 handle('offscreen.hasDocument',({extension})=>{const w=offscreen.get(extension.id);return !!w&&!w.isDestroyed();},{permission:'offscreen'});

 // runtime.getContexts: the extension's own pages Prism knows about.
 handle('runtime.getContexts',({extension},filter={})=>{const prefix=`chrome-extension://${extension.id}/`,out=[];
  const add=(contextType,wc,extra={})=>{if(!wc||wc.isDestroyed())return;const url=wc.getURL();if(!url.startsWith(prefix))return;out.push({contextType,contextId:String(wc.id),tabId:-1,windowId:-1,documentId:String(wc.id),frameId:0,documentUrl:url,documentOrigin:prefix.slice(0,-1),incognito:false,...extra});};
  for(const wc of sidePanelContexts())add('SIDE_PANEL',wc);
  const w=offscreen.get(extension.id);if(w&&!w.isDestroyed())add('OFFSCREEN_DOCUMENT',w.webContents);
  for(const wc of store.tabs)if(!wc.isDestroyed())add('TAB',wc,{tabId:wc.id});
  for(const win of BrowserWindow.getAllWindows())if(!win.isDestroyed()&&![...offscreen.values()].includes(win)&&!store.tabs.has?.(win.webContents))add(win.webContents.getType?.()==='window'&&/popup/i.test(win.getTitle())?'POPUP':'TAB',win.webContents);
  const types=Array.isArray(filter?.contextTypes)?filter.contextTypes:null,urls=Array.isArray(filter?.documentUrls)?filter.documentUrls:null;
  return out.filter(c=>(!types||types.includes(c.contextType))&&(!urls||urls.includes(c.documentUrl))&&(!Array.isArray(filter?.tabIds)||filter.tabIds.includes(c.tabId)));});

 // identity.launchWebAuthFlow: the URL loads in a Prism window; the flow ends when it reaches
 // https://<extension id>.chromiumapp.org/…, which never loads. Non-interactive flows stay hidden and time out.
 handle('identity.launchWebAuthFlow',({extension},details={})=>new Promise((resolve,reject)=>{
  let url;try{url=new URL(String(details.url||''));}catch{reject(Error('Invalid URL.'));return;}if(url.protocol!=='https:'&&url.protocol!=='http:'){reject(Error('Invalid URL.'));return;}
  const interactive=!!details.interactive,redirect=`https://${extension.id}.chromiumapp.org/`;let done=false,shown=false;
  const w=new BrowserWindow({show:false,width:520,height:720,title:'Sign in',autoHideMenuBar:true,minimizable:false,fullscreenable:false,webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);if(!w.isDestroyed())w.destroy();if(error)reject(error);else resolve(value);};
  const watch=(event,target)=>{if(typeof target==='string'&&target.startsWith(redirect)){event?.preventDefault?.();finish(null,target);}};
  const wc=w.webContents;wc.on('will-redirect',watch);wc.on('will-navigate',watch);wc.on('did-start-navigation',(e)=>watch(null,e?.url));
  wc.setWindowOpenHandler(({url:u})=>{watch(null,u);return {action:'deny'};});
  wc.on('did-finish-load',()=>{if(done)return;if(interactive){if(!shown){shown=true;w.show();}}else if(details.abortOnLoadForNonInteractive!==false)finish(Error('User interaction required.'));});
  w.on('closed',()=>finish(Error('The user did not approve access.')));
  const wait=interactive?10*60000:Math.max(1000,Math.min(Number(details.timeoutMsForNonInteractive)||1000,60000));
  const timer=setTimeout(()=>finish(Error(interactive?'Authorization page could not be loaded.':'User interaction required.')),wait);
  wc.loadURL(url.href).catch(error=>{if(!done&&!/ERR_ABORTED/.test(String(error?.message)))finish(Error('Authorization page could not be loaded.'));});
 }),{permission:'identity'});

 // declarativeNetRequest session rules. modifyHeaders on request headers is carried out; other actions are kept (so
 // getSessionRules round-trips) but do nothing yet. Rules apply to requests the extension has host access for.
 const sessionRules=new Map();// extension id → rules
 const hostAccess=(ext,url)=>{const m=ext?.manifest||{};return [...(m.host_permissions||[]),...(m.permissions||[]).filter(p=>/[:<]/.test(p))].some(p=>matchPattern(p,url));};
 const dnr=['declarativeNetRequest','declarativeNetRequestWithHostAccess'];
 const dnrHandle=(name,fn)=>handle(name,(event,...args)=>{const p=event.extension?.manifest?.permissions||[];if(!dnr.some(x=>p.includes(x)))throw Error(`${name} requires the declarativeNetRequest permission`);return fn(event,...args);});
 dnrHandle('declarativeNetRequest.updateSessionRules',({extension},options={})=>{const rules=new Map((sessionRules.get(extension.id)||[]).map(r=>[r.id,r]));
  for(const id of options.removeRuleIds||[])rules.delete(id);for(const rule of options.addRules||[]){if(!validRule(rule))throw Error('Invalid rule.');if(rules.has(rule.id))throw Error(`Rule with id ${rule.id} does not have a unique ID.`);rules.set(rule.id,JSON.parse(JSON.stringify(rule)));}
  if(rules.size>5000)throw Error('Too many rules.');if(rules.size)sessionRules.set(extension.id,[...rules.values()]);else sessionRules.delete(extension.id);});
 dnrHandle('declarativeNetRequest.getSessionRules',({extension},filter={})=>(sessionRules.get(extension.id)||[]).filter(r=>!Array.isArray(filter?.ruleIds)||filter.ruleIds.includes(r.id)));
 dnrHandle('declarativeNetRequest.updateDynamicRules',()=>{throw Error('Dynamic rules are not supported in Prism yet.');});
 dnrHandle('declarativeNetRequest.getDynamicRules',()=>[]);
 // An extension that unloads (removed, disabled, updated) lets go of its tabs, offscreen page and rules.
 extensions.on('extension-unloaded',(_e,ext)=>{for(const [wcId,a] of [...attached])if(a.extensionId===ext.id)detach(wcId);const w=offscreen.get(ext.id);offscreen.delete(ext.id);if(w&&!w.isDestroyed())w.destroy();sessionRules.delete(ext.id);});
 const initiator=d=>{try{return new URL(d.referrer||d.frame?.url||'').hostname;}catch{return '';}};
 const matching=(details,action)=>{const hits=[];for(const [id,rules] of sessionRules){const ext=extensions.getExtension(id);if(!ext||!hostAccess(ext,details.url))continue;for(const r of rules)if(r.action.type===action&&ruleMatches(r,details,initiator(details)))hits.push(r);}return hits;};
 // One listener per session in Electron, so Prism's own header changes (headerHook: the Google sign-in identity, 0.61)
 // run here first, then the extensions' rules on top.
 ses.webRequest.onBeforeSendHeaders((details,callback)=>{let own=null;try{own=headerHook?.(details)||null;}catch{}if(own)details={...details,requestHeaders:own};
  if(!sessionRules.size){callback(own?{requestHeaders:own}:{});return;}const rules=matching(details,'modifyHeaders');callback(rules.length?{requestHeaders:applyHeaderRules(rules,details.requestHeaders)}:own?{requestHeaders:own}:{});});

 // downloads.download/search. data: and blob:-free URLs only; a data: URL is written straight to the Downloads folder.
 const downloads=new Map();let nextDownload=1;
 const record=(item)=>{downloads.set(item.id,item);return item;};
 handle('downloads.download',async({extension},options={})=>{const url=String(options.url||'');const id=nextDownload++;
  const dir=downloadsDir();fs.mkdirSync(dir,{recursive:true});
  if(url.startsWith('data:')){const parsed=parseDataURL(url);if(!parsed)throw Error('Invalid URL.');if(parsed.data.length>200*1024*1024)throw Error('File too large.');
   const ext={'image/gif':'.gif','image/png':'.png','image/jpeg':'.jpg','application/json':'.json','text/plain':'.txt','text/csv':'.csv','application/pdf':'.pdf'}[parsed.mime]||'';
   let name=safeFileName(options.filename,'download'+ext);if(!path.extname(name)&&ext)name+=ext;const file=options.conflictAction==='overwrite'?path.join(dir,name):uniquePath(dir,name);
   const item=record({id,url:url.slice(0,64),finalUrl:url.slice(0,64),filename:file,mime:parsed.mime,state:'in_progress',bytesReceived:0,totalBytes:parsed.data.length,fileSize:parsed.data.length,startTime:new Date().toISOString(),exists:false,byExtensionId:extension.id,byExtensionName:extension.name,incognito:false,danger:'safe',paused:false,canResume:false,error:undefined});
   send(extension.id,'downloads.onCreated',{...item});
   await fs.promises.writeFile(file,parsed.data);Object.assign(item,{state:'complete',bytesReceived:parsed.data.length,exists:true,endTime:new Date().toISOString()});
   send(extension.id,'downloads.onChanged',{id,state:{previous:'in_progress',current:'complete'},filename:{current:file},exists:{previous:false,current:true}});return id;}
  if(!/^https?:\/\//i.test(url))throw Error('Invalid URL.');
  record({id,url,finalUrl:url,filename:'',state:'in_progress',bytesReceived:0,totalBytes:0,startTime:new Date().toISOString(),exists:false,byExtensionId:extension.id,byExtensionName:extension.name,incognito:false,danger:'safe',paused:false,canResume:false});
  pendingNames.push({url,id,extensionId:extension.id,filename:options.filename?safeFileName(options.filename):''});ses.downloadURL(url);return id;},{permission:'downloads'});
 const pendingNames=[];
 ses.on('will-download',(_event,item)=>{const i=pendingNames.findIndex(p=>p.url===item.getURL()||p.url===item.getURLChain?.()[0]);if(i<0)return;const p=pendingNames.splice(i,1)[0],rec=downloads.get(p.id);
  if(p.filename){try{item.setSavePath(uniquePath(downloadsDir(),p.filename));}catch{}}
  item.on('updated',()=>{if(rec)Object.assign(rec,{bytesReceived:item.getReceivedBytes(),totalBytes:item.getTotalBytes(),filename:item.getSavePath()||rec.filename});});
  item.once('done',(_e,state)=>{if(!rec)return;const current=state==='completed'?'complete':'interrupted';Object.assign(rec,{state:current,filename:item.getSavePath(),exists:state==='completed',endTime:new Date().toISOString()});
   send(p.extensionId,'downloads.onChanged',{id:p.id,state:{previous:'in_progress',current},filename:{current:item.getSavePath()}});});});
 handle('downloads.search',({extension},q={})=>[...downloads.values()].filter(d=>d.byExtensionId===extension.id&&(q.id==null||d.id===q.id)&&(q.state==null||d.state===q.state)&&(q.filenameRegex==null||new RegExp(q.filenameRegex).test(d.filename))).slice(0,Number(q.limit)||1000).map(d=>({...d})),{permission:'downloads'});
 for(const name of ['downloads.open','downloads.show'])handle(name,({extension},id)=>{const d=downloads.get(Number(id));if(!d||d.byExtensionId!==extension.id||d.state!=='complete')throw Error('Download must be complete.');require('electron').shell.showItemInFolder(d.filename);},{permission:'downloads'});
 handle('downloads.erase',({extension},q={})=>{const out=[];for(const [id,d] of downloads)if(d.byExtensionId===extension.id&&(q.id==null||q.id===id)){downloads.delete(id);out.push(id);}return out;},{permission:'downloads'});

 // externally_connectable: web pages an extension lists (claude.ai for Claude) may message it, with
 // chrome.runtime.sendMessage(extensionId, message). Replies come back through runtime.externalResponse.
 const pendingReplies=new Map();let nextReply=1;
 const connectable=(ext,url)=>{const m=ext?.manifest?.externally_connectable;return !!m&&Array.isArray(m.matches)&&m.matches.some(p=>p!=='<all_urls>'&&matchPattern(p,url));};
 const allowedFor=url=>extensions.getAllExtensions().filter(ext=>connectable(ext,url)).map(ext=>ext.id);
 ipcMain.on('prism-external-ids',(event,url)=>{let ids=[];try{if(event.sender.session===ses&&typeof url==='string'&&/^https:\/\//.test(url))ids=allowedFor(url);}catch{}event.returnValue=ids;});
 ipcMain.handle('prism-external-message',async(event,extensionId,message)=>{const wc=event.sender,frame=event.senderFrame,url=frame?.url||wc.getURL();
  if(wc.session!==ses)throw Error('Could not establish connection. Receiving end does not exist.');
  const ext=extensions.getExtension(String(extensionId||''));if(!ext||!connectable(ext,url))throw Error('Could not establish connection. Receiving end does not exist.');
  let json;try{json=JSON.parse(JSON.stringify(message??null));}catch{throw Error('Message must be JSON-serializable.');}
  if(JSON.stringify(json).length>64*1024*1024)throw Error('Message length exceeded maximum allowed length.');
  const origin=new URL(url).origin,tab=store.tabs.has?.(wc)?tabsApi.details(wc):undefined;
  const sender={url,origin,frameId:frame&&frame!==wc.mainFrame?frame.routingId:0,documentId:String(wc.id),...(tab?{tab}:{})};
  const id=nextReply++;
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingReplies.delete(id);resolve(undefined);},5*60000);
   pendingReplies.set(id,{extensionId:ext.id,resolve:v=>{clearTimeout(timer);pendingReplies.delete(id);resolve(v);},reject:e=>{clearTimeout(timer);pendingReplies.delete(id);reject(e);}});
   const listening=(router.listeners?.get('runtime.onMessageExternal')||[]).some(l=>l.extensionId===ext.id);
   const deliver=()=>send(ext.id,'runtime.onMessageExternal',id,json,sender);
   if(listening)deliver();else ses.serviceWorkers.startWorkerForScope(`chrome-extension://${ext.id}/`).then(async()=>{for(let i=0;i<30&&!(router.listeners?.get('runtime.onMessageExternal')||[]).some(l=>l.extensionId===ext.id);i++)await new Promise(r=>setTimeout(r,100));deliver();},()=>{pendingReplies.get(id)?.reject(Error('Could not establish connection. Receiving end does not exist.'));});});});
 handle('runtime.externalResponse',({extension},id,value,none)=>{const p=pendingReplies.get(Number(id));if(!p||p.extensionId!==extension.id)return;if(none)p.resolve(undefined);else{try{p.resolve(JSON.parse(JSON.stringify(value??null)));}catch{p.resolve(undefined);}}});

 return {groupIdOf,stopDebugger:wcId=>detach(wcId,'canceled_by_user'),attachedBy:wcId=>attached.get(wcId)?.extensionId||null,offscreen:id=>offscreen.get(id)||null,sessionRules:id=>sessionRules.get(id)||[],
  dispose(){for(const wcId of [...attached.keys()])detach(wcId);for(const w of offscreen.values())if(!w.isDestroyed())w.destroy();offscreen.clear();}};
}
module.exports={createExtensionApis,parseShortcut,shortcutMatches,commandFor,matchPattern,urlFilterMatches,ruleMatches,applyHeaderRules,safeFileName,parseDataURL,COLORS};
