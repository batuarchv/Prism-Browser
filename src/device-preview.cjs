// Device Preview (0.70): the page as an iPhone, an iPad and a desktop show it, side by side in one glass window, all at
// the same scale so sizes compare honestly. Each device is a real page (the tab's space, so sign-ins carry over) with
// the device's viewport, pixel density and, for the phone and tablet, Safari's user agent. Scrolling one scrolls the
// others to the same place and following a link in one takes the others along (both can be turned off). A device can
// be turned sideways, hidden, or opened as a tab. Esc or ⌘W closes the window.
'use strict';
const HEADER=52,LABEL=30,PAD=22,GAP=26;
const DEVICES=[
 {id:'phone',name:'iPhone',width:402,height:874,scale:3,mobile:true,radius:46,ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1'},
 {id:'tablet',name:'iPad',width:820,height:1180,scale:2,mobile:true,radius:22,ua:'Mozilla/5.0 (iPad; CPU OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1'},
 {id:'desktop',name:'Desktop',width:1440,height:900,scale:2,mobile:false,radius:10,ua:null}
];
// Where each shown device goes in a content area of width × height: one shared scale (never above 1), centred.
function layout(devices,width,height){const shown=devices.filter(d=>!d.hidden);if(!shown.length)return {scale:1,frames:[]};
 const size=d=>d.turned?{w:d.height,h:d.width}:{w:d.width,h:d.height};
 const availW=Math.max(100,width-PAD*2-GAP*(shown.length-1)),availH=Math.max(100,height-HEADER-LABEL-PAD*2);
 const sumW=shown.reduce((a,d)=>a+size(d).w,0),maxH=Math.max(...shown.map(d=>size(d).h));
 const scale=Math.min(1,availW/sumW,availH/maxH);
 const total=shown.reduce((a,d)=>a+Math.round(size(d).w*scale),0)+GAP*(shown.length-1);let x=Math.round((width-total)/2);
 const frames=shown.map(d=>{const {w,h}=size(d),fw=Math.round(w*scale),fh=Math.round(h*scale),y=HEADER+PAD+Math.round((availH-fh)/2);const f={id:d.id,x,y,width:fw,height:fh,cssWidth:w,cssHeight:h,radius:Math.max(6,Math.round(d.radius*scale))};x+=fw+GAP;return f;});
 return {scale,frames};}
function windowBounds(work){const width=Math.round(Math.min(work.width-40,Math.max(900,work.width*.92))),height=Math.round(Math.min(work.height-40,Math.max(600,work.height*.9)));
 return {x:Math.round(work.x+(work.width-width)/2),y:Math.round(work.y+(work.height-height)/2),width,height};}
// Runs in each device page: how far down it is (0…1) and where; and scrolling to a fraction.
const WHERE='(()=>{const s=document.scrollingElement||document.documentElement;const max=Math.max(1,s.scrollHeight-innerHeight);return {f:s.scrollTop/max,url:location.href};})()';
const GO=f=>`(()=>{const s=document.scrollingElement||document.documentElement;s.scrollTop=${Number(f)||0}*Math.max(0,s.scrollHeight-innerHeight);})()`;

function createDevicePreview({BrowserWindow,WebContentsView,screen,surfaces,parent,webPreferences,configure,openTab,dark=()=>false,language=()=>'en',reduceMotion=()=>false,glass=()=>{}}){
 let current=null;
 function close(){const p=current;if(!p)return;current=null;clearInterval(p.timer);for(const d of p.devices)if(d.view&&!d.view.webContents.isDestroyed())d.view.webContents.close();if(!p.win.isDestroyed())p.win.destroy();}
 function state(p){if(!p||p.win.isDestroyed())return;const lead=p.devices.find(d=>!d.hidden&&d.view)?.view?.webContents;let title='',url='';try{url=lead?.getURL()||p.url;title=lead?.getTitle()||'';}catch{}
  surfaces.send(p.win.webContents,{dark:dark(),language:language(),reduceMotion:reduceMotion(),url,title,host:(()=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}})(),sync:p.sync,frames:p.frames,devices:p.devices.map(d=>({id:d.id,name:d.name,width:d.turned?d.height:d.width,height:d.turned?d.width:d.height,hidden:!!d.hidden,turned:!!d.turned,loading:!!d.view&&!d.view.webContents.isDestroyed()&&d.view.webContents.isLoading()}))});}
 function emulate(d,scale){const wc=d.view.webContents,w=d.turned?d.height:d.width,h=d.turned?d.width:d.height;
  // Phones and tablets go through DevTools' device metrics with mobile:true, the only switch that makes Blink honour
  // <meta name=viewport> (enableDeviceEmulation leaves responsive pages at the 980 px desktop fallback). If the
  // debugger can't attach (someone else holds it), enableDeviceEmulation is the fallback.
  if(d.mobile&&cdp(wc)){const send=(m,a)=>wc.debugger.sendCommand(m,a).catch(e=>console.error('device emulation',m,e?.message||e));
   send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:d.scale,mobile:true,scale,screenWidth:w,screenHeight:h,positionX:0,positionY:0,screenOrientation:d.turned?{type:'landscapePrimary',angle:90}:{type:'portraitPrimary',angle:0}});
   send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});return;}
  try{wc.enableDeviceEmulation({screenPosition:d.mobile?'mobile':'desktop',screenSize:{width:w,height:h},viewPosition:{x:0,y:0},deviceScaleFactor:d.scale,viewSize:{width:w,height:h},scale});}catch(e){console.error('device emulation',e);}}
 function cdp(wc){if(wc.isDestroyed())return false;if(wc.debugger.isAttached())return wc.__prismPreviewCdp===true;
  try{wc.debugger.attach('1.3');wc.__prismPreviewCdp=true;wc.debugger.once('detach',()=>{wc.__prismPreviewCdp=false;});return true;}catch{wc.__prismPreviewCdp=false;return false;}}
 function place(p){if(!p||p.win.isDestroyed())return;const [w,h]=p.win.getContentSize(),{scale,frames}=layout(p.devices,w,h);p.scale=scale;p.frames=frames;
  for(const d of p.devices){if(!d.view)continue;const f=frames.find(x=>x.id===d.id);d.view.setVisible(!!f);if(!f)continue;d.view.setBounds({x:f.x,y:f.y,width:f.width,height:f.height});d.view.setBorderRadius?.(f.radius);emulate(d,scale);}
  state(p);}
 // Scroll and links follow whichever device you last used.
 function follow(p,lead){if(!p.sync)return;p.lead=lead;p.until=Date.now()+1200;if(p.timer)return;
  p.timer=setInterval(async()=>{if(current!==p||Date.now()>p.until){clearInterval(p.timer);p.timer=null;return;}const wc=p.lead.view?.webContents;if(!wc||wc.isDestroyed())return;
   const at=await wc.executeJavaScript(WHERE,true).catch(()=>null);if(!at||Math.abs(at.f-(p.lastF??-1))<0.002)return;p.lastF=at.f;
   for(const d of p.devices)if(d!==p.lead&&d.view&&!d.hidden&&!d.view.webContents.isDestroyed())d.view.webContents.executeJavaScript(GO(at.f),true).catch(()=>{});},60);}
 function makeView(p,d){const view=new WebContentsView({webPreferences:webPreferences(p.space)}),wc=view.webContents;view.setBackgroundColor('#ffffff');d.view=view;p.win.contentView.addChildView(view);
  configure?.(wc,p.space);if(d.ua)wc.setUserAgent(d.ua);
  wc.setWindowOpenHandler(({url})=>{if(/^https?:\/\//i.test(url))wc.loadURL(url).catch(()=>{});return {action:'deny'};});
  wc.on('input-event',(_e,input)=>{if(/^(mouseWheel|gestureScroll|keyDown|mouseDown)/.test(input.type))follow(p,d);});
  wc.on('did-navigate',(_e,url)=>{state(p);if(!p.sync||p.lead!==d||!/^https?:/i.test(url))return;for(const o of p.devices)if(o!==d&&o.view&&!o.view.webContents.isDestroyed()&&o.view.webContents.getURL()!==url)o.view.webContents.loadURL(url).catch(()=>{});});
  // Emulation belongs to the page's renderer, so it is applied again whenever a navigation brings a new one.
  wc.on('did-start-navigation',(_e,_u,inPage,main)=>{if(main&&!inPage)emulate(d,p.scale);});wc.on('dom-ready',()=>emulate(d,p.scale));
  for(const ev of ['did-start-loading','did-stop-loading','page-title-updated'])wc.on(ev,()=>state(p));
  wc.on('before-input-event',(e,input)=>keys(e,input,p));wc.on('render-process-gone',()=>{try{wc.reload();}catch{}});
  wc.loadURL(p.url).catch(()=>{});}
 function keys(e,input,p){if(input.type!=='keyDown')return;const k=String(input.key||'').toLowerCase();
  if(input.key==='Escape'||(input.meta&&k==='w')){e.preventDefault();close();}
  else if(input.meta&&k==='r'){e.preventDefault();for(const d of p.devices)if(d.view&&!d.view.webContents.isDestroyed())d.view.webContents.reload();}}
 function open(url,space){if(!/^https?:\/\//i.test(url))return false;
  if(current&&!current.win.isDestroyed()){current.url=url;current.space=space;for(const d of current.devices)d.view?.webContents.loadURL(url).catch(()=>{});current.win.focus();return true;}
  const owner=parent(),work=screen.getDisplayMatching(owner&&!owner.isDestroyed()?owner.getBounds():screen.getPrimaryDisplay().bounds).workArea;
  const win=new BrowserWindow({...windowBounds(work),show:false,frame:false,...require('./window-look.cjs').windowLook(),vibrancy:'under-window',visualEffectState:'active',roundedCorners:true,hasShadow:true,resizable:true,minimizable:true,maximizable:true,fullscreenable:true,minWidth:720,minHeight:480,title:'Device Preview',webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  const p=current={win,url,space,sync:true,devices:DEVICES.map(d=>({...d})),frames:[],scale:1};glass(win);require('./window-look.cjs').clearCanvas(win);
  surfaces.register(win.webContents,{command:(name,value)=>{if(current!==p)return;const d=p.devices.find(x=>x.id===value);
   if(name==='ready')state(p);else if(name==='close')close();else if(name==='sync'){p.sync=!p.sync;state(p);}
   else if(name==='reload')for(const x of p.devices)x.view?.webContents.reload();
   else if(name==='toggle'&&d){if(!d.hidden&&p.devices.filter(x=>!x.hidden).length===1)return;d.hidden=!d.hidden;if(!d.hidden&&!d.view)makeView(p,d);place(p);}
   else if(name==='turn'&&d&&d.mobile){d.turned=!d.turned;place(p);}
   else if(name==='tab'&&d?.view){const u=d.view.webContents.getURL();if(/^https?:/i.test(u))openTab(u,p.space);}}});
  win.webContents.on('before-input-event',(e,input)=>keys(e,input,p));
  for(const d of p.devices)makeView(p,d);
  win.on('resize',()=>place(p));win.once('closed',()=>{if(current===p)close();});
  win.once('ready-to-show',()=>{if(current!==p)return;place(p);win.show();});
  win.loadFile(surfaces.page('device-preview.html')).catch(()=>{});place(p);return true;}
 return {open,close,closeAll:close,isOpen:()=>!!current,focused:()=>!!current&&!current.win.isDestroyed()&&current.win.isFocused()};
}
module.exports={createDevicePreview,layout,windowBounds,DEVICES,HEADER,LABEL};
