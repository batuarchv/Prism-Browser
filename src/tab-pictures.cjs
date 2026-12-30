// Tab pictures (0.71). Two small glass windows over the page that show what a tab looks like:
// - the tab switcher: hold ⌃ and press Tab, and your recent tabs line up, newest first, each with a picture of its page.
//   Tab, ⇧Tab and the arrows move, letting go of ⌃ opens the chosen one, Esc keeps the tab you were on. A quick ⌃Tab
//   never shows it: it just goes back to the tab you used last.
// - the preview: rest the pointer on a tab in the sidebar and its picture appears beside it.
// Pictures are taken only from the page on screen, live in memory only and go when the tab closes. Private has none.
const MAX=60,WIDTH=440,RATIO=.62,FRESH_MS=4000,HOLD_MS=140;
const CARD={width:200,height:158,gap:8,pad:14};
// Newest first; the tab on screen leads the row, so one press lands on the tab before it.
// rank is the order tabs were chosen in since Prism started; a tab only opened in the background has none and waits its turn.
function recentOrder(tabs,activeId,rank=()=>0){return [...tabs].sort((a,b)=>(b.id===activeId)-(a.id===activeId)||rank(b)-rank(a)||(b.lastUsed||0)-(a.lastUsed||0));}
const step=(index,dir,count)=>count?(index+dir+count)%count:0;
// The switcher sits in the middle of the page and shows as many cards as fit; the rest scroll in.
function switcherBounds(content,area,count){const fit=Math.max(2,Math.floor((area.width-48-CARD.pad*2+CARD.gap)/(CARD.width+CARD.gap))),shown=Math.min(count,fit,6);
 const width=shown*(CARD.width+CARD.gap)-CARD.gap+CARD.pad*2,height=CARD.height+CARD.pad*2;
 return {x:Math.round(content.x+area.x+(area.width-width)/2),y:Math.round(content.y+area.y+Math.max(12,(area.height-height)*.42)),width,height};}
// The preview sits right of its tab, centred on it, and stays inside the window.
function previewBounds(content,anchor,picture){const width=252,height=picture?212:58,y=anchor.y+anchor.height/2-(picture?72:height/2);
 return {x:Math.round(content.x+anchor.right+10),y:Math.round(content.y+Math.max(8,Math.min(content.height-height-8,y))),width,height};}
function createTabPictures({BrowserWindow,surfaces,parent,pageArea,capture,tabs,rank=()=>0,activeTab,select,icon=()=>'',look=()=>({}),glass=()=>{},previewsOn=()=>true,hold=HOLD_MS}){
 const pictures=new Map();let open=null,held=null,previewing=null,carrying=null;const windows={};
 async function take(t,{fresh=FRESH_MS}={}){if(!t?.view||!t.url||t.space==='private')return false;const had=pictures.get(t.id);if(had&&had.url===t.url&&Date.now()-had.at<fresh)return true;
  const url=t.url,image=await capture(t).catch(()=>null);if(!image||image.isEmpty()||t.url!==url)return false;
  const {width,height}=image.getSize();if(width<80||height<50)return false;const cut=Math.min(height,Math.round(width*RATIO));
  const small=image.crop({x:0,y:0,width,height:cut}).resize({width:WIDTH,quality:'good'});
  pictures.delete(t.id);pictures.set(t.id,{url,at:Date.now(),src:'data:image/jpeg;base64,'+small.toJPEG(76).toString('base64')});while(pictures.size>MAX)pictures.delete(pictures.keys().next().value);
  if(open?.shown)send('switch',{picture:{id:t.id,src:pictures.get(t.id).src}});return true;}
 function forget(id){pictures.delete(id);if(previewing?.id===id)hidePreview();}
 const pictureOf=t=>{const p=t.space==='private'?null:pictures.get(t.id);return p?p.src:'';};
 const row=t=>{let host='';try{host=new URL(t.url).hostname.replace(/^www\./,'');}catch{}return {id:t.id,title:t.customTitle||t.title||host,host,icon:icon(t.url),picture:pictureOf(t),sleeping:!t.view&&!!t.url};};
 function make(kind){if(windows[kind]&&!windows[kind].win.isDestroyed())return windows[kind];const owner=parent();if(!owner||owner.isDestroyed())return null;
  const win=new BrowserWindow({parent:owner,width:260,height:200,show:false,frame:false,...require('./window-look.cjs').windowLook(),vibrancy:'popover',visualEffectState:'active',roundedCorners:true,hasShadow:true,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,focusable:false,skipTaskbar:true,hiddenInMissionControl:true,acceptFirstMouse:true,...(process.platform==='darwin'?{type:'panel'}:{}),webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  const w=windows[kind]={win,ready:false,last:null};if(kind==='preview')win.setIgnoreMouseEvents(true);glass(win);require('./window-look.cjs').clearCanvas(win);
  surfaces.register(win.webContents,{command:(name,value)=>{if(name==='ready'){w.ready=true;if(w.last)surfaces.send(win.webContents,w.last);}else if(kind==='switch'&&open){if(name==='point'&&Number.isInteger(value))point(value);else if(name==='pick'&&Number.isInteger(value)){point(value);commit();}}}});
  win.once('closed',()=>{if(windows[kind]===w)delete windows[kind];});win.loadFile(surfaces.page('tab-pictures.html')).catch(()=>{});return w;}
 function send(kind,value){const w=windows[kind];if(!w||w.win.isDestroyed())return;if(value.tabs||value.tab)w.last=value;if(w.ready)surfaces.send(w.win.webContents,value);}
 // ── Switcher ──
 function point(index){if(!open||index<0||index>=open.list.length)return;open.index=index;if(windows.switch?.last)windows.switch.last={...windows.switch.last,index};send('switch',{index});}
 function show(){if(!open||open.shown)return;const owner=parent(),area=pageArea();if(!owner||owner.isDestroyed()||!area)return;const w=make('switch');if(!w)return;open.shown=true;hidePreview();
  w.win.setBounds(switcherBounds(owner.getContentBounds(),area,open.list.length));send('switch',{kind:'switch',tabs:open.list.map(row),index:open.index,...look()});w.win.showInactive();}
 // One press of the key. Returns false when there is nothing to switch to.
 function press(dir){hidePreview();if(open){point(step(open.index,dir,open.list.length));show();return true;}
  const active=activeTab(),list=recentOrder(tabs(),active?.id,rank);if(!list.length||list.length===1&&list[0]===active)return false;
  // From the start page nothing is on screen, so the first press takes the newest tab itself.
  open={list,index:active?step(0,dir,list.length):dir>0?0:list.length-1,shown:false};if(active)take(active).catch(()=>{});held=setTimeout(show,hold);return true;}
 function close(){clearTimeout(held);held=null;const was=open;open=null;const w=windows.switch;if(w&&!w.win.isDestroyed()&&w.win.isVisible()){w.win.hide();if(w.ready)surfaces.send(w.win.webContents,{hidden:true});w.last=null;}return was;}
 function commit(){const was=close();if(!was)return;const t=was.list[was.index];if(t&&tabs().includes(t))select(t.id);}
 const cancel=()=>{close();};
 // Every key press in Prism comes by here while ⌃ is held; true means it was the switcher's.
 function key(input){if(!open)return false;const control=input.control||input.key==='Control';
  if(input.type==='keyUp'&&input.key==='Control'){commit();return true;}
  // ⌃ was let go while another window had the keyboard: the next key without it settles the choice.
  if(!control){commit();return false;}
  if(input.type!=='keyDown')return false;
  if(input.key==='Escape'){cancel();return true;}
  if(input.key==='ArrowRight'||input.key==='ArrowDown'){press(1);return true;}
  if(input.key==='ArrowLeft'||input.key==='ArrowUp'){press(-1);return true;}
  if(input.key==='Enter'){commit();return true;}
  return false;}
 // A pointer that really moves with ⌃ up means the key was let go somewhere Prism couldn't hear it. The page changing
 // under a pointer at rest also sends moves, so the place has to change.
 function mouse(event){if(!open)return;const at=event.globalX+','+event.globalY,control=(event.modifiers||[]).some(m=>/^(control|ctrl)$/i.test(m));
  if(event.type==='mouseDown'){cancel();return;}if(event.type!=='mouseMove'||control)return;if(open.pointer===undefined||open.pointer===at){open.pointer=at;return;}commit();}
 // ── Preview ──
 function preview(t,anchor){if(open||carrying||!previewsOn()||!t?.url||![anchor?.right,anchor?.y,anchor?.height].every(Number.isFinite))return false;const owner=parent();if(!owner||owner.isDestroyed()||!owner.isFocused()&&process.platform==='darwin')return false;
  const w=make('preview');if(!w)return false;const tab=row(t),to=previewBounds(owner.getContentBounds(),anchor,!!tab.picture),moving=!!previewing;previewing=t;
  w.win.setBounds(to);send('preview',{kind:'preview',tab,moving,...look()});w.win.showInactive();return true;}
 // A tab on its way out of the window (tab-drag.js): its picture hangs from the pointer until it is dropped.
 function carry(t,point){drop();hidePreview();const w=make('preview');if(!w||!t)return;const tab=row(t),size=previewBounds({x:0,y:0,height:2000},{right:0,y:0,height:0},!!tab.picture),follow=()=>{const p=point();if(!w.win.isDestroyed())w.win.setBounds({x:Math.round(p.x-60),y:Math.round(p.y-18),width:size.width,height:size.height});};
  follow();previewing=t;send('preview',{kind:'preview',tab,moving:false,...look()});w.win.showInactive();carrying=setInterval(follow,16);}
 function drop(){if(!carrying)return;clearInterval(carrying);carrying=null;hidePreview();}
 function hidePreview(){if(!previewing||carrying)return;previewing=null;const w=windows.preview;if(w&&!w.win.isDestroyed()){w.win.hide();w.last=null;if(w.ready)surfaces.send(w.win.webContents,{hidden:true});}}
 function destroy(){close();drop();hidePreview();for(const w of Object.values(windows))if(!w.win.isDestroyed())w.win.destroy();pictures.clear();}
 return {take,forget,press,key,mouse,commit,cancel,preview,hidePreview,carry,drop,destroy,has:id=>pictures.has(id),isOpen:()=>!!open,isShown:()=>!!open?.shown,window:kind=>windows[kind]?.win||null,state:()=>open?{ids:open.list.map(t=>t.id),index:open.index}:null};
}
module.exports={createTabPictures,recentOrder,switcherBounds,previewBounds,step,CARD};
