// Find in page (0.1.1): one small glass window at the top right of the page, so the page never moves to make room.
// It is made for the first ⌘F, stays up while you click around in the page, and goes away with Escape, ⌘F's own close
// button or the tab. It only sends what is typed; main.cjs searches and sends the count back.
const motion=require('./window-motion.cjs');
const SIZE={width:312,height:44},KEEP_MS=60000;
function createFindWindow({BrowserWindow,surfaces,parent,area,glass=()=>{},reduceMotion=()=>false,look=()=>({}),keys=()=>{},find=()=>{},closed=()=>{}}){
 let host=null,ready=null,on=false,hidden=false,timer=0,turn=0;
 const alive=()=>!!host&&!host.isDestroyed();
 function spot(){const c=parent().getContentBounds(),a=area()||{x:0,y:0,width:c.width,height:c.height};return {x:Math.round(c.x+Math.max(a.x+8,a.x+a.width-SIZE.width-12)),y:Math.round(c.y+a.y+12)};}
 function make(){const w=host=new BrowserWindow({parent:parent(),show:false,frame:false,...require('./window-look.cjs').windowLook(),hasShadow:true,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,acceptFirstMouse:true,hiddenInMissionControl:true,roundedCorners:true,...SIZE,
   ...(process.platform==='darwin'?{type:'panel'}:{}),webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  w.on('closed',()=>{if(host===w){host=null;ready=null;on=false;}});glass(w);require('./window-look.cjs').clearCanvas(w);keys(w.webContents);
  surfaces.register(w.webContents,{command:(name,value)=>{if(!on)return;if(name==='close')closed();else if(name==='find'&&value)find({query:String(value.query||''),next:!!value.next,forward:value.forward!==false});}});
  ready=w.loadFile(surfaces.page('find.html')).catch(()=>{});}
 async function open(){const id=++turn;clearTimeout(timer);const again=on;on=true;hidden=false;if(!alive())make();await ready;if(id!==turn||!on||!alive())return;
  surfaces.send(host.webContents,{open:true,fresh:!again,...look()});const to=spot();
  if(again&&host.isVisible()&&!motion.gliding(host)){host.setBounds({...to,...SIZE});host.focus();return;}
  motion.settle(host);if(reduceMotion()){host.setBounds({...to,...SIZE});host.setOpacity(1);host.show();return;}
  if(!host.isVisible()){host.setOpacity(0);host.setBounds({x:to.x,y:to.y-10,...SIZE});}host.show();motion.glide(host,{to,ms:300,fade:110});}
 // Follows the page: another size, a sidebar that comes or goes, or something in front that hides the page for a while.
 function place(visible=true){if(!on||!alive())return;if(!visible){if(host.isVisible()){hidden=true;motion.settle(host);host.hide();}return;}
  const to=spot();if(hidden){hidden=false;host.setOpacity(1);host.setBounds({...to,...SIZE});host.showInactive();return;}
  if(!host.isVisible()||motion.gliding(host))return;const [x,y]=host.getPosition();if(x!==to.x||y!==to.y)host.setBounds({...to,...SIZE});}
 function update({query='',matches=0,active=0}={}){if(on&&alive())surfaces.send(host.webContents,{count:query?{active,matches}:null});}
 // Says whether it had the keyboard, so the page can take it back.
 function close(){if(!on)return false;on=false;const id=++turn,w=host;if(!alive())return false;const focused=w.isFocused();clearTimeout(timer);timer=setTimeout(()=>{if(!on&&!w.isDestroyed())w.destroy();},KEEP_MS);timer.unref?.();
  if(!w.isVisible()||reduceMotion()){motion.settle(w);w.hide();return focused;}
  const [x,y]=w.getPosition();motion.glide(w,{to:{x,y:y-6},opacity:0,ms:120,fade:110,ease:motion.leave}).then(()=>{if(id===turn&&!w.isDestroyed())w.hide();});return focused;}
 return {open,close,place,update,window:()=>host,visible:()=>on};
}
module.exports={createFindWindow};
