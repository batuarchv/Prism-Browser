// Beam's glass on the Mac, measured and photographed (PRISM_TEST_FLOW=beam-glass-flow.cjs). A test copy of Prism on a
// temporary profile; about ten minutes of test windows that float above other apps for all of it (step 4 alone: under
// a minute), then Prism closes by itself.
//  1. THROUGH. What the glass makes of a page: Beam's glass alone (its page emptied) over pages of nine greys, black
//     to white, in dark and in light mode, for regular and for clear glass. This is the table src/beam-glass.cjs holds.
//  2. Pictures. Beam with results over a white page, a black page, a page of stripes and real sites, in dark and in
//     light: "-was" with the full wash it wore before 2027-01-02, "-now" with the wash the page asks for. With each
//     picture: the grey of Beam's glass where no text is, and the contrast of its text on that. Over the busy pages
//     also with Apple's clear glass ("-clear") and without the clip of Beam's window ("-bare").
//  3. How long one look at the page behind Beam takes.
//     The regular glass is also measured without the rounded clip of Beam's window and with another app in front,
//     to learn what changes it (on 2026-12-26 the same glass let far more of the page through than on 2027-01-02).
//     What step 1 measures is put to use at once: the pictures of step 2 are made with that table.
//  4. Spotlight over the page of stripes in the Mac's own appearance, the reference Beam is held to: opened by this
//     run and photographed, then closed by bringing Prism to the front again. PRISM_BEAM_NO_SPOTLIGHT=1 leaves it
//     out; PRISM_BEAM_SPOTLIGHT=<seconds> also holds the page that long for a person to open Spotlight (⌘Space).
// PRISM_BEAM_GLASS_OUT   folder for the pictures and report.json (default ~/Downloads/beam-glass)
// PRISM_BEAM_GLASS_SITES the real sites, comma separated (default apple.com and leica-camera.com; "none" for none)
// PRISM_BEAM_GLASS_ONLY  through, pictures, look or spotlight, comma separated (default: all that apply)
// PRISM_BEAM_GLASS_KEEP  1: the pictures use the table the kit came with, not the one measured in this run
// PRISM_BEAM_GLASS_PRETEND 1: off the Mac, walk through the Mac's steps all the same (no glass, no real pictures)
// On the Mac it needs Screen Recording for the app that runs it (Terminal); without it the report says so. Elsewhere
// (PRISM_TEST_BEAM_GLASS=1) there is no glass to measure: the pictures are Beam's own page and only the steps are tried.
// Prints BEAM_GLASS {...}. Exit 0 when everything asked for worked.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,commandBar,makeTab,selectTab,action,library})=>{
 const {nativeImage,nativeTheme,systemPreferences,screen}=require('electron'),REAL=process.platform==='darwin',MAC=REAL||!!process.env.PRISM_BEAM_GLASS_PRETEND,B=require('../src/beam-behind.cjs'),G=require('../src/beam-glass.cjs');
 const out=path.resolve(process.env.PRISM_BEAM_GLASS_OUT||path.join(os.homedir(),'Downloads','beam-glass'));fs.mkdirSync(out,{recursive:true});
 // Nothing written down names the person's home folder.
 const HOME=os.homedir(),tidy=s=>HOME&&HOME.length>1?String(s).split(HOME).join('~'):String(s);
 const only=(process.env.PRISM_BEAM_GLASS_ONLY||'').split(/[\s,]+/).filter(Boolean),wanted=part=>!only.length||only.includes(part);
 const report={made:new Date().toISOString(),platform:process.platform,system:os.release(),electron:process.versions.electron,screenAccess:REAL?systemPreferences.getMediaAccessStatus?.('screen'):'',
  reduceTransparency:!!nativeTheme.prefersReducedTransparency,systemDark:nativeTheme.shouldUseDarkColors,glass:null,through:{},pictures:{},look:null,spotlight:null,notes:[]};
 let finished=false;const done=code=>{if(finished)return;finished=true;try{fs.writeFileSync(path.join(out,'report.json'),tidy(JSON.stringify(report,null,1)));}catch{}console.log('BEAM_GLASS '+tidy(JSON.stringify(report)));app.exit(code);};
 // The Mac took 300 s for step 1 alone on 2027-01-02 (each picture of the screen took seconds), so the limit is wide.
 const limit=setTimeout(()=>{report.error='gave up after 25 minutes';done(2);},25*60*1000);limit.unref?.();
 const set=(key,value)=>action('set-setting',{key,value}).catch(e=>report.notes.push('setting '+key+': '+e.message));
 const beam=()=>commandBar().window?.();
 const front=w=>{if(MAC&&w&&!w.isDestroyed())try{w.setAlwaysOnTop(true,'pop-up-menu');w.moveTop();}catch{}};
 // The real pointer out of the way, at the top of the screen.
 const park=()=>{if(!REAL)return;try{cp.execFileSync('/usr/bin/osascript',['-l','JavaScript','-e',"ObjC.import('CoreGraphics');$.CGWarpMouseCursorPosition({x:"+Math.round(screen.getPrimaryDisplay().bounds.width/2)+",y:2});'ok'"],{timeout:8000});}catch{}};
 // One picture of a rectangle of the screen (points). Off the Mac: Beam's own page.
 async function grab(rect,name){const file=path.join(out,name+'.png');try{fs.unlinkSync(file);}catch{}
  if(REAL){cp.execFileSync('/bin/sleep',['0.12']);cp.execFileSync('/usr/sbin/screencapture',['-x','-R'+[rect.x,rect.y,rect.width,rect.height].map(Math.round).join(','),file],{timeout:20000});}
  else{const shot=await Promise.race([beam().webContents.capturePage().catch(()=>null),wait(1500).then(()=>null)]);fs.writeFileSync(file,(shot&&!shot.isEmpty()?shot:nativeImage.createFromBitmap(Buffer.alloc(16*16*4,40),{width:16,height:16})).toPNG());}
  return file;}
 const open=file=>B.pixels(nativeImage.createFromPath(file));
 // The mean grey of a part of a picture: x, y, width, height as shares of the picture.
 function mean(p,x,y,w,h){if(!p)return null;const x0=Math.floor(p.width*x),x1=Math.ceil(p.width*(x+w)),y0=Math.floor(p.height*y),y1=Math.ceil(p.height*(y+h));let sum=0,n=0;
  for(let yy=y0;yy<y1;yy+=2)for(let xx=x0;xx<x1;xx+=2){const i=(yy*p.width+xx)*4;sum+=B.grey(p.bitmap[i+2],p.bitmap[i+1],p.bitmap[i]);n++;}return n?Math.round(sum/n*10)/10:null;}
 const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},ratio=(a,b)=>{const x=lin(a),y=lin(b);return Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*100)/100;};
 // Beam's text colours (surface.css --ink, beam.css --muted), as greys.
 const TEXT={dark:{ink:245.7,muted:208.7},light:{ink:29.7,muted:66.7}};
 const carry=file=>{if(!REAL||process.env.PRISM_BEAM_GLASS_PNG)return path.basename(file);const jpg=file.replace(/\.png$/,'.jpg');try{cp.execFileSync('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions','90',file,'--out',jpg],{stdio:'ignore',timeout:30000});fs.unlinkSync(file);return path.basename(jpg);}catch{return path.basename(file);}};
 try{
  try{await Promise.race([win.webContents.executeJavaScript('typeof finishSetup==="function"&&(finishSetup(),1)'),wait(3000)]);}catch{}
  for(const [k,v] of [['language','en'],['tips',false],['tourDone',true],['searchSuggestions',false],['reduceMotion',false],['liquidGlass',.5],['sleepMinutes',120],['maxAwakeTabs',16]])await set(k,v);
  // Pages of this Mac's own making (tabs do not open file: addresses), and a little history so Beam has rows to show.
  const STRIPES=['#000000','#ffffff','#404040','#bfbfbf','#ff2d55','#ffcc00','#34c759','#007aff'];
  const bodies={grey:'background:#000">',white:'background:#fff">',black:'background:#000">',stripes:'display:flex">'+[...STRIPES,...STRIPES].map(c=>`<div style="flex:1;background:${c}"></div>`).join('')};
  const server=require('node:http').createServer((q,r)=>{const name=q.url.slice(1);r.writeHead(bodies[name]?200:404,{'content-type':'text/html; charset=utf-8'});r.end(bodies[name]?'<!doctype html><title>'+name+'</title><body style="margin:0;height:100vh;overflow:hidden;'+bodies[name]:'');});
  await new Promise(ready=>server.listen(0,'127.0.0.1',ready));const local=name=>'http://127.0.0.1:'+server.address().port+'/'+name;
  const now=Date.now(),lib=library();lib.history.unshift({url:'https://www.apple.com/mac/',title:'Mac - Apple',visitedAt:now-36e5,visits:6},{url:'https://www.apple.com/macbook-air/',title:'MacBook Air - Apple',visitedAt:now-5*36e5,visits:3},
   {url:'https://support.apple.com/mac',title:'Mac - Official Apple Support',visitedAt:now-30*36e5,visits:2},{url:'https://en.wikipedia.org/wiki/Macaron',title:'Macaron - Wikipedia',visitedAt:now-50*36e5,visits:2});
  // The window: a known size in the middle of the screen, above other apps.
  const area=screen.getPrimaryDisplay().workArea,W=Math.min(1440,area.width-40),H=Math.min(900,area.height-40);win.setBounds({x:area.x+Math.round((area.width-W)/2),y:area.y+Math.round((area.height-H)/2),width:W,height:H});
  if(MAC){try{app.focus({steal:true});}catch{}win.setAlwaysOnTop(true,'floating');}win.show();win.focus();await wait(500);
  const views=()=>win.contentView.children.map(v=>v.webContents).filter(w=>w&&!w.isDestroyed());
  async function tab(url,settle=900){const t=makeTab(url,true),host=url.replace(/^https?:\/\//,'').split('/')[0];for(let i=0;i<120;i++){const w=views().find(w=>w.getURL().includes(host));if(w&&!w.isLoading())break;await wait(100);}await wait(settle);return t;}
  const pageOf=part=>views().find(w=>w.getURL().includes(part));
  async function theme(mode){await set('theme',mode);await wait(900);}
  async function openBeam(text){if(commandBar().visible())commandBar().hide();await wait(250);win.focus();await commandBar().open();await wait(350);const b=beam();front(b);
   if(text){await b.webContents.executeJavaScript(`(()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(text)};i.dispatchEvent(new Event('input'));return 1})()`);await wait(900);}park();return b;}
  const washOf=b=>b.webContents.executeJavaScript(`Number(getComputedStyle(document.getElementById('beam-veil'),'::before').opacity)`);
  report.glass=commandBar().glassResult?.()??null;
  const began=Date.now(),step=text=>console.log('BEAM_GLASS_STEP '+Math.round((Date.now()-began)/1000)+'s '+text);
  // Whether this test copy is the app in front: every measure says which it was, because the glass of an app that is
  // not in front may look different. wake() brings it to the front, rest() sends Terminal there (the app this run was
  // started from, so its window is on this desktop and nothing else moves).
  const active=()=>{try{return typeof app.isActive==='function'?app.isActive():null;}catch{return null;}};
  const jxa=code=>{try{cp.execFileSync('/usr/bin/osascript',['-l','JavaScript','-e',code],{timeout:8000,stdio:'ignore'});return true;}catch{return false;}};
  async function wake(w){if(!MAC)return null;const target=()=>w&&!w.isDestroyed()&&w.isVisible()?w:win;try{app.focus({steal:true});}catch{}try{target().focus();}catch{}await wait(400);
   if(active()===false){jxa("ObjC.import('AppKit');$.NSRunningApplication.runningApplicationWithProcessIdentifier("+process.pid+").activateWithOptions(3);'ok'");await wait(500);try{target().focus();}catch{}await wait(300);}return active();}
  async function rest(){if(!MAC)return null;try{cp.execFileSync('/usr/bin/open',['-a','Terminal'],{timeout:8000,stdio:'ignore'});}catch(e){report.notes.push('Terminal did not come to the front: '+String(e&&e.message||e).slice(0,120));}await wait(1000);return active();}
  const state=(b,more={})=>({active:active(),focused:!!b&&!b.isDestroyed()&&b.isFocused(),shown:!!b&&!b.isDestroyed()&&b.isVisible(),...more});
  if(MAC){const read=args=>{try{return cp.execFileSync(args[0],args.slice(1),{timeout:8000,stdio:['ignore','pipe','ignore']}).toString().trim();}catch{return null;}};
   report.mac={version:read(['/usr/bin/sw_vers','-productVersion']),glassSetting:read(['/usr/bin/defaults','read','-g','NSGlassDiffusionSetting'])??'not set',lowPower:/lowpowermode\s+1/.test(read(['/usr/bin/pmset','-g'])||''),
    battery:(()=>{try{return require('electron').powerMonitor.isOnBatteryPower();}catch{return null;}})(),increaseContrast:!!nativeTheme.shouldUseHighContrastColors,inFrontAtStart:active()};}
  const native=(()=>{try{return require('../src/native/glass.node');}catch{return null;}})(),RADIUS=require('../src/command-bar.cjs').RADIUS;
  // The rounded clip of Beam's window (glass.mm clip, since 0.70.2) on and off.
  const clip=(b,on)=>{try{return !!native?.clip?.(b.getNativeWindowHandle(),on?RADIUS:0);}catch{return false;}};
  const HIDE='html,body,body *{background:transparent!important;box-shadow:none!important}body>*{visibility:hidden!important}#beam-veil::before,#beam-veil::after{display:none!important}';
  const NINE=[0,32,64,96,128,160,192,224,255],FIVE=[0,64,128,192,255];

  // ---- 1. What the glass makes of a page.
  if(MAC&&wanted('through')){const grey=await tab(local('grey'));report.states={};report.other={};
   async function line(b,greys,name,keep){const made=[];for(const g of greys){await pageOf('/grey').executeJavaScript(`document.body.style.background='rgb(${g},${g},${g})';1`);await wait(700);front(b);
     const file=await grab(b.getBounds(),`${name}-${String(g).padStart(3,'0')}`),v=mean(open(file),.3,.3,.4,.4);made.push([g,v]);if(keep.includes(g))carry(file);else try{fs.unlinkSync(file);}catch{}}return made;}
   for(const mode of ['dark','light']){await theme(mode);
    for(const [style,amount] of [['regular',.5],['clear',0]]){await set('liquidGlass',amount);await wait(400);selectTab(grey.id);await wait(300);const key=`${style}-${mode}`,states={};step('glass '+key);
     const b=await openBeam('mac'),hidden=await b.webContents.insertCSS(HIDE);await wait(300);await wake(b);front(b);await wait(200);
     // As Beam is used: its app in front, its window clipped round.
     states.front=state(b,{clip:true});(report.through[style]||={})[mode]=await line(b,NINE,`through-${key}`,[0,128,255]);report.glass=commandBar().glassResult?.()??report.glass;
     // The same glass in other states, to learn what changes it: without the clip, and in an app that is not in front.
     if(style==='regular'){const more={};
      try{const off=clip(b,false);await wait(350);states.bare=state(b,{clip:!off});more.bare=await line(b,FIVE,`through-${key}-bare`,[255]);
       await rest();try{b.showInactive();}catch{}front(b);await wait(500);states.backBare=state(b,{clip:!off});more.backBare=await line(b,FIVE,`through-${key}-back-bare`,[255]);
       clip(b,true);await wait(350);states.back=state(b,{clip:true});more.back=await line(b,FIVE,`through-${key}-back`,[255]);
      }catch(e){report.notes.push(`other states, ${key}: `+String(e&&e.message||e));}
      clip(b,true);report.other[key]=more;}
     report.states[key]=states;try{await b.webContents.removeInsertedCSS(hidden);}catch{}try{b.hide();}catch{}commandBar().hide();await wake();await wait(300);}}
   await set('liquidGlass',.5);await wait(300);}
  // What was measured is what the pictures below are made with: the table goes into beam-glass.cjs as it runs here, so
  // Beam wears the wash the real glass asks for (PRISM_BEAM_GLASS_KEEP=1 keeps the table the kit came with).
  const whole=t=>Array.isArray(t)&&t.length>=5&&t.every(([g,v])=>Number.isFinite(g)&&Number.isFinite(v));
  const use=(style,mode,table)=>{if(!whole(table))return false;G.THROUGH[style][mode]=table.map(([g,v])=>[g,v]);return true;};
  report.table='the kit\'s';const kit=JSON.parse(JSON.stringify(G.THROUGH));
  if(MAC&&!process.env.PRISM_BEAM_GLASS_KEEP&&report.through.regular){let n=0;for(const style of ['regular','clear'])for(const mode of ['dark','light'])if(use(style,mode,report.through[style]?.[mode]))n++;report.table=n===4?'measured in this run':n?'partly measured in this run':report.table;}

  // ---- 2. Pictures: before and now, over plain pages, stripes and real sites.
  if(wanted('pictures')){const sites=(process.env.PRISM_BEAM_GLASS_SITES??'https://www.apple.com/,https://www.leica-camera.com/').split(',').map(s=>s.trim()).filter(s=>/^https:/.test(s)),pages=[['white',local('white')],['black',local('black')],['stripes',local('stripes')],...sites.map(s=>[s.replace(/^https:\/\/(www\.)?/,'').split('/')[0].split('.')[0],s])],tabs={};
   for(const [name,url] of pages){try{tabs[name]=await tab(url,/^http:\/\/127/.test(url)?700:4500);}catch(e){report.notes.push(name+' did not open: '+e.message);}}
   // One page in one mode: Beam opened twice (the first opening measures the page, the second is how Beam opens over
   // a page it knows), photographed with the wash the page asks for and, where asked, with the full wash of before.
   async function picture(name,mode,tag,takes){step('picture '+name+'-'+mode+tag);selectTab(tabs[name].id);await wait(700);await wake();
    let b=await openBeam('');commandBar().hide();await wait(200);b=await openBeam('mac');await wait(500);
    const now=await washOf(b),rect=win.getBounds(),box=b.getBounds(),key=`${name}-${mode}${tag}`,entry={wash:Math.round(now*100)/100,...state(b)};
    // Where no text is: the right end of the field.
    const bare=p=>mean(p,(box.x-rect.x+box.width*.72)/rect.width,(box.y-rect.y+14)/rect.height,box.width*.22/rect.width,28/rect.height);
    for(const take of takes){if(take==='was'){await b.webContents.executeJavaScript(`(()=>{const v=document.getElementById('beam-veil');v.classList.add('still');document.documentElement.style.removeProperty('--b-wash-a');document.documentElement.style.removeProperty('--b-light-most');return 1})()`);await wait(300);}
     front(b);const file=await grab(REAL?rect:box,`beam-${key}-${take}`),p=open(file),bg=REAL?bare(p):null;entry[take]={file:carry(file),glass:bg,...(bg==null?{}:{title:ratio(TEXT[mode].ink,bg),greyText:ratio(TEXT[mode].muted,bg)})};}
    report.pictures[key]=entry;commandBar().hide();await wait(250);}
   for(const mode of ['dark','light']){await theme(mode);for(const [name] of pages)if(tabs[name])await picture(name,mode,'',['now','was']);}
   // The same over the busy pages with Apple's clear glass (the Liquid Glass slider in Settings all the way down).
   if(MAC){const busy=pages.map(p=>p[0]).filter(n=>tabs[n]&&n!=='white'&&n!=='black');
    try{await set('liquidGlass',0);await wait(500);for(const mode of ['dark','light']){await theme(mode);for(const name of busy)await picture(name,mode,'-clear',['now']);}}catch(e){report.notes.push('clear pictures: '+String(e&&e.message||e));}
    await set('liquidGlass',.5);await wait(500);
    // And without the clip of Beam's window, with the table measured for that.
    const bareTables=['dark','light'].map(mode=>report.other?.[`regular-${mode}`]?.bare);
    if(!process.env.PRISM_BEAM_GLASS_KEEP&&bareTables.every(whole)){const held={dark:G.THROUGH.regular.dark,light:G.THROUGH.regular.light};
     try{use('regular','dark',bareTables[0]);use('regular','light',bareTables[1]);
      for(const mode of ['dark','light']){await theme(mode);selectTab(tabs[busy[0]].id);await wait(400);const first=await openBeam('');clip(first,false);commandBar().hide();await wait(200);for(const name of busy)await picture(name,mode,'-bare',['now']);}
     }catch(e){report.notes.push('pictures without the clip: '+String(e&&e.message||e));}
     G.THROUGH.regular.dark=held.dark;G.THROUGH.regular.light=held.light;const b=beam();if(b)clip(b,true);}}}

  // ---- 3. How long one look takes (the first, and then the median of eight).
  if(wanted('look')){step('look');await theme('dark');const any=await tab(local('stripes'),600);selectTab(any.id);await wait(500);const b=await openBeam(''),box=b.getBounds(),rect={...box,height:446},sight=B.createBehind({window:()=>win}),times=[];let seen=null;
   for(let i=0;i<9;i++){const t=process.hrtime.bigint();seen=await sight.see(rect).look();times.push(Number(process.hrtime.bigint()-t)/1e6);await wait(120);}
   const later=times.slice(1).sort((a,z)=>a-z);report.look={firstMs:Math.round(times[0]*10)/10,medianMs:Math.round(later[4]*10)/10,slowestMs:Math.round(later.at(-1)*10)/10,seen};commandBar().hide();await wait(200);}

  // ---- 4. Spotlight over the same stripes: the reference Beam is held to. Opened here (no key has to be pressed) and,
  // with PRISM_BEAM_SPOTLIGHT=<seconds>, held for a person to open it (⌘Space).
  const hold=Number(process.env.PRISM_BEAM_SPOTLIGHT)||0;
  if(MAC&&wanted('spotlight')&&(hold>0||!process.env.PRISM_BEAM_NO_SPOTLIGHT)){step('spotlight');await theme('system');const t=await tab(local('stripes'),600);selectTab(t.id);await wait(600);await wake();
   const b=await openBeam('mac');await wait(400);const rect=win.getBounds(),mine=carry(await grab(rect,'spotlight-beam'));commandBar().hide();await wait(300);
   report.spotlight={beam:mine,files:[],systemDark:nativeTheme.shouldUseDarkColors};
   if(!process.env.PRISM_BEAM_NO_SPOTLIGHT){let opened=true;try{cp.execFileSync('/usr/bin/open',['-b','com.apple.Spotlight'],{timeout:8000,stdio:'ignore'});}catch(e){opened=false;report.notes.push('Spotlight did not open by itself: '+String(e&&e.message||e).slice(0,120));}
    if(opened){await wait(1600);const own=[];for(let i=0;i<3;i++){own.push(carry(await grab(rect,'spotlight-own-'+(i+1))));await wait(600);}report.spotlight.own=own;report.spotlight.inFrontMeanwhile=active();
     // Prism comes to the front again, which closes Spotlight; the last picture shows whether it did.
     await wake();await wait(700);report.spotlight.after=carry(await grab(rect,'spotlight-own-after'));}}
   if(hold>0){console.log('BEAM_GLASS_SPOTLIGHT open Spotlight now (⌘Space), '+hold+' seconds');
    for(let i=0;i<Math.min(40,hold);i++){await wait(1000);report.spotlight.files.push(carry(await grab(rect,'spotlight-'+String(i+1).padStart(2,'0'))));}}}
  report.kitTable=kit;
  try{server.close();}catch{}
  const lacking=MAC&&wanted('through')&&!Object.keys(report.through).length;done(lacking?1:0);
 }catch(error){report.error=String(error&&error.stack||error).slice(0,600);console.error(error);done(1);}};
