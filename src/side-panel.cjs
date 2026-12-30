// Docked extension side panels (chrome.sidePanel). The panel is a WebContentsView beside the page; main.cjs reserves
// its width in layout() and the renderer draws its header (icon, name, close) and the resize edge.
const {WebContentsView}=require('electron');
const {createSidePanelState,MIN_WIDTH}=require('./side-panel-state.cjs'),{LET_GO,pulled}=require('./web-panels.cjs');
const HEADER=34,GAP=6;

function createSidePanels({ses,onInput,window,settings,saveSettings,emit,layout,activeTabId,router,slides=null,color=()=>''}){
 const state=createSidePanelState(settings.sidePanels||{}),views=new Map();let current=null,resizing=null,pull=0,opened=0,kept=0;
 const persist=()=>{settings.sidePanels=state.serialize();saveSettings();};
 const manifestDefault=e=>{const p=e?.manifest?.side_panel?.default_path;state.setDefault(e.id,p);};
 const extensions=ses.extensions||ses;for(const e of extensions.getAllExtensions())manifestDefault(e);
 extensions.on('extension-loaded',(_event,e)=>{manifestDefault(e);emit();});
 extensions.on('extension-unloaded',(_event,e)=>{state.close(e.id);dropViews(e.id);refresh();});
 const canUse=e=>!!(e&&(e.manifest?.side_panel||e.manifest?.permissions?.includes('sidePanel')));
 const loaded=id=>{const e=extensions.getExtension(id);return canUse(e)?e:null;};
 function dropViews(id){for(const [key,view] of views)if(!id||key.startsWith(id+'|')){try{window()?.contentView.removeChildView(view);}catch{}if(!view.webContents.isDestroyed())view.webContents.close();views.delete(key);}}
 function viewFor(r){
  const e=loaded(r.extensionId);if(!e)return null;const url=new URL(r.path,e.url.endsWith('/')?e.url:e.url+'/');if(url.protocol!=='chrome-extension:'||url.hostname!==e.id)return null;
  let view=views.get(r.key);
  if(!view){// Preloads also run in the panel's subframes (still sandboxed, no Node): Claude's panel is claude.ai in an iframe,
   // which needs Prism's externally_connectable bridge (external-messaging-preload.cjs) to reach its extension.
   view=new WebContentsView({webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,nodeIntegrationInSubFrames:true,webSecurity:true,allowRunningInsecureContent:false}});view.setBorderRadius(require('./corners.cjs').corners.page);view.setVisible(false);views.set(r.key,view);window().contentView.addChildView(view);
   const wc=view.webContents;
   // Links from the panel open as tabs; the panel itself never leaves its extension.
   wc.setWindowOpenHandler(({url})=>{if(/^https?:\/\//i.test(url))openTab?.(url);return {action:'deny'};});
   wc.on('will-navigate',(event,destination)=>{if(!destination.startsWith('chrome-extension://'+e.id+'/'))event.preventDefault();});
   // Extension shortcuts work while the panel has focus too (Claude's ⌘E closes its own panel).
   wc.on('before-input-event',(event,input)=>{if(onInput?.(input))event.preventDefault();});
   wc.on('render-process-gone',()=>{if(views.get(r.key)!==view)return;views.delete(r.key);try{window()?.contentView.removeChildView(view);}catch{}refresh();});}
  if(view._prismURL!==url.href){if(!view._prismURL&&color())require('./arrival.cjs').tintUntilPainted(view,color());view._prismURL=url.href;view.webContents.loadURL(url.href).catch(()=>{});}
  return view;
 }
 let openTab=null;
 // Called after any change and on tab switches: shows the active tab's panel, hides every other one.
 function sync(){
  const tab=activeTabId(),r=tab<0?null:state.resolve(tab);const view=r?viewFor(r):null;current=view?{...r,view}:null;
  for(const v of views.values())if(v!==view&&v._prismVisible!==false&&!slides?.leaving(v)){v.setVisible(false);v._prismVisible=false;}
 }
 function refresh(){sync();layout();emit();}
 // Reserved width for main.cjs's layout() and the panel's bounds inside the page area.
 function reserve(){return current?(resizing??state.width(current.extensionId))+GAP-pull:0;}
 let top=52;
 function place(area,visible){top=area.y;if(!current)return;const width=resizing??state.width(current.extensionId),view=current.view;
  const bounds={x:area.x+area.width+GAP,y:area.y+HEADER,width,height:Math.max(1,area.height-HEADER)},key=JSON.stringify(bounds),show=visible,at=slides?.at(view,bounds)||bounds;
  if(view._prismBounds!==key){view.setBounds(at);view._prismBounds=key;}if(view._prismVisible!==show){view.setVisible(show);view._prismVisible=show;}}
 function open(id,where={}){if(!loaded(id))throw Error('This extension has no side panel.');const was=current;state.open(id,where,activeTabId());sync();if(!was&&current){opened++;slides?.enter(current.view,{x:reserve()},{together:true});}layout();emit();}
 function close(id){const was=current,out=reserve();if(resizing!==null&&kept)state.setWidth(was.extensionId,kept);resizing=null;pull=0;state.close(id||was?.extensionId);
  // It goes out over the page, which already has its full width underneath.
  const gone=was&&state.resolve(activeTabId())?.key!==was.key;if(gone&&slides&&was.view._prismVisible){window().contentView.addChildView(was.view);slides.leave(was.view,{x:out},()=>{if(current?.view!==was.view&&!was.view.webContents.isDestroyed()){was.view.setVisible(false);was.view._prismVisible=false;}},{together:true});}refresh();}
 function toggle(id){if(state.isOpenFor(id,activeTabId()))close(id);else open(id);}
 const has=id=>!!loaded(id)&&state.has(id);

 const handle=router.apiHandler(),opts={permission:'sidePanel'};
 handle('sidePanel.setOptions',({extension},options={})=>{state.setOptions(extension.id,options);if(!Number.isInteger(options?.tabId))persist();refresh();},opts);
 handle('sidePanel.getOptions',({extension},options={})=>state.getOptions(extension.id,options?.tabId),opts);
 handle('sidePanel.setPanelBehavior',({extension},behavior={})=>{state.setBehavior(extension.id,behavior||{});persist();emit();},opts);
 handle('sidePanel.getPanelBehavior',({extension})=>state.getBehavior(extension.id),opts);
 handle('sidePanel.open',({extension},options={})=>{open(extension.id,{tabId:options?.tabId,windowId:options?.windowId});},opts);
 handle('sidePanel.close',({extension})=>{close(extension.id);},opts);

 return {state,sync,refresh,reserve,place,open,close,toggle,has,canUse:id=>!!loaded(id),
  behavior:id=>state.getBehavior(id),setOpenTab:fn=>{openTab=fn;},
  // The panel stays in sight while its edge is dragged; past its smallest width it can be dragged out (web-panels.cjs).
  resize:width=>{if(!current)return;if(resizing===null)kept=state.width(current.extensionId);resizing=state.setWidth(current.extensionId,width);pull=pulled(resizing,width);layout();},
  finishResize:()=>{if(resizing===null)return;if(pull>LET_GO){close();return;}const back=pull;resizing=null;pull=0;if(back){slides?.enter(current.view,{x:back},{together:true});opened++;}persist();layout();emit();},
  forgetTab:tabId=>{state.forgetTab(tabId);for(const [key,view] of views)if(key.endsWith('|tab:'+tabId)){try{window()?.contentView.removeChildView(view);}catch{}if(!view.webContents.isDestroyed())view.webContents.close();views.delete(key);}},
  snapshot:()=>current?{id:current.extensionId,width:resizing??state.width(current.extensionId),least:MIN_WIDTH,opened,top,header:HEADER}:null,
  webContents:()=>current?.view.webContents||null,
  // Open panel pages, for chrome.runtime.getContexts (extension-apis.cjs).
  contexts:()=>[...views.values()].map(v=>v.webContents).filter(wc=>!wc.isDestroyed()),
  destroy:()=>{dropViews(null);current=null;}};
}
module.exports={createSidePanels,HEADER,GAP};
