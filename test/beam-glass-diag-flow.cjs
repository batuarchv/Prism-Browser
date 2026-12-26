// Why does Beam look black in dark mode on the Mac? (PRISM_TEST_FLOW=beam-glass-diag-flow.cjs, Mac only, smoke
// profile, about 30 s of test windows.) Dark mode, a bright striped page behind, and the screen under Beam photographed
// with screencapture for each variant, so the pixels say which layer is dark:
//   A Beam as it ships      B Beam with its page emptied (glass alone)      C B with Apple's clear glass
//   D B with the glass view removed (only the window left)                  E a bare panel window like Prism's popovers
//   F a bare window with Beam's own options                                 G the Spectrum popover, for comparison
//   H light colour scheme   J no colour scheme   I explicit transparent background (window + content view), set after
//   load   I2 = I with the page emptied   K = I + light scheme   M/M2 = F with a color-scheme page, without/with I
//   L/L2/L3 = a fresh window made like F with Beam's real page in dark: as is / + I / + I + light scheme
// Each picture is reduced to: mean brightness inside the capsule, the page's brightness beside it, and how much of the
// stripes shows through (spread of column means). Prints one line BEAM_GLASS_DIAG {...}; pictures and report.json go to
// PRISM_TEST_DIAG_DIR (default ~/Downloads/beam-glass-diag). Needs Screen Recording for the app that runs it (Terminal);
// without it the pictures show only the desktop and the report says capture:"blocked".
const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,commandBar,makeTab,selectTab,settings,toolWindows})=>{
 const {BrowserWindow,nativeTheme,nativeImage,systemPreferences}=require('electron');const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
 const dir=process.env.PRISM_TEST_DIAG_DIR||path.join(os.homedir(),'Downloads','beam-glass-diag');fs.mkdirSync(dir,{recursive:true});
 const report={macos:os.release(),electron:process.versions.electron,screenAccess:systemPreferences.getMediaAccessStatus?.('screen'),reduceTransparency:!!nativeTheme.prefersReducedTransparency,
  liquidGlass:settings.liquidGlass,material:settings.material||'',variants:{}};
 const done=()=>{fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,1));console.log('BEAM_GLASS_DIAG '+JSON.stringify(report));app.exit(0);};
 if(process.platform!=='darwin'){report.error='Mac only';return done();}
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 settings.theme='dark';nativeTheme.themeSource='dark';
 const stripes=['#ff2d55','#ffcc00','#34c759','#00c7be','#007aff','#af52de','#ffffff','#ff9500'];
 const page=path.join(dir,'stripes.html');fs.writeFileSync(page,`<!doctype html><html><body style="margin:0;height:100vh;display:flex">${stripes.map(c=>`<div style="flex:1;background:${c}"></div>`).join('')}</body></html>`);
 const tab=makeTab('file://'+page,true);selectTab?.(tab.id);await wait(2500);
 // Keep the test in front of every other app (run 2 photographed the Claude window that was over the spot): Prism
 // takes focus, its window floats, and each photographed window floats above it.
 try{app.focus({steal:true});}catch{}win.setAlwaysOnTop(true,'floating');win.show();win.focus();await wait(400);
 const front=w=>{try{w.setAlwaysOnTop(true,'pop-up-menu');w.moveTop();}catch{}};
 let glass=null;try{glass=require('../src/native/glass.node');}catch(e){report.glassModule=String(e.message||e);}
 // One picture of a screen rectangle (points), reduced to numbers.
 function shoot(name,b,w){if(w&&!w.isDestroyed())front(w);const file=path.join(dir,name+'.png');const pad=40,r={x:b.x-pad,y:b.y,width:b.width+pad,height:b.height};
  cp.execFileSync('/bin/sleep',['0.15']);
  try{cp.execFileSync('/usr/sbin/screencapture',['-x','-R'+[r.x,r.y,r.width,r.height].join(','),file]);}catch(e){return {error:String(e.message||e)};}
  const img=nativeImage.createFromPath(file),size=img.getSize(),bmp=img.toBitmap(),scale=size.width/r.width;
  const px=(x,y)=>{const i=(Math.round(y*scale)*size.width+Math.round(x*scale))*4;return (bmp[i]+bmp[i+1]+bmp[i+2])/3;};
  // Inside: the right part of the field, where no text is; outside: the page just left of the capsule.
  const cols=[];for(let x=pad+b.width*.62;x<pad+b.width*.95;x+=4){let s=0,n=0;for(let y=14;y<Math.min(42,b.height-14);y+=3){s+=px(x,y);n++;}cols.push(s/n);}
  const mean=cols.reduce((a,c)=>a+c,0)/cols.length,spread=Math.sqrt(cols.reduce((a,c)=>a+(c-mean)**2,0)/cols.length);
  let out=0,n=0;for(let y=10;y<Math.min(46,b.height);y+=4){out+=px(12,y);n++;}
  return {file,inside:Math.round(mean),spread:Math.round(spread),page:Math.round(out/n)};}
 // Works on main too (before commandBar().window()/glassResult() existed).
 const beamWin=()=>commandBar().window?.()||BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&w.webContents.getURL().includes('command-bar.html'));
 // A–D: Beam itself.
 await commandBar().open();await wait(700);let bw=beamWin();
 report.beamVisible=!!bw?.isVisible();
 report.beam={glassResult:commandBar().glassResult?.()??'(not reported on this build)',background:bw?.getBackgroundColor?.(),bounds:bw?.getBounds(),
  page:await bw.webContents.executeJavaScript(`(()=>{const cs=e=>e?getComputedStyle(e).backgroundColor+' / '+getComputedStyle(e).backgroundImage.slice(0,80):null;return {theme:document.documentElement.dataset.theme,glass:'glass' in document.documentElement.dataset,html:cs(document.documentElement),body:cs(document.body),veil:cs(document.getElementById('beam-veil')),field:cs(document.getElementById('command-form'))}})()`).catch(e=>String(e))};
 report.variants.A=shoot('A-beam',bw.getBounds(),bw);
 // H: a light colour scheme on the page (run 3: the canvas turned opaque light grey, so the scheme alone is not it).
 // J: no colour scheme at all ('normal', like the bare windows E/F whose page sets none).
 {const key=await bw.webContents.insertCSS(':root{color-scheme:only light!important}');await wait(300);report.variants.H=shoot('H-beam-light-scheme',bw.getBounds(),bw);await bw.webContents.removeInsertedCSS(key);await wait(200);}
 {const key=await bw.webContents.insertCSS(':root,html,body{color-scheme:normal!important}');await wait(300);report.variants.J=shoot('J-beam-no-scheme',bw.getBounds(),bw);await bw.webContents.removeInsertedCSS(key);await wait(200);}
 const emptyKey=await bw.webContents.insertCSS('html,body,#beam-veil,body *{background:transparent!important;box-shadow:none!important}body>*{visibility:hidden!important}');await wait(300);
 report.variants.B=shoot('B-glass-alone',bw.getBounds(),bw);
 if(glass){try{report.variants.C_result=glass.configure(bw.getNativeWindowHandle(),'clear','#888888',28,0);}catch(e){report.variants.C_result=String(e.message||e);}await wait(300);report.variants.C=shoot('C-clear-glass',bw.getBounds(),bw);
  try{report.variants.D_result=glass.configure(bw.getNativeWindowHandle(),'solid','#888888',28,0);}catch(e){report.variants.D_result=String(e.message||e);}await wait(300);report.variants.D=shoot('D-no-glass',bw.getBounds(),bw);}
 // I: the glass back, the page back, and an explicit transparent background on Beam's window and its content view,
 // which is what the popovers get (their WebContentsView has setBackgroundColor('#00000000') and their glass shows).
 if(glass)try{glass.configure(bw.getNativeWindowHandle(),'regular','#888888',28,.28);}catch{}
 await bw.webContents.removeInsertedCSS(emptyKey);await wait(200);
 report.variants.I_how=[];try{bw.setBackgroundColor('#00000000');report.variants.I_how.push('window');}catch(e){report.variants.I_how.push('window: '+e.message);}
 try{if(typeof bw.contentView?.setBackgroundColor==='function'){bw.contentView.setBackgroundColor('#00000000');report.variants.I_how.push('contentView '+bw.contentView.constructor?.name);}}catch(e){report.variants.I_how.push('contentView: '+e.message);}
 await wait(400);report.variants.I=shoot('I-beam-transparent-background',bw.getBounds(),bw);
 {const key=await bw.webContents.insertCSS('html,body,#beam-veil,body *{background:transparent!important;box-shadow:none!important}body>*{visibility:hidden!important}');await wait(300);report.variants.I2=shoot('I2-transparent-background-glass-alone',bw.getBounds(),bw);await bw.webContents.removeInsertedCSS(key);}
 // K: I plus the earlier one-line fix (light colour scheme), full Beam UI.
 {const key=await bw.webContents.insertCSS(':root{color-scheme:only light!important}');await wait(300);report.variants.K=shoot('K-transparent-background-light-scheme',bw.getBounds(),bw);await bw.webContents.removeInsertedCSS(key);}
 const spot=bw.getBounds();commandBar().hide();await wait(300);
 // E–F: bare test windows at the same spot, shown without taking focus.
 // Bare windows: options as given, a page (blank and transparent unless url), the glass, then optional extra steps
 // (after: on the loaded window). Shown without taking focus, photographed, closed.
 const BEAM_OPTIONS={...require('../src/window-look.cjs').windowLook(),visualEffectState:'active',roundedCorners:false,hasShadow:false};
 const BLANK='data:text/html,<html style="background:transparent"><body style="background:transparent"></body></html>';
 const SCHEMED='data:text/html,'+encodeURIComponent('<html style="background:transparent;color-scheme:light dark"><body style="background:transparent"></body></html>');
 const BEAM_PAGE=require('node:url').pathToFileURL(path.join(__dirname,'..','src','command-bar.html')).href;
 const clearBg=w=>{const how=[];try{w.setBackgroundColor('#00000000');how.push('window');}catch(e){how.push('window: '+e.message);}try{if(typeof w.contentView?.setBackgroundColor==='function'){w.contentView.setBackgroundColor('#00000000');how.push('contentView');}}catch(e){how.push('contentView: '+e.message);}return how.join(', ');};
 const darkBeam=w=>w.webContents.executeJavaScript(`document.documentElement.dataset.theme='dark';document.documentElement.dataset.glass='';document.body.classList.add('command');1`).catch(()=>0);
 async function bare(name,options,{url=BLANK,webPreferences,after}={}){const w=new BrowserWindow({parent:win,...spot,height:56,show:false,frame:false,transparent:true,backgroundColor:'#00000000',resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,...options,...(webPreferences?{webPreferences}:{})});
  let result='no module';if(glass)try{result=glass.configure(w.getNativeWindowHandle(),'regular','#888888',28,.28);}catch(e){result=String(e.message||e);}
  await w.loadURL(url).catch(()=>{});let extra='';if(after)extra=await after(w);
  w.showInactive();await wait(700);const shot={result,...(extra?{extra}:{}),...shoot(name,w.getBounds(),w)};w.destroy();await wait(200);return shot;}
 report.variants.E=await bare('E-panel-like-popovers',{type:'panel',hasShadow:true,roundedCorners:true});
 report.variants.F=await bare('F-beam-options',BEAM_OPTIONS);
 // M: F with a page that declares color-scheme:light dark (as surface.css does); M2: M + transparent background after load.
 report.variants.M=await bare('M-scheme-page',BEAM_OPTIONS,{url:SCHEMED});
 report.variants.M2=await bare('M2-scheme-page-clear-bg',BEAM_OPTIONS,{url:SCHEMED,after:async w=>clearBg(w)});
 // L: a fresh window made exactly like F, loading Beam's real page (with its preload), in dark; L2: L + transparent
 // background after load; L3: L2 + light colour scheme (the earlier one-line fix as well).
 const real={preload:path.join(__dirname,'..','src','surface-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false};
 report.variants.L=await bare('L-fresh-window-beam-page',BEAM_OPTIONS,{url:BEAM_PAGE,webPreferences:real,after:async w=>{await darkBeam(w);return '';}});
 report.variants.L2=await bare('L2-fresh-window-beam-page-clear-bg',BEAM_OPTIONS,{url:BEAM_PAGE,webPreferences:real,after:async w=>{await darkBeam(w);return clearBg(w);}});
 report.variants.L3=await bare('L3-fresh-clear-bg-light-scheme',BEAM_OPTIONS,{url:BEAM_PAGE,webPreferences:real,after:async w=>{await darkBeam(w);await w.webContents.insertCSS(':root{color-scheme:only light!important}');return clearBg(w);}});
 // G: the Spectrum popover, whose glass looks right in dark mode.
 try{await toolWindows.open('quick-spectrum');await wait(900);const host=BrowserWindow.getAllWindows().find(w=>w!==win&&!w.isDestroyed()&&w.isVisible()&&w!==beamWin());
  if(host){const b=host.getBounds();report.variants.G={bounds:b,...shoot('G-spectrum',{x:b.x,y:b.y+8,width:b.width,height:56},host)};}else report.variants.G={error:'no popover window'};}catch(e){report.variants.G={error:String(e.message||e)};}
 const sizes=['A','H','J','B','D'].map(k=>report.variants[k]?.file&&fs.existsSync(report.variants[k].file)?fs.statSync(report.variants[k].file).size:0);if(sizes[0]&&sizes.every(x=>x===sizes[0]))report.warning='A, H, B and D are the same picture: something covered Beam';
 const ref=report.variants.A?.page;report.capture=ref>0&&Object.values(report.variants).some(v=>v&&v.spread>6)?'ok':'check pictures (Screen Recording may be blocked)';
 done();};
