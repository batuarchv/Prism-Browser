// 0.70 design tools in the real app (PRISM_TEST_FLOW=design-tools-flow.cjs): View → Design Tools, Pick Color copies
// the colour under the pointer, Inspect Fonts copies a font's CSS, Colors from This Page opens Colors & Fonts with a
// palette, All Images saves the chosen pictures and SVGs together in a folder, the mockup overlay opens and closes,
// and Device Preview shows the page at the phone, tablet and desktop widths.
const http=require('node:http'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,ms=8000){const end=Date.now()+ms;while(!await check()){if(Date.now()>end)return false;await delay(50);}return true;}
exports.run=async({app,win,makeTab})=>{const {Menu,clipboard,nativeImage,BrowserWindow,shell}=require('electron');
 // Some Electron builds (castLabs 45 on Linux) return a Promise from clipboard.readText(); awaiting works for both.
 const copied=async()=>String(await clipboard.readText()||'');
 const png=(w,h,rgb)=>{const b=Buffer.alloc(w*h*4);for(let i=0;i<b.length;i+=4){b[i]=rgb[2];b[i+1]=rgb[1];b[i+2]=rgb[0];b[i+3]=255;}return nativeImage.createFromBitmap(b,{width:w,height:h}).toPNG();};
 const files={'/red.png':png(600,400,[220,90,60]),'/green.png':png(400,300,[40,160,120])};
 const PAGE=`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Studio</title><style>body{margin:0;background:#f6f3ee;font:16px/24px Georgia,serif}h1{font:700 44px/52px Helvetica,Arial,sans-serif;letter-spacing:-1px;color:#ff375f;margin:20px}
  #navy{width:600px;max-width:calc(100% - 40px);height:160px;background:#1c2b4a;margin:20px}</style><h1 id=title>Studio Prism</h1><div id=navy></div>
  <img src="/red.png" width=300 style="margin:20px"><img src="/green.png" width=200><svg width=48 height=48 viewBox="0 0 10 10"><circle cx=5 cy=5 r=4 fill="#ff375f"/></svg><div style="height:1200px"></div>`;
 const server=http.createServer((q,res)=>{const f=files[q.url];if(f){res.setHeader('Content-Type','image/png');return res.end(f);}res.setHeader('Content-Type','text/html');res.end(PAGE);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'prism-design-')),getPath=app.getPath.bind(app);app.getPath=name=>name==='downloads'?tmp:getPath(name);
 const reveal=shell.showItemInFolder;let revealed=null;shell.showItemInFolder=p=>{revealed=p;};
 const item=label=>{const find=items=>{for(const i of items){if(i.label===label)return i;if(i.submenu){const f=find(i.submenu.items);if(f)return f;}}return null;};return find(Menu.getApplicationMenu().items);};
 const at=async(wc,sel)=>wc.executeJavaScript(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [Math.round(b.left+Math.min(b.width/2,80)),Math.round(b.top+b.height/2)]})()`);
 const click=(wc,[x,y])=>{for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'left',x,y,clickCount:1});};
 const has=(wc,tag)=>wc.executeJavaScript(`!!document.querySelector(${JSON.stringify(tag)})`);
 try{try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  process.env.PRISM_DESIGN_DEBUG='1';
  const pick=item('Pick Color'),fonts=item('Inspect Fonts');assert(pick&&fonts&&item('Design Tools'),'View → Design Tools is in the menu');
  assert.equal(pick.accelerator,'CmdOrCtrl+Control+C');assert.equal(fonts.accelerator,'CmdOrCtrl+Control+T');assert.equal(item('All Images on This Page…').accelerator,'CmdOrCtrl+Alt+Shift+N');
  const tab=makeTab(base+'/');await until(()=>tab.view&&!tab.loading);await delay(900);const wc=tab.view.webContents;wc.focus();
  wc.on('console-message',(e,level,message)=>console.log('[page]',typeof e?.message==='string'?e.message:message));
  // Pick Color: the loupe follows the pointer, a click copies the colour there.
  clipboard.writeText('');pick.click();assert(await until(()=>has(wc,'prism-color-pick')),'loupe shown');
  const navy=await at(wc,'#navy');wc.sendInputEvent({type:'mouseMove',x:navy[0],y:navy[1]});await delay(250);click(wc,navy);
  assert(await until(async()=>/^#[0-9A-F]{6}$/.test(await copied())),'a color was copied: '+await copied());const hex=await copied(),rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  assert(Math.hypot(rgb[0]-28,rgb[1]-43,rgb[2]-74)<14,'the navy block, got '+hex);assert(!await has(wc,'prism-color-pick'),'one click ends picking');console.log('ok - Pick Color copied',hex);
  pick.click();assert(await until(()=>has(wc,'prism-color-pick')));pick.click();assert(await until(async()=>!await has(wc,'prism-color-pick')),'the shortcut again stops it');
  // Inspect Fonts: the card shows on hover, a click copies the CSS and keeps inspecting, Esc stops.
  fonts.click();assert(await until(()=>has(wc,'prism-font-inspect')));const title=await at(wc,'#title');wc.sendInputEvent({type:'mouseMove',x:title[0],y:title[1]});await delay(250);click(wc,title);
  assert(await until(async()=>(await copied()).includes('font-size: 44px')),'font CSS copied: '+await copied());assert.match(await copied(),/line-height: 52px;[\s\S]*letter-spacing: -1px;/);
  assert(await until(()=>has(wc,'prism-font-inspect')),'still inspecting after a click');wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});assert(await until(async()=>!await has(wc,'prism-font-inspect')),'Esc stops');console.log('ok - Inspect Fonts');
  // Colors from This Page: the Colors & Fonts panel opens with the page's palette and the navy among the CSS colours.
  item('Colors from This Page').click();let panel=null;assert(await until(()=>{panel=BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&/design-panel\.html$/.test(w.webContents.getURL()));return !!panel;}),'panel opened');
  assert(await until(()=>panel.webContents.executeJavaScript('document.querySelectorAll("#dp-palette-row button").length>=3&&[...document.querySelectorAll("#dp-styles-row .dp-dot")].some(d=>d.title.includes("#1C2B4A"))').catch(()=>false)),'palette and CSS colours shown');
  assert(await panel.webContents.executeJavaScript('document.querySelectorAll("#dp-kept-row .dp-dot").length>=1'),'the picked colour is kept');panel.close();console.log('ok - Colors & Fonts');
  // All Images: ⌘A then Return saves both pictures and the SVG into one folder in Downloads.
  item('All Images on This Page…').click();assert(await until(()=>has(wc,'prism-media-grid')));await delay(300);
  wc.sendInputEvent({type:'keyDown',keyCode:'A',modifiers:['meta']});wc.sendInputEvent({type:'keyDown',keyCode:'Return'});
  assert(await until(()=>revealed&&fs.existsSync(revealed)&&fs.readdirSync(revealed).length>=3,15000),'folder with the files: '+revealed);
  const saved=fs.readdirSync(revealed).sort();assert(saved.some(n=>n.endsWith('.svg'))&&saved.filter(n=>n.endsWith('.png')).length===2,saved.join(', '));console.log('ok - All Images saved',saved.join(', '));
  // Mockup overlay: opens with rulers, Esc closes.
  item('Mockup Overlay').click();assert(await until(()=>has(wc,'prism-mockup-ui')));wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});assert(await until(async()=>!await has(wc,'prism-mockup-ui')));console.log('ok - Mockup overlay');
  // Device Preview: three pages at 402, 820 and 1440 CSS pixels wide.
  item('Device Preview').click();let preview=null;assert(await until(()=>{preview=BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&/device-preview\.html$/.test(w.webContents.getURL()));return !!preview;}),'preview window');
  await until(()=>preview.isVisible());const views=preview.contentView.children.filter(v=>v.webContents);assert.equal(views.length,3);
  await until(async()=>(await Promise.all(views.map(v=>v.webContents.executeJavaScript('document.readyState').catch(()=>'')))).every(s=>s==='complete'),15000);await delay(500);
  // The fixture has a viewport meta tag; without one the phone and tablet lay out at 980 px and scale down, like real Safari.
  const widths=await Promise.all(views.map(v=>v.webContents.executeJavaScript('innerWidth')));assert.deepEqual(widths,[402,820,1440],'device widths '+widths);
  const screens=await Promise.all(views.map(v=>v.webContents.executeJavaScript('screen.width')));assert.deepEqual(screens.slice(0,2),[402,820],'device screens '+screens);
  assert.match(await views[0].webContents.executeJavaScript('navigator.userAgent'),/iPhone/);console.log('ok - Device Preview',widths.join(' / '));
  preview.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});assert(await until(()=>preview.isDestroyed()),'Esc closes the preview');
  console.log('DESIGN_TOOLS_OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}finally{shell.showItemInFolder=reveal;app.getPath=getPath;server.close();}};
