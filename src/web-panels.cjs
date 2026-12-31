// Web panels (0.70): small sites docked beside the page, like WhatsApp, Spotify or a calendar, opened from round
// icons at the foot of the sidebar. A panel uses the extension side panel's place (side-panel.cjs): main.cjs reserves
// its width in layout() and the window draws the same header and resize edge above it.
// Memory: no panel loads until it is opened. A closed panel stays loaded for 15 minutes so it comes back at once, then
// its page ends, unless it is playing sound (Spotify keeps playing). "Keep loaded" (the icon's menu) keeps one alive so
// its notifications keep arriving (WhatsApp).
const HEADER=34,GAP=6,UNLOAD_MS=15*60*1000,MAX_PANELS=12;
const PRESETS=[
 {id:'whatsapp',name:'WhatsApp',url:'https://web.whatsapp.com/'},
 {id:'spotify',name:'Spotify',url:'https://open.spotify.com/'},
 {id:'calendar',name:'Calendar',url:'https://calendar.google.com/calendar/u/0/r/day'}
];
const clampWidth=v=>Math.max(300,Math.min(640,Math.round(Number(v)||380)));
// How far past its smallest width a panel's edge has been dragged, and how far is a goodbye.
const LET_GO=90,pulled=(width,at)=>Math.max(0,Math.min(width,width-Math.round(at)));
function webURL(value){try{const u=new URL(String(value||''));return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
// Saved panels: at most twelve, each an https/http address with a short name and an id made of letters and digits.
function normalizePanels(list){const out=[],seen=new Set();if(!Array.isArray(list))return out;
 for(const p of list){const url=webURL(p?.url),id=String(p?.id||'').replace(/[^a-z0-9-]/gi,'').slice(0,40);if(!url||!id||seen.has(id))continue;seen.add(id);
  out.push({id,url,name:String(p.name||new URL(url).hostname.replace(/^www\./,'')).replace(/\s+/g,' ').trim().slice(0,40)||'Panel',...(p.keep===true?{keep:true}:{})});if(out.length>=MAX_PANELS)break;}
 return out;}
function newId(name,taken){const base=String(name||'panel').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24)||'panel';let id=base;for(let i=2;taken.has(id);i++)id=base+'-'+i;return id;}

function createWebPanels({ses,window,settings,saveSettings,emit,layout,openTab=()=>{},onInput=()=>false,timers={setTimeout,clearTimeout},slides=null,color=()=>'',View=require('electron').WebContentsView}){
 const views=new Map(),unload=new Map();let current=null,last=null,resizing=null,pull=0,opened=0,top=52;
 const panels=()=>settings.webPanels||[];
 const find=id=>panels().find(p=>p.id===id);
 const persist=()=>{settings.webPanels=normalizePanels(settings.webPanels);saveSettings();};
 function drop(id){timers.clearTimeout(unload.get(id));unload.delete(id);const view=views.get(id);if(!view)return;views.delete(id);try{window()?.contentView.removeChildView(view);}catch{}if(!view.webContents.isDestroyed())view.webContents.close();}
 function viewFor(p){let view=views.get(p.id);if(view)return view;
  view=new View({webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,allowRunningInsecureContent:false}});view.setBorderRadius(require('./corners.cjs').corners.page);view.setVisible(false);view._prismVisible=false;views.set(p.id,view);window().contentView.addChildView(view);
  const wc=view.webContents;
  // Links that open a new window go to a tab; the panel keeps its own site.
  wc.setWindowOpenHandler(({url})=>{if(webURL(url))openTab(url);return {action:'deny'};});
  wc.on('before-input-event',(event,input)=>{if(onInput(input))event.preventDefault();});
  wc.on('render-process-gone',()=>{if(views.get(p.id)!==view)return;views.delete(p.id);try{window()?.contentView.removeChildView(view);}catch{}if(current===p.id){current=null;layout();}emit();});
  if(color())require('./arrival.cjs').tintUntilPainted(view,color());wc.loadURL(p.url).catch(()=>{});return view;}
 // A closed panel lets go of its page later; one playing sound or kept loaded waits.
 function scheduleUnload(id){timers.clearTimeout(unload.get(id));const timer=timers.setTimeout(()=>{unload.delete(id);const view=views.get(id),p=find(id);if(!view||current===id)return;
  if(p?.keep||(!view.webContents.isDestroyed()&&view.webContents.isCurrentlyAudible())){scheduleUnload(id);return;}drop(id);emit();},UNLOAD_MS);timer?.unref?.();unload.set(id,timer);}
 function hideAll(){for(const v of views.values())if(v._prismVisible&&!slides?.leaving(v)){v.setVisible(false);v._prismVisible=false;}}
 function open(id){const p=find(id);if(!p)throw Error('There is no such web panel.');timers.clearTimeout(unload.get(id));unload.delete(id);const was=current;current=id;last=id;const view=viewFor(p);if(!was&&slides){opened++;slides.enter(view,{x:(resizing??clampWidth(settings.webPanelWidth))+GAP},{together:true});}if(was&&was!==id){const v=views.get(was);if(v){v.setVisible(false);v._prismVisible=false;}scheduleUnload(was);}layout();emit();}
 function close(){if(!current)return;const id=current,out=reserve();current=null;resizing=null;pull=0;const v=views.get(id),hide=()=>{if(current!==id&&!v.webContents.isDestroyed()){v.setVisible(false);v._prismVisible=false;}};
  // It goes out over the page, which already has its full width underneath.
  if(v){if(slides&&v._prismVisible){window().contentView.addChildView(v);slides.leave(v,{x:out},hide,{together:true});}else hide();}scheduleUnload(id);layout();emit();}
 function toggle(id){if(id&&current===id||!id&&current)close();else{const target=id||last&&find(last)?.id||panels()[0]?.id;if(target)open(target);}}
 function reserve(){return current?(resizing??clampWidth(settings.webPanelWidth))+GAP-pull:0;}
 function place(area,visible){top=area.y;if(!current){hideAll();return;}const view=views.get(current);if(!view)return;const width=resizing??clampWidth(settings.webPanelWidth);
  const bounds={x:area.x+area.width+GAP,y:area.y+HEADER,width,height:Math.max(1,area.height-HEADER)},key=JSON.stringify(bounds),show=!!visible,at=slides?.at(view,bounds)||bounds;
  if(view._prismBounds!==key){view.setBounds(at);view._prismBounds=key;}if(view._prismVisible!==show){view.setVisible(show);view._prismVisible=show;}
  for(const [id,v] of views)if(id!==current&&v._prismVisible&&!slides?.leaving(v)){v.setVisible(false);v._prismVisible=false;}}
 function add({url,name,preset}={}){const all=panels();if(all.length>=MAX_PANELS)throw Error('You can have up to 12 web panels.');
  const base=preset?PRESETS.find(p=>p.id===preset):null;const href=webURL(base?.url||url);if(!href)throw Error('Web panels can only show web pages.');
  const existing=all.find(p=>base?p.id===base.id:p.url===href);if(existing)return existing;
  const entry={id:base?base.id:newId(name||new URL(href).hostname.replace(/^www\./,'').split('.')[0],new Set([...all.map(p=>p.id),...PRESETS.map(p=>p.id)])),name:base?base.name:String(name||new URL(href).hostname.replace(/^www\./,'')).slice(0,40),url:href};
  settings.webPanels=[...all,entry];persist();emit();return entry;}
 function remove(id){if(current===id){current=null;layout();}drop(id);if(last===id)last=null;settings.webPanels=panels().filter(p=>p.id!==id);persist();emit();}
 function setKeep(id,keep){const p=find(id);if(!p)return;settings.webPanels=panels().map(x=>x.id===id?{...x,keep:!!keep}:x);persist();if(!keep&&current!==id&&views.has(id))scheduleUnload(id);emit();}
 function move(id,beforeId){const all=[...panels()],from=all.findIndex(p=>p.id===id);if(from<0)return;const [item]=all.splice(from,1);const to=beforeId?all.findIndex(p=>p.id===beforeId):-1;all.splice(to<0?all.length:to,0,item);settings.webPanels=all;persist();emit();}
 function reload(id){const v=views.get(id||current);if(v&&!v.webContents.isDestroyed())v.webContents.reload();}
 // "Open as Tab": the page the panel shows now (not its start address) moves to a tab.
 function asTab(id){const p=find(id||current);if(!p)return;const v=views.get(p.id),url=v&&!v.webContents.isDestroyed()?v.webContents.getURL():p.url;if(current===p.id)close();openTab(webURL(url)||p.url);}
 function home(id){const p=find(id||current),v=p&&views.get(p.id);if(v&&!v.webContents.isDestroyed())v.webContents.loadURL(p.url).catch(()=>{});}
 return {open,close,toggle,reserve,place,add,remove,setKeep,move,reload,asTab,home,hide:hideAll,
  current:()=>current,isOpen:()=>!!current,
  // The panel stays in sight while its edge is dragged. Past its smallest width it follows the finger out of the window;
  // let go far enough out and it closes, otherwise it comes back.
  resize:width=>{if(!current)return;resizing=clampWidth(width);pull=pulled(resizing,width);layout();},
  finishResize:()=>{if(resizing===null)return;if(pull>LET_GO){close();return;}const back=pull;settings.webPanelWidth=resizing;resizing=null;pull=0;if(back){const v=views.get(current);if(v)slides?.enter(v,{x:back},{together:true});opened++;}saveSettings();layout();emit();},
  // For the window: the docked panel's header and the icons at the foot of the sidebar.
  snapshot:()=>{const p=current&&find(current);return p?{kind:'web',id:p.id,name:p.name,url:p.url,width:resizing??clampWidth(settings.webPanelWidth),least:300,opened,top,header:HEADER}:null;},
  list:()=>panels().map(p=>({id:p.id,name:p.name,url:p.url,preset:PRESETS.some(x=>x.id===p.id),keep:!!p.keep,open:current===p.id,loaded:views.has(p.id),audible:!!views.get(p.id)?.webContents.isCurrentlyAudible?.()})),
  presets:()=>PRESETS.map(p=>({...p,added:panels().some(x=>x.id===p.id)})),
  webContents:()=>current?views.get(current)?.webContents||null:null,
  loadedCount:()=>views.size,
  destroy:()=>{for(const id of [...views.keys()])drop(id);current=null;}};
}
module.exports={LET_GO,pulled,createWebPanels,normalizePanels,clampWidth,PRESETS,HEADER,GAP,UNLOAD_MS};
