// Beam's glass on the Mac, measured and photographed (PRISM_TEST_FLOW=beam-glass-flow.cjs). A test copy of Prism on a
// temporary profile; about two minutes of test windows that float above other apps, then Prism closes by itself.
//  1. THROUGH. What the glass makes of a page: Beam's glass alone (its page emptied) over pages of nine greys, black
//     to white, in dark and in light mode, for regular and for clear glass. This is the table src/beam-glass.cjs holds.
//  2. Pictures. Beam with results over a white page, a black page, a page of stripes and real sites, in dark and in
//     light: "-was" with the full wash it wore before 2027-01-02, "-now" with the wash the page asks for. With each
//     picture: the grey of Beam's glass where no text is, and the contrast of its text on that.
//  3. How long one look at the page behind Beam takes.
//  4. PRISM_BEAM_SPOTLIGHT=<seconds>: holds the page of stripes for that long in the Mac's own appearance and
//     photographs it every second, for a person to open Spotlight over it (⌘Space): the reference Beam is held to.
// PRISM_BEAM_GLASS_OUT   folder for the pictures and report.json (default ~/Downloads/beam-glass)
// PRISM_BEAM_GLASS_SITES the real sites, comma separated (default apple.com and leica-camera.com; "none" for none)
// PRISM_BEAM_GLASS_ONLY  through, pictures, look or spotlight, comma separated (default: all that apply)
// On the Mac it needs Screen Recording for the app that runs it (Terminal); without it the report says so. Elsewhere
// (PRISM_TEST_BEAM_GLASS=1) there is no glass to measure: the pictures are Beam's own page and only the steps are tried.
// Prints BEAM_GLASS {...}. Exit 0 when everything asked for worked.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,commandBar,makeTab,selectTab,action,library})=>{
 const {nativeImage,nativeTheme,systemPreferences,screen}=require('electron'),MAC=process.platform==='darwin',B=require('../src/beam-behind.cjs'),G=require('../src/beam-glass.cjs');
 const out=path.resolve(process.env.PRISM_BEAM_GLASS_OUT||path.join(os.homedir(),'Downloads','beam-glass'));fs.mkdirSync(out,{recursive:true});
 // Nothing written down names the person's home folder.
 const HOME=os.homedir(),tidy=s=>HOME&&HOME.length>1?String(s).split(HOME).join('~'):String(s);
 const only=(process.env.PRISM_BEAM_GLASS_ONLY||'').split(/[\s,]+/).filter(Boolean),wanted=part=>!only.length||only.includes(part);
 const report={made:new Date().toISOString(),platform:process.platform,system:os.release(),electron:process.versions.electron,screenAccess:MAC?systemPreferences.getMediaAccessStatus?.('screen'):'',
  reduceTransparency:!!nativeTheme.prefersReducedTransparency,systemDark:nativeTheme.shouldUseDarkColors,glass:null,through:{},pictures:{},look:null,spotlight:null,notes:[]};
 let finished=false;const done=code=>{if(finished)return;finished=true;try{fs.writeFileSync(path.join(out,'report.json'),tidy(JSON.stringify(report,null,1)));}catch{}console.log('BEAM_GLASS '+tidy(JSON.stringify(report)));app.exit(code);};
 const limit=setTimeout(()=>{report.error='gave up after 8 minutes';done(2);},8*60*1000);limit.unref?.();
 const set=(key,value)=>action('set-setting',{key,value}).catch(e=>report.notes.push('setting '+key+': '+e.message));
 const beam=()=>commandBar().window?.();
 const front=w=>{if(MAC&&w&&!w.isDestroyed())try{w.setAlwaysOnTop(true,'pop-up-menu');w.moveTop();}catch{}};
 // The real pointer out of the way, at the top of the screen.
 const park=()=>{if(!MAC)return;try{cp.execFileSync('/usr/bin/osascript',['-l','JavaScript','-e',"ObjC.import('CoreGraphics');$.CGWarpMouseCursorPosition({x:"+Math.round(screen.getPrimaryDisplay().bounds.width/2)+",y:2});'ok'"],{timeout:8000});}catch{}};
 // One picture of a rectangle of the screen (points). Off the Mac: Beam's own page.
 async function grab(rect,name){const file=path.join(out,name+'.png');try{fs.unlinkSync(file);}catch{}
  if(MAC){cp.execFileSync('/bin/sleep',['0.12']);cp.execFileSync('/usr/sbin/screencapture',['-x','-R'+[rect.x,rect.y,rect.width,rect.height].map(Math.round).join(','),file],{timeout:20000});}
  else fs.writeFileSync(file,(await beam().webContents.capturePage()).toPNG());
  return file;}
 const open=file=>B.pixels(nativeImage.createFromPath(file));
 // The mean grey of a part of a picture: x, y, width, height as shares of the picture.
 function mean(p,x,y,w,h){if(!p)return null;const x0=Math.floor(p.width*x),x1=Math.ceil(p.width*(x+w)),y0=Math.floor(p.height*y),y1=Math.ceil(p.height*(y+h));let sum=0,n=0;
  for(let yy=y0;yy<y1;yy+=2)for(let xx=x0;xx<x1;xx+=2){const i=(yy*p.width+xx)*4;sum+=B.grey(p.bitmap[i+2],p.bitmap[i+1],p.bitmap[i]);n++;}return n?Math.round(sum/n*10)/10:null;}
 const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},ratio=(a,b)=>{const x=lin(a),y=lin(b);return Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*100)/100;};
 // Beam's text colours (surface.css --ink, beam.css --muted), as greys.
 const TEXT={dark:{ink:245.7,muted:208.7},light:{ink:29.7,muted:66.7}};
 const carry=file=>{if(!MAC||process.env.PRISM_BEAM_GLASS_PNG)return path.basename(file);const jpg=file.replace(/\.png$/,'.jpg');try{cp.execFileSync('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions','90',file,'--out',jpg],{stdio:'ignore',timeout:30000});fs.unlinkSync(file);return path.basename(jpg);}catch{return path.basename(file);}};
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

  // ---- 1. What the glass makes of a page.
  if(MAC&&wanted('through')){const grey=await tab(local('grey'));
   for(const mode of ['dark','light']){await theme(mode);
    for(const [style,amount] of [['regular',.5],['clear',0]]){await set('liquidGlass',amount);await wait(400);selectTab(grey.id);await wait(300);
     const b=await openBeam('mac'),hide=await b.webContents.insertCSS('html,body,body *{background:transparent!important;box-shadow:none!important}body>*{visibility:hidden!important}#beam-veil::before,#beam-veil::after{display:none!important}');await wait(300);
     const line=[];for(const g of [0,32,64,96,128,160,192,224,255]){await pageOf('/grey').executeJavaScript(`document.body.style.background='rgb(${g},${g},${g})';1`);await wait(700);front(b);
      const file=await grab(b.getBounds(),`through-${style}-${mode}-${String(g).padStart(3,'0')}`),v=mean(open(file),.3,.3,.4,.4);line.push([g,v]);if(g!==0&&g!==255&&g!==128)try{fs.unlinkSync(file);}catch{}else carry(file);}
     (report.through[style]||={})[mode]=line;report.glass=commandBar().glassResult?.()??report.glass;await b.webContents.removeInsertedCSS(hide);commandBar().hide();await wait(300);}}
   await set('liquidGlass',.5);await wait(300);}

  // ---- 2. Pictures: before and now, over plain pages, stripes and real sites.
  if(wanted('pictures')){const sites=(process.env.PRISM_BEAM_GLASS_SITES??'https://www.apple.com/,https://www.leica-camera.com/').split(',').map(s=>s.trim()).filter(s=>/^https:/.test(s)),pages=[['white',local('white')],['black',local('black')],['stripes',local('stripes')],...sites.map(s=>[s.replace(/^https:\/\/(www\.)?/,'').split('/')[0].split('.')[0],s])],tabs={};
   for(const [name,url] of pages){try{tabs[name]=await tab(url,/^http:\/\/127/.test(url)?700:4500);}catch(e){report.notes.push(name+' did not open: '+e.message);}}
   for(const mode of ['dark','light']){await theme(mode);
    for(const [name] of pages){if(!tabs[name])continue;selectTab(tabs[name].id);await wait(700);
     // Twice: the first opening over a page measures it, the second shows how Beam opens over a page it knows.
     let b=await openBeam('');commandBar().hide();await wait(200);b=await openBeam('mac');await wait(500);
     const now=await washOf(b),rect=win.getBounds(),box=b.getBounds(),key=`${name}-${mode}`,entry={wash:Math.round(now*100)/100};
     // Where no text is: the right end of the field.
     const bare=p=>mean(p,(box.x-rect.x+box.width*.72)/rect.width,(box.y-rect.y+14)/rect.height,box.width*.22/rect.width,28/rect.height);
     for(const take of ['now','was']){if(take==='was'){await b.webContents.executeJavaScript(`(()=>{const v=document.getElementById('beam-veil');v.classList.add('still');document.documentElement.style.removeProperty('--b-wash-a');return 1})()`);await wait(300);}
      front(b);const file=await grab(MAC?rect:box,`beam-${key}-${take}`),p=open(file),bg=MAC?bare(p):null;entry[take]={file:carry(file),glass:bg,...(bg==null?{}:{title:ratio(TEXT[mode].ink,bg),greyText:ratio(TEXT[mode].muted,bg)})};}
     report.pictures[key]=entry;commandBar().hide();await wait(250);}}}

  // ---- 3. How long one look takes (the first, and then the median of eight).
  if(wanted('look')){await theme('dark');const any=await tab(local('stripes'),600);selectTab(any.id);await wait(500);const b=await openBeam(''),box=b.getBounds(),rect={...box,height:446},sight=B.createBehind({window:()=>win}),times=[];let seen=null;
   for(let i=0;i<9;i++){const t=process.hrtime.bigint();seen=await sight.see(rect).look();times.push(Number(process.hrtime.bigint()-t)/1e6);await wait(120);}
   const rest=times.slice(1).sort((a,z)=>a-z);report.look={firstMs:Math.round(times[0]*10)/10,medianMs:Math.round(rest[4]*10)/10,slowestMs:Math.round(rest.at(-1)*10)/10,seen};commandBar().hide();await wait(200);}

  // ---- 4. Spotlight over the same stripes, for a person to open.
  const hold=Number(process.env.PRISM_BEAM_SPOTLIGHT)||0;
  if(MAC&&hold>0&&wanted('spotlight')){await theme('system');const t=await tab(local('stripes'),600);selectTab(t.id);await wait(600);
   const b=await openBeam('mac');await wait(400);const rect=win.getBounds(),mine=carry(await grab(rect,'spotlight-beam'));commandBar().hide();await wait(300);
   console.log('BEAM_GLASS_SPOTLIGHT open Spotlight now (⌘Space), '+hold+' seconds');const files=[];
   for(let i=0;i<Math.min(40,hold);i++){await wait(1000);files.push(carry(await grab(rect,'spotlight-'+String(i+1).padStart(2,'0'))));}
   report.spotlight={beam:mine,files,systemDark:nativeTheme.shouldUseDarkColors};}
  try{server.close();}catch{}
  const lacking=MAC&&wanted('through')&&!Object.keys(report.through).length;done(lacking?1:0);
 }catch(error){report.error=String(error&&error.stack||error).slice(0,600);console.error(error);done(1);}};
