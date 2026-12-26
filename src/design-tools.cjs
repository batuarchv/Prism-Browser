// Design tools (0.70), for people who make things: everything here appears only when asked for (right-click, Beam,
// the View → Design Tools menu or a shortcut), never as a new button.
// - Pick Color (⌃⌘C): a loupe over the page; the color is copied as HEX and kept in Colors & Fonts.
// - Inspect Fonts (⌃⌘T): hover text to see its real font, size, line height…; click keeps it and copies its CSS.
// - Colors from This Page / Image: a palette (HEX, RGB, OKLCH, .ase) plus the colors and tokens the page's CSS uses.
// - All Images on This Page (⌥⇧⌘I): pictures, SVGs and videos in a grid; the chosen ones are saved at their biggest.
// - Send Image To: Figma, Photoshop, Pixelmator Pro, Affinity Photo, Blender, Procreate (AirDrop), with its source.
// - Mockup Overlay: a design laid over the live page, with opacity, Difference, a layout grid, rulers and guides.
// - Device Preview: the page as an iPhone, an iPad and a desktop show it, side by side (device-preview.cjs).
// Kept colors and fonts live in design-kit.cjs; moodboard.cjs (when present) receives what you add to a board.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const S=require('./design-scripts.cjs'),C=require('./color-tools.cjs'),P=require('./image-pick.cjs');
require('./design-locales.js');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const web=u=>/^https?:/i.test(String(u||''));
function cssFor(f){return [`font-family: ${f.cssFamily||(/\s/.test(f.family)?`"${f.family}"`:f.family)};`,`font-size: ${f.size}px;`,`font-weight: ${f.weight};`,...(/italic|oblique/.test(f.style||'')?['font-style: italic;']:[]),`line-height: ${f.lineHeight}px;`,...(f.letterSpacing?[`letter-spacing: ${f.letterSpacing}px;`]:[])].join('\n');}
function cssVars(colors,prefix='color'){return ':root {\n'+colors.map((c,i)=>`  --${prefix}-${i+1}: ${(c.hex||c).toUpperCase()};`).join('\n')+'\n}';}
function safeName(s,fallback){return String(s||'').replace(/[\/\\:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,70)||fallback;}

function createDesignTools(o){
 const {BrowserWindow,screen,clipboard,dialog,shell,nativeImage,surfaces,parent,activeTab,feedback,label=s=>s,shortcut=()=>'',downloadsFolder,userData,dark=()=>false,language=()=>'en',reduceMotion=()=>false,glass=()=>{},board=()=>null,run,ShareMenu}=o;
 const kit=require('./design-kit.cjs').createDesignKit({file:path.join(userData,'design-kit.json')});
 const send=require('./send-to-apps.cjs').createSendToApps({run,shell,clipboard,nativeImage,ShareMenu});
 const L=list=>Object.fromEntries(Object.entries(list).map(([k,v])=>[k,label(v)]));
 const note=message=>feedback('note',{message});
 // Keys come from shortcut-keys.js (people can change them in Settings → General → Keyboard).
 const key=id=>{const a=shortcut(id);return a?{accelerator:a}:{};};
 const exec=(wc,world,code)=>wc.executeJavaScriptInIsolatedWorld(world,[{code}],true);
 // PRISM_DESIGN_DEBUG=1 prints what the page tools answer (flow tests).
 const debug=(...a)=>{if(process.env.PRISM_DESIGN_DEBUG==='1')console.log('[design]',...a.map(v=>typeof v==='string'?v:JSON.stringify(v instanceof Error?String(v):v)));};
 const tabOk=t=>t?.view&&!t.view.webContents.isDestroyed()&&/^(https?|file):/i.test(t.view.webContents.getURL());
 const sourceOf=wc=>({url:wc.getURL(),title:wc.getTitle()});
 const running=new Map();// webContents id → tool name, so pressing the shortcut again stops it
 async function toggle(wc,name,go){const key=wc.id+':'+name;if(running.has(key)){running.delete(key);await exec(wc,S.WORLD[name],S.STOP).catch(()=>{});return;}
  running.set(key,true);try{await go();}catch(e){console.error('design tool',name,e);}finally{running.delete(key);}}

 // ── Colors ─────────────────────────────────────────────────────────────────────────────────────────────────────
 let current=null,palette=null,styles=[];
 async function pickColor(t=activeTab()){if(!tabOk(t))return note(label('Open a page first.'));const wc=t.view.webContents;
  await toggle(wc,'color',async()=>{let x=-1,y=-1;
   for(let round=0;round<200&&!wc.isDestroyed();round++){
    const shot=await wc.capturePage();if(shot.isEmpty())return note(label('Couldn’t read this page’s colors.'));
    const labels=L({title:'Pick a color',hint:'Click to copy · ⌥-click to keep picking · Esc to stop'});
    const r=await exec(wc,S.WORLD.color,S.script(S.colorPicker,labels,{b64:shot.toPNG().toString('base64'),x,y})).catch(e=>{debug('color error',e);return null;});debug('color',r,shot.getSize());
    if(!r||r.stopped||r.error)return;
    if(r.again){x=r.x;y=r.y;await delay(140);continue;}
    if(r.hex){keepColor(r.hex,sourceOf(wc),{copy:true});if(!r.more)return;x=r.x;y=r.y;}}});}
 function keepColor(hex,source,{copy=false}={}){const rgb=C.fromHex(hex);if(!rgb)return null;const f=C.formats(rgb);
  current={hex:f.hex,rgb,formats:f,source};kit.addColor({hex:f.hex,source});
  if(copy){clipboard.writeText(f.hex);note(label('{hex} copied · kept in Colors & Fonts').replace('{hex}',f.hex));}update();return current;}
 async function pagePalette(t=activeTab()){if(!tabOk(t))return note(label('Open a page first.'));const wc=t.view.webContents;
  const [shot,css]=await Promise.all([wc.capturePage(),exec(wc,S.WORLD.styles,S.script(S.pageStyles)).catch(()=>null)]);
  const small=shot.isEmpty()?null:shot.resize({width:Math.min(480,shot.getSize().width)});
  const colors=small?C.palette(small.toBitmap(),small.getSize().width,small.getSize().height,{count:6,bgra:true}):[];
  palette={colors,from:'page',source:sourceOf(wc)};
  styles=[...(css?.vars||[]).map(v=>{const c=C.parseColor(v.color);return c&&c[3]>=.5?{hex:C.hex(c).toUpperCase(),name:v.name}:null;}).filter(Boolean).slice(0,16),...C.styleColors(css?.styles||[],{count:10})];
  styles=styles.filter((c,i)=>styles.findIndex(d=>d.hex===c.hex)===i).slice(0,20);
  if(!current&&colors[0])current={hex:colors[0].hex,rgb:colors[0].rgb,formats:C.formats(colors[0].rgb),source:palette.source};
  openPanel('colors');}
 // A picture's colors: from the file itself (fetched with the tab's session), or, for formats Prism can't decode,
 // from the picture as it shows on the page.
 async function imagePalette(t,params){if(!tabOk(t))return;const wc=t.view.webContents,url=params?.srcURL||'';let img=null;
  if(web(url)||/^data:image\//.test(url)){try{const res=/^data:/.test(url)?null:await wc.session.fetch(url,{headers:{Referer:wc.getURL()}});const buf=res?Buffer.from(await res.arrayBuffer()):Buffer.from(url.split(',')[1]||'','base64');img=nativeImage.createFromBuffer(buf);}catch{}}
  if(!img||img.isEmpty()){const box=await exec(wc,S.WORLD.styles,S.script(S.imageBox,params?.x||0,params?.y||0)).catch(()=>null);if(box&&box.width>4&&box.height>4)img=await wc.capturePage({x:Math.round(box.x),y:Math.round(box.y),width:Math.round(box.width),height:Math.round(box.height)});}
  if(!img||img.isEmpty())return note(label('Couldn’t read this picture’s colors.'));
  const small=img.resize({width:Math.min(360,img.getSize().width)}),size=small.getSize();
  const colors=C.palette(small.toBitmap(),size.width,size.height,{count:6,bgra:true});
  palette={colors,from:'image',source:{...sourceOf(wc),image:web(url)?url:''}};if(colors[0])current={hex:colors[0].hex,rgb:colors[0].rgb,formats:C.formats(colors[0].rgb),source:palette.source};
  openPanel('colors');}
 async function exportAse(colors,name){const list=(colors||[]).map(c=>typeof c==='string'?c:c.hex).filter(Boolean);if(!list.length)return;
  const owner=parent();const {canceled,filePath}=await dialog.showSaveDialog(owner,{title:label('Export Swatches'),defaultPath:path.join(downloadsFolder(),safeName(name,'Prism colors')+'.ase'),filters:[{name:'Adobe Swatch Exchange',extensions:['ase']}]});
  if(canceled||!filePath)return;await fs.promises.writeFile(filePath,C.ase(list,safeName(name,'Prism')));note(label('Swatches saved.'));}

 // ── Fonts ───────────────────────────────────────────────────────────────────────────────────────────────────────
 async function inspectFonts(t=activeTab()){if(!tabOk(t))return note(label('Open a page first.'));const wc=t.view.webContents;
  await toggle(wc,'fonts',async()=>{let state={x:-1,y:-1};
   const labels=L({title:'Inspect fonts',hint:'Click to keep a font and copy its CSS · Esc to stop',weight:'Weight',size:'Size',line:'Line height',spacing:'Letter spacing',color:'Color',italic:'Italic',saved:'Kept · CSS copied'});
   for(let round=0;round<500&&!wc.isDestroyed();round++){const r=await exec(wc,S.WORLD.fonts,S.script(S.fontInspector,labels,state)).catch(()=>null);
    if(!r||r.stopped||!r.font)return;kit.addFont({...r.font,source:sourceOf(wc)});clipboard.writeText(cssFor(r.font));update();state={x:r.x,y:r.y,saved:true};}});}

 // ── Images ──────────────────────────────────────────────────────────────────────────────────────────────────────
 const fetcher=wc=>{const ses=wc.session,referrer=wc.getURL();return async(u,opt={})=>{try{return await ses.fetch(u,{...opt,headers:{Referer:referrer}});}catch(e){if(opt.signal?.aborted)throw e;return ses.fetch(u,opt);}};};
 function uniqueFolder(base){let dir=base;for(let i=2;fs.existsSync(dir)&&i<200;i++)dir=`${base} ${i}`;return dir;}
 async function allImages(t=activeTab()){if(!tabOk(t))return note(label('Open a page with pictures first.'));const wc=t.view.webContents;
  await toggle(wc,'media',async()=>{
   const labels=L({title:'Images and videos',all:'All',images:'Images',svg:'SVG',videos:'Videos',selectAll:'Select All',selectNone:'Deselect All',save:'Save',saveN:'Save {n}',close:'Close',empty:'No pictures or videos on this page.',stream:'Stream',video:'Video',shareImage:'Share image'});
   const r=await exec(wc,S.WORLD.media,S.script(S.mediaGrid,labels)).catch(()=>null);if(!r?.items?.length||wc.isDestroyed())return;
   await saveMedia(t,r);});}
 async function saveMedia(t,r){const wc=t.view.webContents,get=fetcher(wc),items=r.items.slice(0,300);let host='';try{host=new URL(r.page).hostname.replace(/^www\./,'');}catch{}
  // One picture goes through Downloads as usual; several go together into a folder named after the page.
  if(items.length===1&&items[0].kind!=='svg'){const it=items[0];
   if(it.kind==='video'){if(it.src&&!it.stream)wc.downloadURL(it.src);else o.downloadMedia?.(t);return;}
   const found=await P.best(it,{fetch:get}).catch(()=>null);if(!found)return note(label('Couldn’t save this picture.'));try{wc.downloadURL(found.url,{headers:{Referer:r.page}});}catch{wc.downloadURL(found.url);}return;}
  const folder=uniqueFolder(path.join(downloadsFolder(),safeName(r.title||host,'Images')+(host&&!String(r.title||'').includes(host)?' — '+host:'')));await fs.promises.mkdir(folder,{recursive:true});
  note(label('Saving {n} items…').replace('{n}',items.length));let saved=0,skipped=0;const names=new Set();
  const name=(n,ext)=>{let base=safeName(n,'image'),out=`${base}.${ext}`;for(let i=2;names.has(out.toLowerCase());i++)out=`${base} ${i}.${ext}`;names.add(out.toLowerCase());return path.join(folder,out);};
  const queue=[...items];await Promise.all(Array.from({length:4},async()=>{for(let it=queue.shift();it;it=queue.shift()){try{
   if(it.kind==='svg'){await fs.promises.writeFile(name(it.name,'svg'),String(it.markup||''));saved++;continue;}
   if(it.kind==='video'){if(it.src&&!it.stream){wc.downloadURL(it.src);saved++;}else skipped++;continue;}
   const found=await P.best(it,{fetch:get,keep:true});if(!found?.data){skipped++;continue;}
   const file=name(it.name,found.type==='jpeg'?'jpg':found.type||'png');await fs.promises.writeFile(file,found.data);saved++;
   if(process.platform==='darwin'&&web(found.url))run('xattr',['-wx','com.apple.metadata:kMDItemWhereFroms',require('./send-to-apps.cjs').whereFromsPlist([found.url,r.page]).toString('hex'),file]).catch(()=>{});}
   catch{skipped++;}}}));
  if(saved)shell.showItemInFolder(folder);
  note(skipped?label('Saved {n} to Downloads; {m} couldn’t be saved (streams need Download Video).').replace('{n}',saved).replace('{m}',skipped):label('Saved {n} to Downloads.').replace('{n}',saved));}
 // The biggest version of a right-clicked picture, as bytes.
 async function pictureBytes(wc,params){const url=params.srcURL;const found=await P.best({candidates:[{url,w:0}]},{fetch:fetcher(wc),keep:true}).catch(()=>null);if(!found?.data)throw Error(label('Couldn’t save this picture.'));return found;}
 async function sendImage(t,params,appId){if(!tabOk(t))return;const wc=t.view.webContents;
  try{const found=await pictureBytes(wc,params),app=send.APPS.find(a=>a.id===appId);
   const out=await send.send(appId,{bytes:found.data,type:found.type,url:found.url,page:wc.getURL(),name:params.titleText||params.altText||'',shown:async()=>{const box=await exec(wc,S.WORLD.styles,S.script(S.imageBox,params.x,params.y)).catch(()=>null);return box?wc.capturePage(box):null;}},{folder:downloadsFolder(),window:parent()});
   note(out.message==='paste-in-figma'?label('Copied. Paste it into Figma with ⌘V.'):label('Opening in {app}…').replace('{app}',app.name.replace(/ \(.*$/,'')));}
  catch(e){note(String(e?.message||e).slice(0,160));}}
 async function boardImage(t,params){const b=board();if(!b?.add||!tabOk(t))return;const wc=t.view.webContents;await b.add({kind:'image',url:params.srcURL,pageURL:wc.getURL(),title:params.titleText||params.altText||wc.getTitle(),file:null,width:0,height:0,at:Date.now()},{tab:wc.id}).catch(()=>{});}

 // ── Mockup overlay ──────────────────────────────────────────────────────────────────────────────────────────────
 const mockups=new Map();// tab id → {state, image}
 async function readMockup(file){let bytes=await fs.promises.readFile(file);let type=/\.jpe?g$/i.test(file)?'image/jpeg':/\.webp$/i.test(file)?'image/webp':'image/png';
  const img=nativeImage.createFromBuffer(bytes);if(!img.isEmpty()){const {width}=img.getSize();if(width>3200||bytes.length>24e6){bytes=img.resize({width:Math.min(width,3200)}).toPNG();type='image/png';}}
  return {b64:bytes.toString('base64'),type,name:path.basename(file).replace(/\.[a-z0-9]+$/i,'')};}
 async function mockup(t=activeTab()){if(!tabOk(t))return note(label('Open a page first.'));const wc=t.view.webContents;
  await toggle(wc,'mockup',async()=>{const saved=mockups.get(t.id)||{state:{},image:null};
   const labels=L({drop:'Drop a design here',difference:'Difference',lock:'Lock',grid:'Grid',grid_cols:'Columns',grid_rows:'Baseline',grid_both:'Columns + baseline',rulers:'Rulers',close:'Close',image:'Mockup',choose:'Choose Design…',chooseOther:'Choose another design'});
   for(let round=0;round<50&&!wc.isDestroyed();round++){
    const r=await exec(wc,S.WORLD.mockup,S.script(S.mockupOverlay,labels,{...saved.state,image:saved.image})).catch(()=>null);
    if(!r||r.stopped)return;if(r.state)saved.state=r.state;mockups.set(t.id,saved);
    if(!r.choose)return;
    const {canceled,filePaths}=await dialog.showOpenDialog(parent(),{title:label('Choose a design to lay over the page'),properties:['openFile'],filters:[{name:label('Images'),extensions:['png','jpg','jpeg','webp']}]});
    if(!canceled&&filePaths?.[0]){try{saved.image=await readMockup(filePaths[0]);saved.state={...saved.state,x:0,y:0,scale:undefined};}catch{note(label('Couldn’t open this picture.'));}}}});}

 // ── Device preview ──────────────────────────────────────────────────────────────────────────────────────────────
 let preview=null;
 function devicePreview(t=activeTab()){if(!t?.view||!web(t.view.webContents.getURL()))return note(label('Open a page first.'));
  preview??=require('./device-preview.cjs').createDevicePreview({BrowserWindow,WebContentsView:o.WebContentsView,screen,surfaces,parent,webPreferences:o.webPreferences,configure:o.configure,openTab:o.openTab,dark,language,reduceMotion,glass});
  // Its key again closes it when it is in front; behind another window, the key brings it forward with this tab's page.
  if(preview.focused?.()){preview.close();return;}preview.open(t.view.webContents.getURL(),t.space);}

 // ── Colors & Fonts panel ────────────────────────────────────────────────────────────────────────────────────────
 let panel=null,tab='colors';
 function state(){const snap=kit.snapshot(),b=board();const shown=id=>{try{return require('./shortcut-keys.js').display(shortcut(id),process.platform==='darwin');}catch{return '';}};
  return {dark:dark(),language:language(),reduceMotion:reduceMotion(),keys:{pick:shown('pick-color'),inspect:shown('inspect-fonts')},tab,current,palette,styles,colors:snap.colors,palettes:snap.palettes,fonts:snap.fonts,board:!!b?.add,boards:b?.boards?.()||[]};}
 function update(){if(panel&&!panel.isDestroyed())surfaces.send(panel.webContents,state());}
 kit.onChange(update);
 function place(){const owner=parent();if(!owner||owner.isDestroyed())return {x:80,y:80,width:332,height:600};const b=owner.getContentBounds(),work=screen.getDisplayMatching(b).workArea;
  const height=Math.min(640,b.height-90,work.height-40);return {x:Math.round(b.x+b.width-332-18),y:Math.round(b.y+62),width:332,height:Math.max(360,height)};}
 // The menu item and its key open the panel or, when it is showing, close it.
 function togglePanel(){if(panel&&!panel.isDestroyed()&&panel.isVisible()){panel.close();return;}openPanel();}
 function openPanel(which){if(which)tab=which;if(panel&&!panel.isDestroyed()){update();panel.showInactive();return;}
  const owner=parent();
  panel=new BrowserWindow({...place(),parent:owner||undefined,show:false,frame:false,...require('./window-look.cjs').windowLook(),vibrancy:'popover',visualEffectState:'active',roundedCorners:true,hasShadow:true,resizable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  glass(panel);require('./window-look.cjs').clearCanvas(panel);const wc=panel.webContents;
  surfaces.register(wc,{command:(name,value)=>{const v=value||{};
   if(name==='ready')update();else if(name==='close')panel?.close();else if(name==='tab'&&['colors','fonts'].includes(v)){tab=v;update();}
   else if(name==='pick')pickColor();else if(name==='inspect')inspectFonts();else if(name==='page-palette')pagePalette();
   else if(name==='copy'&&typeof v==='string'&&v.length<4000)clipboard.writeText(v);
   else if(name==='select'&&typeof v.hex==='string')keepColor(v.hex,v.source||current?.source||null);
   else if(name==='save-palette'&&palette){kit.addPalette({colors:palette.colors,from:palette.from,source:palette.source});note(label('Palette kept.'));}
   else if(name==='export'&&Array.isArray(v.colors))exportAse(v.colors,v.name);
   else if(name==='copy-css'&&Array.isArray(v.colors))clipboard.writeText(cssVars(v.colors));
   else if(name==='copy-font'&&v.id){const f=kit.snapshot().fonts.find(x=>x.id===v.id);if(f)clipboard.writeText(cssFor({...f,cssFamily:f.stack||undefined}));}
   else if(name==='remove'&&typeof v.kind==='string'&&typeof v.id==='string')kit.remove(v.kind,v.id);
   else if(name==='board'&&v.item){const b=board();b?.add?.(v.item,v.board?{board:v.board}:{}).then(()=>note(label('Added to the board.')),()=>{});}}});
  wc.on('before-input-event',(e,input)=>{if(input.type==='keyDown'&&input.key==='Escape'){e.preventDefault();panel?.close();}});
  panel.once('ready-to-show',()=>{if(!panel||panel.isDestroyed())return;panel.showInactive();});
  panel.once('closed',()=>{panel=null;});
  panel.loadFile(surfaces.page('design-panel.html')).catch(()=>{});}

 // ── Where they appear ───────────────────────────────────────────────────────────────────────────────────────────
 // Right-click: on a picture, "Send Image To ▸" (only the apps this Mac has) and "Colors from Image"; everywhere
 // else nothing new except one "Design Tools ▸" row near the end.
 function pageMenu(t,params){const out={image:[],tools:null};const image=params?.mediaType==='image'&&(web(params.srcURL)||/^data:image\//.test(params.srcURL||''));
  if(image){const apps=send.available();
   if(apps.length)out.image.push({label:'Send Image To',submenu:apps.map(a=>({label:a.name,raw:true,click:()=>sendImage(t,params,a.id)}))});
   out.image.push({label:'Colors from Image',click:()=>imagePalette(t,params)});}
  out.tools={label:'Design Tools',submenu:[
   {label:'Pick Color',...key('pick-color'),registerAccelerator:false,click:()=>pickColor(t)},
   {label:'Inspect Fonts',...key('inspect-fonts'),registerAccelerator:false,click:()=>inspectFonts(t)},
   {label:'Colors from This Page',click:()=>pagePalette(t)},{type:'separator'},
   {label:'All Images on This Page…',...key('all-images'),registerAccelerator:false,click:()=>allImages(t)},
   {label:'Mockup Overlay',click:()=>mockup(t)},{label:'Device Preview',click:()=>devicePreview(t)},{type:'separator'},
   {label:'Colors & Fonts…',click:()=>openPanel()}]};
  return out;}
 // The application menu: View → Design Tools.
 function appMenu(){return {label:'Design Tools',submenu:[
  {label:'Pick Color',...key('pick-color'),click:()=>pickColor()},{label:'Inspect Fonts',...key('inspect-fonts'),click:()=>inspectFonts()},
  {label:'Colors from This Page',click:()=>pagePalette()},{type:'separator'},{label:'All Images on This Page…',...key('all-images'),click:()=>allImages()},
  {label:'Mockup Overlay',...key('mockup'),click:()=>mockup()},{label:'Device Preview',...key('device-preview'),click:()=>devicePreview()},{type:'separator'},{label:'Colors & Fonts…',...key('design-kit'),click:()=>togglePanel()}]};}
 // Beam rows: [id, title, icon, keywords (English + Turkish), run]. Only when a page is open, except the panel.
 function beamActions(page){return [
  ...(page?[['pick-color','Pick a color on this page','brush','color color eyedropper picker hex rgb oklch renk seçici damlalık',()=>pickColor()],
   ['inspect-fonts','Inspect fonts','edit','font typeface typography what font line height yazı tipi font bul',()=>inspectFonts()],
   ['page-palette','Colors from this page','brush','palette swatches colors css tokens ase renk paleti',()=>pagePalette()],
   ['all-images','All images on this page','image','images pictures photos svg videos grab download all gallery tüm görseller resimler indir',()=>allImages()],
   ['mockup','Mockup overlay','sidebar','overlay design compare pixel perfect ruler grid guide maket karşılaştır cetvel ızgara',()=>mockup()],
   ['device-preview','Device preview','display','responsive mobile iphone ipad tablet desktop sizes cihaz önizleme mobil',()=>devicePreview()]]:[]),
  ['design-kit','Colors & fonts','brush','saved colors fonts swatches design kit kaydedilen renkler fontlar',()=>openPanel()]];}
 setTimeout(()=>send.refresh(),15000).unref?.();
 return {pickColor,inspectFonts,pagePalette,imagePalette,allImages,sendImage,boardImage,mockup,devicePreview,openPanel,pageMenu,appMenu,beamActions,kit,flush:()=>kit.flush(),
  closeAll(){preview?.closeAll?.();if(panel&&!panel.isDestroyed())panel.destroy();}};
}
module.exports={createDesignTools,cssFor,cssVars};
