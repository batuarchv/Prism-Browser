// A message over the page (0.1.1), for when the sidebar that normally shows it is hidden: one small glass window at the
// bottom centre of the page. It is made for the first message, never takes the focus, and is thrown away a while after
// the last one. Its button is answered in the browser window (messages-ui.js), which also decides when it leaves.
const motion=require('./window-motion.cjs');
const KEEP_MS=60000;
function createMessageWindow({BrowserWindow,surfaces,parent,area,glass=()=>{},reduceMotion=()=>false,dark=()=>false,pressed=()=>{}}){
 let host=null,ready=null,size={width:320,height:44},timer=0,on=false,turn=0;
 function spot(){const owner=parent(),c=owner.getContentBounds(),a=area()||{x:0,y:0,width:c.width,height:c.height};return {x:Math.round(c.x+a.x+(a.width-size.width)/2),y:Math.round(c.y+a.y+a.height-size.height-20)};}
 function make(){host=new BrowserWindow({parent:parent(),show:false,frame:false,...require('./window-look.cjs').windowLook(),hasShadow:true,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,focusable:false,acceptFirstMouse:true,hiddenInMissionControl:true,roundedCorners:true,...size,
   ...(process.platform==='darwin'?{type:'panel'}:{}),webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  const w=host;w.on('closed',()=>{if(host===w){host=null;ready=null;on=false;}});glass(w);require('./window-look.cjs').clearCanvas(w);
  surfaces.register(w.webContents,{command:(name,value)=>{if(name==='press'){pressed();hide();}else if(name==='fit'&&Number.isFinite(value?.width))fit(value);}});
  ready=w.loadFile(surfaces.page('message.html')).catch(()=>{});}
 let fitted=()=>{};function fit(v){size={width:Math.max(120,Math.min(460,Math.ceil(v.width))),height:44};fitted();}
 async function show({text,button}){const id=++turn;clearTimeout(timer);const owner=parent();if(!owner||owner.isDestroyed()||!owner.isVisible()||owner.isMinimized())return;if(!host||host.isDestroyed())make();await ready;if(id!==turn||!host||host.isDestroyed())return;
  const measured=new Promise(r=>{fitted=r;setTimeout(r,250);});surfaces.send(host.webContents,{text,button,dark:dark()});await measured;if(id!==turn||!host||host.isDestroyed())return;
  const to=spot(),shown=on&&host.isVisible();motion.settle(host);on=true;host.setBounds({...to,...size});
  if(reduceMotion()||shown){host.setOpacity(1);host.showInactive();return;}
  host.setOpacity(0);host.setPosition(to.x,to.y+12);host.showInactive();motion.glide(host,{to,ms:360,fade:120});}
 function hide(){if(!host||host.isDestroyed()||!on){if(!on&&!host?.isVisible?.())turn++;return;}on=false;const w=host,id=++turn,[x,y]=w.getPosition();clearTimeout(timer);timer=setTimeout(()=>{if(!on&&!w.isDestroyed())w.destroy();},KEEP_MS);timer.unref?.();
  if(reduceMotion()){w.hide();return;}motion.glide(w,{to:{x,y:y+8},opacity:0,ms:140,fade:130,ease:motion.leave}).then(()=>{if(id===turn&&!w.isDestroyed())w.hide();});}
 return {show,hide,window:()=>host,visible:()=>on};
}
module.exports={createMessageWindow};
