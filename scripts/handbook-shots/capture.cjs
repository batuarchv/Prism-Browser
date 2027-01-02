// Captures for the Prism Handbook: one picture per rule (see README.md). Runs inside a TEST copy of Prism (--smoke-test:
// a temporary profile, never a person's own), started by test/handbook-shots-flow.cjs or driven scene by scene through
// test/ui-review-flow.cjs. Every page it opens is a made-up site from sites.cjs, answered inside the test copy; no
// https request leaves it.
// This file is the stage and the helpers; the scenes themselves are in scenes.cjs:
//   const S=require('./scenes.cjs')({ctx,win,action,electron,out}); await S.run(['beam','spaces']);
// On the Mac a picture is `screencapture -x -R` of the window's bounds (Beam, popovers and Lens are separate windows, so
// a capture by window id would miss them) over a full-screen backdrop window of our own, so no desktop shows behind the
// glass. On Linux it is a crop of the X root window: a draft without Liquid Glass.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const SITES=require('./sites.cjs');
const MAC=process.platform==='darwin',W=1280,H=800;
// Kept on the process, so a scene run again through ui-review-flow finds the stage another run built.
const G=globalThis.__handbookShots=globalThis.__handbookShots||{log:[],shots:{}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));

module.exports=function(env){
 const {ctx,win,action,electron}=env,{BrowserWindow,screen,Menu,session,webContents}=electron;
 const OUT=env.out||process.env.PRISM_HANDBOOK_OUT||path.join(require('node:os').tmpdir(),'prism-handbook-shots');
 // Nothing the kit writes down names the person's home folder: a path in an error or a note is shown from ~.
 const HOME=require('node:os').homedir(),tidy=s=>HOME&&HOME.length>1?String(s).split(HOME).join('~'):String(s);
 const log=(...a)=>{const line=tidy(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '));G.log.push(line);console.log('[handbook]',line);};
 // Never waits for ever on a page that does not answer.
 const js=(code,wc=win.webContents,ms=15000)=>Promise.race([wc.executeJavaScript(code),new Promise((_,no)=>setTimeout(()=>no(Error('page did not answer: '+String(code).slice(0,60))),ms))]);
 const snapshot=()=>ctx.snapshot();
 const tabWC=t=>t?.view?.webContents&&!t.view.webContents.isDestroyed()?t.view.webContents:null;
 const activeTab=()=>ctx.tabs.find(t=>t.id===snapshot().activeId)||ctx.zen?.currentTabs?.().find(t=>t.id===snapshot().activeId);
 const allTabs=()=>ctx.zen?.currentTabs?.()||ctx.tabs;
 const set=(key,value)=>action('set-setting',{key,value}).catch(e=>log('setting',key,e.message));
 async function until(f,ms=8000,step=80){const end=Date.now()+ms;for(;;){let v;try{v=await f();}catch{}if(v||Date.now()>end)return v;await wait(step);}}

 // ---- Input: real events, so hover, press and the springs behave as they do under a hand.
 const box=(sel,wc=win.webContents)=>js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return r.width?{x:r.x,y:r.y,w:r.width,h:r.height}:null})()`,wc).catch(()=>null);
 const byText=(sel,text,wc=win.webContents)=>js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.trim().includes(${JSON.stringify(text)})&&x.getBoundingClientRect().width>0);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`,wc).catch(()=>null);
 const center=b=>b&&{x:Math.round(b.x+b.w/2),y:Math.round(b.y+b.h/2)};
 async function move(wc,to,ms=260){const from=G.pointer?.wc===wc.id?G.pointer:{x:to.x-60,y:to.y-40},steps=Math.max(4,Math.round(ms/16));for(let i=1;i<=steps;i++){const t=i/steps,e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;wc.sendInputEvent({type:'mouseMove',x:Math.round(from.x+(to.x-from.x)*e),y:Math.round(from.y+(to.y-from.y)*e)});await wait(16);}G.pointer={wc:wc.id,x:to.x,y:to.y};}
 async function click(wc,to,{hold=90,modifiers=[],button='left'}={}){if(!to)throw Error('nothing to click');await move(wc,to);wc.sendInputEvent({type:'mouseDown',x:to.x,y:to.y,button,clickCount:1,modifiers});await wait(hold);wc.sendInputEvent({type:'mouseUp',x:to.x,y:to.y,button,clickCount:1,modifiers});}
 async function typeText(wc,text,gap=45){for(const ch of text){wc.sendInputEvent({type:'char',keyCode:ch});await wait(gap);}}
 async function key(wc,keyCode,modifiers=[]){wc.sendInputEvent({type:'keyDown',keyCode,modifiers});await wait(30);wc.sendInputEvent({type:'keyUp',keyCode,modifiers});}
 function menuItem(label){const find=items=>{for(const i of items||[]){if(i.label===label)return i;const f=find(i.submenu?.items);if(f)return f;}return null;};return find(Menu.getApplicationMenu()?.items);}
 function menu(label){const it=menuItem(label);if(!it)throw Error('no menu item "'+label+'"');it.click(it,win);return label;}
 const panel=()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getURL().includes('tool=panel'));
 const windowOf=re=>BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&w!==G.backdrop&&re.test(w.webContents.getURL()));
 const others=()=>BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()&&w!==win&&w!==G.backdrop&&w.isVisible());

 // ---- Stage: the window, 1280 × 800, in the middle of the screen over a soft wallpaper of our own.
 function bounds(){const wa=screen.getPrimaryDisplay().workArea;if(!G.warned&&(wa.width<W||wa.height<H)){G.warned=true;log('WARNING: the screen has room for '+wa.width+' × '+wa.height+' pt, the window needs '+W+' × '+H+': pictures will be cut off');}return {x:wa.x+Math.max(0,Math.round((wa.width-W)/2)),y:wa.y+Math.max(0,Math.round((wa.height-H)/2)),width:W,height:H};}
 const WALL='radial-gradient(60% 70% at 12% 18%,#d9d2ff 0,transparent 60%),radial-gradient(55% 60% at 88% 12%,#bfeaf5 0,transparent 62%),radial-gradient(70% 70% at 72% 92%,#ffd3e4 0,transparent 60%),radial-gradient(50% 50% at 26% 88%,#ffe6c2 0,transparent 60%),linear-gradient(160deg,#eef0fb,#f6f2fb 60%,#fbf1f4)';
 async function wall(){const d=screen.getPrimaryDisplay().bounds;
  if(!G.backdrop||G.backdrop.isDestroyed()){G.backdrop=new BrowserWindow({x:d.x,y:d.y,width:d.width,height:d.height,frame:false,focusable:false,hasShadow:false,skipTaskbar:true,show:false,backgroundColor:'#eef0fb',enableLargerThanScreen:true});G.backdrop.setIgnoreMouseEvents(true);
   await G.backdrop.loadURL('data:text/html,'+encodeURIComponent(`<body style="margin:0;height:100vh;background:${WALL}">`));}
  G.backdrop.setBounds(d);G.backdrop.showInactive();}
 async function front(){win.setBounds(bounds());if(!MAC)win.setMenuBarVisibility(false);G.backdrop?.showInactive();G.backdrop?.moveTop();win.show();win.moveTop();win.focus();try{electron.app.focus({steal:true});}catch{}await wait(350);}
 // The real pointer goes to the top edge of the screen, so it neither shows nor leaves anything hovered.
 function park(){if(!MAC)return;try{execFileSync('/usr/bin/osascript',['-l','JavaScript','-e',"ObjC.import('CoreGraphics');$.CGWarpMouseCursorPosition({x:"+Math.round(screen.getPrimaryDisplay().bounds.width/2)+",y:2});'ok'"],{timeout:8000});}catch(e){log('park failed',String(e.message).slice(0,120));}}
 function grab(r,file){if(MAC){execFileSync('/usr/sbin/screencapture',['-x','-R'+[r.x,r.y,r.width,r.height].join(','),file]);return;}
  const k=screen.getPrimaryDisplay().scaleFactor;execFileSync('import',['-window','root','-crop',`${r.width*k}x${r.height*k}+${r.x*k}+${r.y*k}`,'+repage',file]);}

 // ---- Focus rectangles: [x, y, width, height] in points from the window's top-left corner.
 const R=(x,y,w,h)=>({x,y,w,h});
 const ofWindow=b=>{const m=win.getBounds(),r=b.getBounds();return R(r.x-m.x,r.y-m.y,r.width,r.height);};
 const ofView=t=>{const v=t?.view?.getBounds?.();return v?R(v.x,v.y,v.width,v.height):null;};
 const inView=(t,b)=>{const v=ofView(t);return v&&b?R(v.x+b.x,v.y+b.y,b.w,b.h):null;};
 // The open popover or Settings: a child panel window on the Mac, a view inside the window elsewhere.
 function ofPanel(){const host=ctx.toolWindows.host?.();if(host&&!host.isDestroyed())return ofWindow(host);const v=ctx.toolWindows.get?.()?.getBounds?.();return v?R(v.x,v.y,v.width,v.height):null;}
 const inPanel=b=>{const p=ofPanel();return p&&b?R(p.x+b.x,p.y+b.y,b.w,b.h):null;};
 function union(...rs){rs=rs.flat().filter(Boolean);if(!rs.length)return null;const x=Math.min(...rs.map(r=>r.x)),y=Math.min(...rs.map(r=>r.y));return R(x,y,Math.max(...rs.map(r=>r.x+r.w))-x,Math.max(...rs.map(r=>r.y+r.h))-y);}
 const SIDEBAR=()=>box('#sidebar');
 // Grows a rectangle by `pad`, then to at least `min` wide and high (so a small popover keeps some of the window round
 // it), and keeps it inside the window.
 function frame(r,pad=28,min=[560,420]){if(!r)return [0,0,W,H];let x=r.x-pad,y=r.y-pad,w=r.w+2*pad,h=r.h+2*pad;if(w<min[0]){x-=(min[0]-w)/2;w=min[0];}if(h<min[1]){y-=(min[1]-h)/2;h=min[1];}w=Math.min(w,W);h=Math.min(h,H);x=Math.max(0,Math.min(W-w,x));y=Math.max(0,Math.min(H-h,y));return [x,y,w,h].map(Math.round);}

 // Puts away the short notes at the foot of the sidebar, the chip in the address row and a leftover focus ring.
 const hush=()=>js(`(()=>{document.querySelectorAll('#toast,.undo-toast,.feedback-chip').forEach(e=>{e.hidden=true;});document.querySelectorAll('.tools-note').forEach(e=>e.remove());const a=document.activeElement;if(a&&a.closest&&a.closest('.sidebar-bottom'))a.blur();return 1})()`).catch(()=>{});
 // ---- One picture: <name>.png of the whole window, and its entry in shots.json. `notes:true` keeps a note that
 // belongs to the scene (the Undo card after Organize tabs) in the picture.
 async function snap(name,focus,{settle=700,note='',alt='',notes=false}={}){await wait(settle);if(!notes)await hush();park();fs.mkdirSync(OUT,{recursive:true});const file=path.join(OUT,name+'.png');try{fs.unlinkSync(file);}catch{}
  grab(win.getBounds(),file);const f=Array.isArray(focus)?focus:frame(focus);G.shots[name]={file:name+'.png',focus:f,...(note?{note}:{}),...(alt?{alt,of:name.replace(/-alt\d*$/,'')}:{})};log('shot',name,f);return file;}
 function save(results={}){fs.mkdirSync(OUT,{recursive:true});const file=path.join(OUT,'shots.json');let old={},ran={};try{const j=JSON.parse(fs.readFileSync(file,'utf8'));old=j.shots||{};ran=j.scenes||{};}catch{}
  const scale=screen.getPrimaryDisplay().scaleFactor;fs.writeFileSync(file,tidy(JSON.stringify({window:[W,H],scale,platform:process.platform,version:electron.app.getVersion(),made:new Date().toISOString(),scenes:{...ran,...results},shots:{...old,...G.shots}},null,1)));return file;}

 // ---- The made-up web: the sites of sites.cjs answer on https://<name>.example/; everything else gets nothing.
 const TEMPO=()=>{if(!G.wav){const {song,A_MINOR}=require(path.join(electron.app.getAppPath(),'test','tempo-fixture.cjs')),rate=44100,smp=song({bpm:120,chords:A_MINOR,rate,seconds:30});const w=Buffer.alloc(44+smp.length*2);w.write('RIFF',0);w.writeUInt32LE(36+smp.length*2,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(rate,24);w.writeUInt32LE(rate*2,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(smp.length*2,40);for(let i=0;i<smp.length;i++)w.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(smp[i]*32767))),44+i*2);G.wav=w;}return G.wav;};
 function answer(req){let u;try{u=new URL(req.url);}catch{return new Response('',{status:404});}
  if(u.hostname==='kettle.example'&&u.pathname==='/song.wav')return new Response(TEMPO(),{headers:{'content-type':'audio/wav','accept-ranges':'none'}});
  let pathname=u.pathname;try{pathname=decodeURIComponent(pathname);}catch{}
  const file=pathname.match(/^\/files\/([\w ().&-]+)$/);if(file&&SITES.HOSTS.includes(u.hostname)){const kb=+u.searchParams.get('kb')||400;return new Response(Buffer.alloc(kb*1024,32),{headers:{'content-type':'application/octet-stream','content-disposition':'attachment; filename="'+file[1]+'"'}});}
  const r=SITES.respond(req.url);if(r)return new Response(r.body,{headers:{'content-type':r.type,'cache-control':'no-cache'}});
  return new Response('',{status:404,headers:{'content-type':'text/plain'}});}
 // Prism warms up a connection to the site Beam is about to open (or to the search engine); that is switched off too,
 // so no made-up name is looked up and nothing is dialled while the pictures are taken.
 function serve(ses){G.answer=answer;G.served=G.served||new Set();if(G.served.has(ses))return;G.served.add(ses);try{ses.protocol.handle('https',req=>G.answer(req));}catch(e){log('serve',e.message);}try{ses.preconnect=()=>{};}catch{}}
 const mainSession=()=>session.fromPartition(snapshot().browserPartition||'persist:smoke');
 // Every session of the test copy, now and later: the tabs' own, Private's, and the one Prism's own windows use (the
 // Lens bar asks for a site's icon there, Beam for exchange rates). After this no https request leaves the test copy.
 function serveAll(){for(const ses of [session.defaultSession,mainSession(),win.webContents.session])serve(ses);for(const wc of electron.webContents.getAllWebContents())if(!wc.isDestroyed())serve(wc.session);
  if(!G.serving){G.serving=true;electron.app.on('session-created',ses=>G.serve?.(ses));electron.app.on('web-contents-created',(_e,wc)=>{try{G.serve?.(wc.session);}catch{}});}G.serve=serve;}

 // ---- Tabs
 async function open(url,{activate=true,space}={}){if(space&&snapshot().space!==space)await action('space',space);const t=ctx.makeTab(url,activate,space);
  if(activate){await until(()=>{const w=tabWC(t);return w&&!w.isLoading()&&w.getURL().startsWith(url.split('#')[0]);},12000);await wait(500);}return t;}
 const tabOf=re=>allTabs().find(t=>re.test(t.url||'')&&t.space===snapshot().space)||allTabs().find(t=>re.test(t.url||''));
 async function show(re,{space='personal'}={}){if(snapshot().space!==space)await action('space',space);let t=allTabs().find(x=>re.test(x.url||'')&&x.space===space);if(!t)throw Error('no tab for '+re);ctx.selectTab(t.id);await until(()=>tabWC(t)&&!tabWC(t).isLoading(),10000);await wait(350);return t;}

 return {G,W,H,MAC,OUT,wait,log,js,snapshot,tabWC,activeTab,allTabs,set,until,box,byText,center,move,click,typeText,key,menu,menuItem,panel,windowOf,others,bounds,wall,front,park,grab,
  R,ofWindow,ofView,inView,ofPanel,inPanel,union,frame,SIDEBAR,snap,hush,save,serve,serveAll,mainSession,open,tabOf,show,SITES,env};
};
module.exports.W=W;module.exports.H=H;
