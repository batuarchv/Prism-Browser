// Chrome extension APIs that Electron and electron-chrome-extensions 4.9 do not provide, for extension pages and
// service workers. Calls go through the library's "crx-msg" router, which checks the calling extension and the
// permission each API needs; the main-process side is src/side-panel.cjs (sidePanel) and src/extension-apis.cjs
// (debugger, tabGroups, tabs.group/ungroup/captureVisibleTab, offscreen, identity, declarativeNetRequest session rules,
// downloads, runtime.getContexts and messages from externally_connectable web pages).
// - New namespaces are added before the library runs. The library then replaces a few of them with its own stand-ins
//   (downloads) and rebuilds tabs, runtime and storage, then freezes `chrome`; Prism's additions to those are put
//   back just before that freeze (see afterLibrary), when the objects are plain and still writable.
// - chrome.alarms runs on timers while the worker is alive.
const {contextBridge,ipcRenderer}=require('electron');
if(process.type==='service-worker'||location.href.startsWith('chrome-extension://')){
 try{
  const counts=new Map();
  contextBridge.exposeInMainWorld('prismExtensionBridge',{
   invoke:(id,name,args)=>ipcRenderer.invoke('crx-msg',id,name,...args),
   // Events from the main process: the router only sends an event to contexts that asked for it.
   listen:(id,name,callback)=>{const n=counts.get(name)||0;if(n===0)ipcRenderer.send('crx-add-listener',id,name);counts.set(name,n+1);ipcRenderer.on('crx-'+name,(_event,...args)=>callback(...args));}});
  contextBridge.executeInMainWorld({func:()=>{
   const bridge=globalThis.prismExtensionBridge;delete globalThis.prismExtensionBridge;
   const chrome=globalThis.chrome;if(!bridge||!chrome||!chrome.runtime?.id)return;const extensionId=chrome.runtime.id;
   // Electron exposes bindings for some of these (offscreen, declarativeNetRequest, alarms) that do nothing useful, so
   // Prism's own replace them; anything else Electron already has is left alone.
   const replace=new Set(['offscreen','declarativeNetRequest','alarms']);
   const define=(name,value)=>{if(chrome[name]&&!replace.has(name))return;try{Object.defineProperty(chrome,name,{value:Object.freeze(value),enumerable:true,configurable:true});}catch(error){console.error('Prism chrome.'+name,error);}};
   // An event whose listeners are fed by the main process once the first one is added.
   const remote=(name,wrap)=>{const listeners=new Set();let wired=false;return {addListener:f=>{if(typeof f!=='function')return;listeners.add(f);if(!wired){wired=true;bridge.listen(extensionId,name,(...args)=>{for(const g of [...listeners])try{wrap?wrap(g,...args):g(...args);}catch(error){console.error(error);}});}},
    removeListener:f=>listeners.delete(f),hasListener:f=>listeners.has(f),hasListeners:()=>listeners.size>0};};
   const local=()=>{const listeners=new Set();return [{addListener:f=>{if(typeof f==='function')listeners.add(f);},removeListener:f=>listeners.delete(f),hasListener:f=>listeners.has(f),hasListeners:()=>listeners.size>0},(...args)=>{for(const f of listeners)try{f(...args);}catch(error){console.error(error);}}];};
   const inert=()=>local()[0];
   // Promise API with the optional trailing callback Chrome also accepts; errors reach callbacks as runtime.lastError.
   let lastError;
   const withCallback=(result,args)=>{const callback=typeof args[args.length-1]==='function'?args.pop():null;const promise=Promise.resolve().then(()=>result(args));if(!callback)return promise;
    promise.then(value=>callback(value),error=>{lastError={message:String(error?.message||error).replace(/^Error invoking remote method 'crx-msg': (Error: )?/,'')};try{callback();}finally{lastError=undefined;}});};
   const clean=error=>{throw new Error(String(error?.message||error).replace(/^Error invoking remote method 'crx-msg': (Error: )?/,''));};
   const call=name=>(...args)=>withCallback(rest=>bridge.invoke(extensionId,name,rest).catch(clean),args);

   define('sidePanel',{setOptions:call('sidePanel.setOptions'),getOptions:call('sidePanel.getOptions'),open:call('sidePanel.open'),close:call('sidePanel.close'),setPanelBehavior:call('sidePanel.setPanelBehavior'),getPanelBehavior:call('sidePanel.getPanelBehavior'),getLayout:()=>Promise.resolve({side:'right'}),onOpened:inert(),onClosed:inert()});

   {const [onAlarm,fire]=local(),alarms=new Map();
    const clear=name=>{const a=alarms.get(name);if(!a)return false;clearTimeout(a.timer);clearInterval(a.timer);alarms.delete(name);return true;};
    const info=a=>({name:a.name,scheduledTime:a.scheduledTime,...(a.periodInMinutes?{periodInMinutes:a.periodInMinutes}:{})});
    const create=(name,options)=>{if(typeof name==='object'){options=name;name='';}name=String(name??'');options=options||{};clear(name);
     const period=Number(options.periodInMinutes)>0?Number(options.periodInMinutes):0,delay=Number.isFinite(options.when)?Math.max(0,options.when-Date.now()):Math.max(0,(Number(options.delayInMinutes)||period)*60000);
     const a={name,periodInMinutes:period||undefined,scheduledTime:Date.now()+delay};alarms.set(name,a);
     a.timer=setTimeout(()=>{fire(info(a));if(period){a.scheduledTime=Date.now()+period*60000;a.timer=setInterval(()=>{a.scheduledTime=Date.now()+period*60000;fire(info(a));},period*60000);}else alarms.delete(name);},delay);};
    define('alarms',{create:(...args)=>withCallback(([name,options])=>create(name,options),args),get:(...args)=>withCallback(([name])=>alarms.has(String(name??''))?info(alarms.get(String(name??''))):undefined,args),
     getAll:(...args)=>withCallback(()=>[...alarms.values()].map(info),args),clear:(...args)=>withCallback(([name])=>clear(String(name??'')),args),clearAll:(...args)=>withCallback(()=>[...alarms.keys()].map(clear).length>0,args),onAlarm});}

   const enumOf=list=>Object.freeze(Object.fromEntries(list.map(k=>[k.toUpperCase(),k])));
   define('tabGroups',{TAB_GROUP_ID_NONE:-1,Color:enumOf(['grey','blue','red','yellow','green','pink','purple','cyan','orange']),
    get:call('tabGroups.get'),query:call('tabGroups.query'),update:call('tabGroups.update'),move:call('tabGroups.move'),
    onCreated:remote('tabGroups.onCreated'),onUpdated:remote('tabGroups.onUpdated'),onRemoved:remote('tabGroups.onRemoved'),onMoved:inert()});
   define('debugger',{attach:call('debugger.attach'),detach:call('debugger.detach'),sendCommand:call('debugger.sendCommand'),getTargets:call('debugger.getTargets'),
    onEvent:remote('debugger.onEvent'),onDetach:remote('debugger.onDetach')});
   define('offscreen',{Reason:Object.freeze(Object.fromEntries(['TESTING','AUDIO_PLAYBACK','IFRAME_SCRIPTING','DOM_SCRAPING','BLOBS','DOM_PARSER','USER_MEDIA','DISPLAY_MEDIA','WEB_RTC','CLIPBOARD','LOCAL_STORAGE','WORKERS','BATTERY_STATUS','MATCH_MEDIA','GEOLOCATION'].map(k=>[k,k]))),
    createDocument:call('offscreen.createDocument'),closeDocument:call('offscreen.closeDocument'),hasDocument:call('offscreen.hasDocument')});
   define('identity',{getRedirectURL:(p='')=>`https://${extensionId}.chromiumapp.org/`+String(p||'').replace(/^\//,''),launchWebAuthFlow:call('identity.launchWebAuthFlow'),
    getAuthToken:(...args)=>withCallback(()=>{throw new Error('chrome.identity.getAuthToken is not supported in Prism.');},args),removeCachedAuthToken:(...args)=>withCallback(()=>undefined,args),
    clearAllCachedAuthTokens:(...args)=>withCallback(()=>undefined,args),getProfileUserInfo:(...args)=>withCallback(()=>({email:'',id:''}),args),onSignInChanged:inert()});
   define('declarativeNetRequest',{RuleActionType:enumOf(['block','redirect','allow','upgradeScheme','modifyHeaders','allowAllRequests']),HeaderOperation:enumOf(['append','set','remove']),
    ResourceType:enumOf(['main_frame','sub_frame','stylesheet','script','image','font','object','xmlhttprequest','ping','csp_report','media','websocket','webtransport','webbundle','other']),
    RequestMethod:enumOf(['connect','delete','get','head','options','patch','post','put','other']),DomainType:enumOf(['firstParty','thirdParty']),
    MAX_NUMBER_OF_SESSION_RULES:5000,GUARANTEED_MINIMUM_STATIC_RULES:30000,MAX_NUMBER_OF_DYNAMIC_RULES:5000,
    updateSessionRules:call('declarativeNetRequest.updateSessionRules'),getSessionRules:call('declarativeNetRequest.getSessionRules'),
    updateDynamicRules:call('declarativeNetRequest.updateDynamicRules'),getDynamicRules:call('declarativeNetRequest.getDynamicRules'),
    getEnabledRulesets:(...args)=>withCallback(()=>[],args),updateEnabledRulesets:(...args)=>withCallback(()=>undefined,args),isRegexSupported:(...args)=>withCallback(()=>({isSupported:true}),args),onRuleMatchedDebug:inert()});

   // Put back after the library: it swaps downloads for no-ops and rebuilds tabs/runtime/storage from Electron's own.
   const runtimeExternal=remote('runtime.onMessageExternal',(listener,id,message,sender)=>{let answered=false;
    const respond=value=>{if(answered)return;answered=true;bridge.invoke(extensionId,'runtime.externalResponse',[id,value,false]).catch(()=>{});};
    const keep=listener(message,sender,respond);
    if(keep===true)return;if(keep&&typeof keep.then==='function'){keep.then(respond,()=>respond(undefined));return;}
    if(!answered)queueMicrotask(()=>{if(!answered){answered=true;bridge.invoke(extensionId,'runtime.externalResponse',[id,undefined,true]).catch(()=>{});}});});
   const afterLibrary=chrome=>{
    const swap=(object,key,value)=>{try{Object.defineProperty(object,key,{value,enumerable:true,configurable:true,writable:true});}catch(error){console.error('Prism',key,error);}};
    if(chrome.downloads&&!Object.isFrozen(chrome.downloads))for(const [k,v] of Object.entries({download:call('downloads.download'),search:call('downloads.search'),open:call('downloads.open'),show:call('downloads.show'),erase:call('downloads.erase'),onChanged:remote('downloads.onChanged'),onCreated:remote('downloads.onCreated')}))swap(chrome.downloads,k,v);
    if(chrome.tabs&&!Object.isFrozen(chrome.tabs)){swap(chrome.tabs,'group',call('tabs.group'));swap(chrome.tabs,'ungroup',call('tabs.ungroup'));swap(chrome.tabs,'captureVisibleTab',call('tabs.captureVisibleTab'));if(chrome.tabs.TAB_ID_NONE===undefined)swap(chrome.tabs,'TAB_ID_NONE',-1);}
    if(chrome.runtime&&!Object.isFrozen(chrome.runtime)){
     swap(chrome.runtime,'getContexts',call('runtime.getContexts'));// Electron's own reports nothing
     if(!chrome.runtime.ContextType)swap(chrome.runtime,'ContextType',enumOf(['tab','popup','background','offscreen_document','side_panel','developer_tools']));
     swap(chrome.runtime,'onMessageExternal',runtimeExternal);
     // The library copies runtime.lastError once, when it builds runtime; Prism's own APIs set it for callbacks.
     try{const native=Object.getOwnPropertyDescriptor(chrome.runtime,'lastError');Object.defineProperty(chrome.runtime,'lastError',{get:()=>lastError??(native&&'value' in native?native.value:undefined),enumerable:true,configurable:true});}catch{}}
    // The library points storage.managed at storage.local, so an extension reading admin policy would read its own
    // settings instead. Prism has no managed policy: it reads as empty, as in an unmanaged Chrome.
    if(chrome.storage&&!Object.isFrozen(chrome.storage)){const [onChanged]=local();swap(chrome.storage,'managed',Object.freeze({get:(...args)=>withCallback(()=>({}),args),getBytesInUse:(...args)=>withCallback(()=>0,args),onChanged}));}
   };
   // The library ends with Object.freeze(chrome); hooking that one call runs afterLibrary at exactly the right moment.
   const freeze=Object.freeze;let restored=false;const restore=()=>{if(!restored){restored=true;Object.freeze=freeze;}};
   Object.freeze=function(object){if(object===globalThis.chrome){restore();try{afterLibrary(object);}catch(error){console.error('Prism extension APIs',error);}}return freeze.apply(this,arguments);};
   setTimeout(()=>{if(!restored){restore();try{afterLibrary(globalThis.chrome);}catch{}}},0);
  }});
 }catch(error){console.error('Prism extension compatibility preload',error);}
}
