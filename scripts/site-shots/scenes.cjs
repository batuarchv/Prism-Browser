// The pictures of Prism on the website (site/assets/shots) and the README (docs/readme): real captures of a TEST copy of
// Prism (--smoke-test: a temporary profile, signed in nowhere) on real, well-known sites. See README.md.
//   const S=require('./scenes.cjs')({ctx,win,action,electron,out,site}); await S.run(['beam'],['light']);
// A picture is the 16:9 room the window stands in: a photograph of glass of our own (walls/) fills the screen behind the
// window, so Liquid Glass has something to bend and no desktop shows. cut.py makes the website's and the README's
// pictures from those. On Linux the same scenes give drafts without Liquid Glass; only Mac captures are published.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const PAGES=require('./pages.cjs');
const G=globalThis.__siteShots=globalThis.__siteShots||{log:[],shots:{}};

module.exports=function(env){
 // The handbook kit's helpers for input, panels and waiting. Its own stage and its made-up web are not used here.
 const K=require('../handbook-shots/capture.cjs')(env),{MAC,wait,js,snapshot,tabWC,allTabs,set,until,box,center,move,click,typeText,key,menu,panel,windowOf}=K;
 const {ctx,win,action,electron}=env,{BrowserWindow,screen}=electron;
 const OUT=path.resolve(env.out||path.join(os.tmpdir(),'prism-site-shots')),SITE=env.site||path.join(electron.app.getAppPath(),'site');
 // Nothing the kit writes down names the person's home folder.
 const HOME=os.homedir(),tidy=s=>HOME&&HOME.length>1?String(s).split(HOME).join('~'):String(s);
 const log=(...a)=>{const line=tidy(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '));G.log.push(line);console.log('[site-shots]',line);};

 // ---- The room: the largest 16:9 area of the screen, with the window in its middle.
 function layout(){const wa=screen.getPrimaryDisplay().workArea,H=Math.floor(Math.min(wa.height,wa.width*9/16)),W=Math.floor(H*16/9);
  const x=wa.x+Math.floor((wa.width-W)/2),y=wa.y+Math.floor((wa.height-H)/2),m=Math.round(H*.045),wh=H-2*m,ww=Math.min(Math.round(wh*1.6),W-2*m);
  return {region:{x,y,width:W,height:H},bounds:{x:x+Math.floor((W-ww)/2),y:y+m,width:ww,height:wh}};}
 async function photo(pic){const d=screen.getPrimaryDisplay().bounds,L=layout(),r=L.region;
  if(!G.photo||G.photo.isDestroyed()){G.photo=new BrowserWindow({x:d.x,y:d.y,width:d.width,height:d.height,frame:false,focusable:false,hasShadow:false,skipTaskbar:true,show:false,backgroundColor:'#777777',enableLargerThanScreen:true});G.photo.setIgnoreMouseEvents(true);G.pic=null;}
  if(G.pic!==pic){fs.mkdirSync(OUT,{recursive:true});const file=path.join(OUT,'.room.html');
   fs.writeFileSync(file,`<body style="margin:0;background:#777;overflow:hidden"><img src="${pathToFileURL(path.join(__dirname,'walls',pic+'.jpg'))}" style="position:fixed;left:${r.x-d.x-r.width*.02}px;top:${r.y-d.y-r.height*.02}px;width:${r.width*1.04}px;height:${r.height*1.04}px">`);
   await G.photo.loadFile(file);G.pic=pic;}
  G.photo.setBounds(d);G.photo.setAlwaysOnTop(true,'floating');G.photo.showInactive();await front();return L;}
 // Both windows float above other apps, so nothing of the desktop gets into a picture.
 async function front(){const L=layout(),b=win.getBounds();if(b.x!==L.bounds.x||b.y!==L.bounds.y||b.width!==L.bounds.width||b.height!==L.bounds.height)win.setBounds(L.bounds);if(!MAC)win.setMenuBarVisibility(false);
  win.setAlwaysOnTop(true,'floating',1);win.show();win.moveTop();win.focus();try{electron.app.focus({steal:true});}catch{}await wait(450);}
 const ROOM={light:'sand',dark:'graphite'};
 async function stage(theme,pic){if(G.theme!==theme){await set('theme',theme);G.theme=theme;await wait(700);}await photo(pic||ROOM[theme]);}
 // One picture: the room, as <name>.jpg on the Mac (.png elsewhere), and its entry in shots.json.
 async function shoot(name,settle=900){await wait(settle);await K.hush();K.park();fs.mkdirSync(OUT,{recursive:true});const L=layout(),png=path.join(OUT,name+'.png'),jpg=path.join(OUT,name+'.jpg');for(const f of [png,jpg])try{fs.unlinkSync(f);}catch{}
  K.grab(L.region,png);let file=name+'.png';
  // A smaller file to carry home; the published pictures are cut down from it anyway. PRISM_SITE_SHOTS_PNG=1 keeps the PNG.
  if(MAC&&!process.env.PRISM_SITE_SHOTS_PNG)try{execFileSync('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions','93',png,'--out',jpg],{stdio:'ignore',timeout:30000});fs.unlinkSync(png);file=name+'.jpg';}catch(e){log('kept the PNG of',name,String(e.message).slice(0,80));}
  G.shots[name]={file,window:[L.bounds.x-L.region.x,L.bounds.y-L.region.y,L.bounds.width,L.bounds.height]};log('shot',name);}
 function save(results={}){fs.mkdirSync(OUT,{recursive:true});const file=path.join(OUT,'shots.json');let old={},ran={};try{const j=JSON.parse(fs.readFileSync(file,'utf8'));old=j.shots||{};ran=j.scenes||{};}catch{}
  const L=layout();fs.writeFileSync(file,tidy(JSON.stringify({room:[L.region.width,L.region.height],scale:screen.getPrimaryDisplay().scaleFactor,platform:process.platform,version:electron.app.getVersion(),made:new Date().toISOString(),scenes:{...ran,...results},shots:{...old,...G.shots}},null,1)));return file;}

 // ---- Questions and files
 // A question Prism asks with a sheet of the system would wait for an answer nobody gives: it is closed after five
 // seconds, as if Cancel had been pressed.
 function guard(){if(G.guard)return;G.guard=true;const dialog=electron.dialog,real=dialog.showMessageBox;
  dialog.showMessageBox=(...a)=>{const o={...(a[a.length-1]||{})};if(o.signal)return real.apply(dialog,a);const stop=new AbortController();o.signal=stop.signal;a[a.length-1]=o;log('Prism asks:',String(o.message||''));
   const timer=setTimeout(()=>{log('closed the question');stop.abort();},5000);return real.apply(dialog,a).finally(()=>clearTimeout(timer));};}
 // Anything a page or a scene saves goes to a folder of our own, never the real Downloads.
 function downloads(){if(!G.downloads){const dir=path.join(electron.app.getPath('temp'),'prism-site-shots-'+process.pid,'Downloads');fs.mkdirSync(dir,{recursive:true});G.downloads=dir;}ctx.settings.downloadDirectory=G.downloads;}
 function cleanup(){if(G.downloads)try{fs.rmSync(path.dirname(G.downloads),{recursive:true,force:true});}catch{}try{fs.unlinkSync(path.join(OUT,'.room.html'));}catch{}try{G.photo?.destroy();}catch{}}

 // ---- Tabs: two spaces of real pages.
 const SPACE={apple:'personal',yt:'personal',leica:'personal',wiki:'personal',cosmos:'work',te:'work',op1:'work'};
 async function open(url){const t=ctx.makeTab(url,true),host=url.replace(/^https?:\/\/(www\.)?/,'').split('/')[0];await until(()=>{const w=tabWC(t);return w&&!w.isLoading()&&w.getURL().includes(host);},25000,100);await wait(1500);return t;}
 // The page as its site serves it, with only what lies over it hidden (pages.cjs). A page is cleaned once; a tab that
 // loaded again (it slept, or a first try found the page not ready) is cleaned again.
 async function clean(name,wc=tabWC(G.t[name])){if(!wc||!PAGES.P[name])return;await until(()=>!wc.isLoading(),20000,100);if(await wc.executeJavaScript('window.__clean===1').catch(()=>false))return;
  for(let n=0;n<3;n++){if(n){wc.reload();await wait(600);await until(()=>!wc.isLoading(),20000,100);}await wait(n?5000:2500);
   const r=await Promise.race([wc.executeJavaScript(PAGES.code(name),true),wait(45000).then(()=>({error:'no answer'}))]).catch(e=>({error:String(e.message||e).slice(0,160)}));log('clean',name,r);
   if(!r?.error&&!JSON.stringify(r).includes('nothing')){await wc.executeJavaScript('window.__clean=1;1').catch(()=>{});break;}}
  await wait(800);}
 async function show(name){const space=SPACE[name];if(snapshot().space!==space){await action('space',space);await wait(400);}
  if(!G.t[name]||!allTabs().includes(G.t[name]))G.t[name]=await open(PAGES.P[name].url);
  ctx.selectTab(G.t[name].id);await front();await clean(name);await wait(600);return G.t[name];}
 async function world(){if(G.world)return;log('setting the stage');guard();downloads();
  process.env.PRISM_TEST_RATES='1'; // a test profile keeps to its built-in exchange rates unless told otherwise: Beam should show today's
  await Promise.race([js('typeof finishSetup==="function"&&(finishSetup(),1)').catch(()=>{}),wait(3000)]);
  for(const [k,v] of [['language','en'],['theme','light'],['tourDone',true],['tips',false],['addressBar','sidebar'],['searchSuggestions',false],['autoPip',false],['tabCleanupOffer',false],['translateOffer',false],['gmailPreview',false],['glancePreview',false],['reduceMotion',false],['sleepMinutes',120],['maxAwakeTabs',16]])await set(k,v);
  G.theme='light';
  await action('space-update',{id:'personal',name:'Everyday'}).catch(e=>log('space-update',e.message));
  await action('space-update',{id:'work',name:'Studio',icon:'palette',color:'preset:Sunset'}).catch(e=>log('space-update',e.message));
  for(const t of [...allTabs()])await action('close',t.id).catch(()=>{});
  await photo('sand');G.t={};
  for(const [space,names] of [['personal',['apple','yt','leica','wiki']],['work',['cosmos','te','op1']]]){await action('space',space);await wait(300);for(const n of names){G.t[n]=await open(PAGES.P[n].url);log('open',n,tabWC(G.t[n])?.getURL?.()||'');}}
  for(const t of [...allTabs()])if(!/^https:/.test(t.url||''))await action('close',t.id).catch(()=>{});
  await action('space','personal');ctx.selectTab(G.t.apple.id);await front();await wait(800);G.world=true;log('stage ready:',allTabs().length,'tabs');}
 // Everything put away between scenes.
 async function calm(){try{ctx.toolWindows.closeAll?.();}catch{}try{ctx.peek?.()?.closeAll?.();}catch{}
  for(const w of BrowserWindow.getAllWindows()){if(w.isDestroyed()||w===win||w===G.photo||!w.isVisible())continue;const url=w.webContents.getURL();if(/command-bar/.test(url)){try{await key(w.webContents,'Escape');}catch{}}else if(/moodboard\.html|device-preview\.html/.test(url)){try{w.close();}catch{}}}
  try{await ctx.pip?.()?.end?.();}catch{}
  if(snapshot().split)await action('split-end').catch(()=>{});
  await js(`(()=>{const a=document.activeElement;if(a&&a!==document.body){a.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));a.blur();}document.querySelectorAll('[title]').forEach(e=>e.removeAttribute('title'));return 1})()`).catch(()=>{});
  await K.hush();await action('media','close').catch(()=>{});await move(win.webContents,{x:Math.round(win.getBounds().width/2),y:6},60);await wait(250);}
 // Settings on one of its pages.
 async function prefs(pane){await ctx.toolWindows.open(pane);const p=await until(()=>panel());if(!p)throw Error('Settings did not open');await until(()=>ctx.toolWindows.visible());await wait(1700);return p;}
 // The most colourful spot of the page's own picture, read from a capture of the page.
 async function spot(wc){const im=await wc.capturePage(),{width:w,height:h}=im.getSize(),k=w/(await wc.executeJavaScript('innerWidth')),px=im.toBitmap(),W=px.length/4/h;let best=null;
  for(let y=Math.round(h*.22);y<h*.8;y+=6)for(let x=Math.round(w*.22);x<w*.78;x+=6){const i=(y*W+x)*4,b=px[i],g=px[i+1],r=px[i+2],s=Math.max(r,g,b)-Math.min(r,g,b)-Math.abs((r+g+b)/3-150)*.25;if(!best||s>best.s)best={s,x:Math.round(x/k),y:Math.round(y/k),rgb:[r,g,b]};}return best;}
 // The pointer arrives as a hand would bring it, so the tool under it has drawn itself.
 async function arrive(wc,from,to,steps=10){for(let i=0;i<=steps;i++){const e=i/steps,k=e*e*(3-2*e);wc.sendInputEvent({type:'mouseMove',x:Math.round(from.x+(to.x-from.x)*k),y:Math.round(from.y+(to.y-from.y)*k)});await wait(70);}}
 // A week for Spectrum to show: an ordinary working day of well-known sites, so the band has its colours (making,
 // watching, listening, browsing). It is written in by the kit, because a new profile has no week. Today ends a little
 // before now, whatever the hour of the run.
 function seedSpectrum(){if(G.seeded)return;const sp=ctx.spectrum,realNow=Date.now.bind(Date),today=new Date();today.setHours(18,42,0,0);
  const at=(d,h,m)=>{const x=new Date(today);x.setDate(x.getDate()-d);x.setHours(h,m,0,0);return x.getTime();};
  const plan=[[9,5,9,40,'www.instagram.com','Instagram','work'],[9,50,11,30,'www.figma.com','Figma','work'],[11,30,12,10,'www.youtube.com','YouTube','work'],[12,20,12,50,'www.apple.com','AirPods Max - Apple','personal'],[13,0,14,40,'www.cosmos.so','Featured | Explore | Cosmos','work'],[14,50,16,20,'www.figma.com','Figma','work'],[16,20,17,0,'open.spotify.com','Spotify','work'],[17,0,18,20,'teenage.engineering','products – teenage engineering','work']];
  const first=at(0,9,5),last=at(0,18,30),midnight=at(0,0,5),room=realNow()-midnight-10*60000,k=Math.min(1,room/(last-first)),early=Math.max(0,last-realNow());
  const same=t=>t,today_=t=>k<1?midnight+(t-first)*k:t-early;
  const rec=(d,rows,when=same)=>{for(const [h1,m1,h2,m2,host,title,S] of rows){const from=when(at(d,h1,m1)),to=when(at(d,h2,m2));Date.now=()=>from;sp.focus(true,'https://'+host+'/',S,title);sp.moment([{url:'https://'+host+'/',title,space:S}]);Date.now=()=>to;sp.focus(false,'',S);}};
  try{for(let d=6;d>=1;d--)rec(d,plan.filter((_,i)=>(i+d)%4!==0));if(room>=20*60000)rec(0,plan,today_);else log('spectrum: the day has only just begun, so today is left empty');}catch(e){log('spectrum seed',e.message);}finally{Date.now=realNow;}G.seeded=true;}
 // The website itself, answered on its real address from a folder (this branch's site/), so the picture shows the
 // site as it is about to be. Only for the scene that needs it: every other request goes out as it is.
 const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.json':'application/json','.ico':'image/x-icon','.xml':'application/xml','.txt':'text/plain','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
 function serveSite(on){const ses=K.mainSession();try{ses.protocol.unhandle('https');}catch{}if(!on)return;
  ses.protocol.handle('https',async req=>{const u=new URL(req.url);
   if(u.hostname==='prism.crashoutent.com'){let file=path.join(SITE,decodeURIComponent(u.pathname));if(!file.startsWith(SITE))return new Response('no',{status:403});
    try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');return new Response(fs.readFileSync(file),{headers:{'content-type':TYPES[path.extname(file)]||'application/octet-stream','cache-control':'no-cache'}});}catch{return new Response('Not found',{status:404});}}
   return ses.fetch(req,{bypassCustomProtocolHandlers:true});});}

 // ---- The scenes. Each is run once per appearance and takes `<scene>-<light|dark>`.
 const scenes={},ASK='549 usd in eur',pick=(th,light,dark)=>th==='dark'?dark:light;
 // A page in the window; the same with the address bar above the page.
 scenes.window=async th=>{await stage(th,pick(th,'sand','graphite'));await show(pick(th,'apple','te'));await shoot('window-'+th);};
 scenes.top=async th=>{await stage(th,pick(th,'sea','overcast'));await show('cosmos');await set('addressBar','top');await wait(3000);try{await shoot('top-'+th);}finally{await set('addressBar','sidebar');await wait(900);}};
 // Beam over a page, turning dollars into euros as it is typed.
 scenes.beam=async th=>{await stage(th,pick(th,'sand','graphite'));await show('leica');await ctx.commandBar().open();const bar=await until(()=>windowOf(/command-bar/));if(!bar)throw Error('Beam did not open');await wait(800);bar.webContents.focus();await typeText(bar.webContents,ASK,40);await wait(3200);
  const row=()=>bar.webContents.executeJavaScript(`document.querySelector('.command-row')?.textContent.trim().slice(0,80)||''`).catch(()=>'');
  if(!await until(async()=>!/offline/i.test(await row()),9000,300))log('beam: today\'s rates did not arrive, the built-in ones are shown');else await wait(600);
  log('beam',await row());try{await shoot('beam-'+th);}finally{await key(bar.webContents,'Escape');await wait(400);}};
 scenes.spaces=async th=>{await stage(th,pick(th,'sand','overcast'));await show('apple');await click(win.webContents,center(await box('#space-button')),{hold:120});await until(()=>ctx.toolWindows.visible()&&ctx.toolWindows.section()==='quick-spaces',6000);await wait(2000);
  try{await shoot('spaces-'+th);}finally{ctx.toolWindows.closeAll();await wait(400);}};
 // The popover under the lock: what this site may use.
 scenes.site=async th=>{await stage(th,pick(th,'sea','graphite'));await show('yt');const b=await until(()=>box('#protocol'),5000);if(!b)throw Error('no lock button');await click(win.webContents,center(b),{hold:110});
  if(!await until(()=>ctx.toolWindows.visible()&&/site/.test(ctx.toolWindows.section()||'')&&panel(),6000))throw Error('the site popover did not open');await wait(1600);try{await shoot('site-'+th);}finally{ctx.toolWindows.closeAll();await wait(400);}};
 scenes.spectrum=async th=>{seedSpectrum();await stage(th,pick(th,'sea','graphite'));await show(pick(th,'cosmos','te'));const b=await until(()=>box('#spectrum .sp-strip'),6000);if(!b)throw Error('no Spectrum band');
  await click(win.webContents,{x:Math.round(b.x+b.w*.8),y:Math.round(b.y+b.h/2)},{hold:110});await until(()=>ctx.toolWindows.visible(),6000);await until(async()=>{const p=panel();return p&&await js(`document.querySelectorAll('[class*=chapter],[class*=sp-bar],[class*=sp-hour]').length>3`,p).catch(()=>false);},6000,300);await wait(G.spectrumSeen?2200:4200);G.spectrumSeen=true;{const p=panel();if(p)await js('document.querySelectorAll("*").forEach(e=>{if(e.scrollTop>0)e.scrollTop=0});1',p).catch(()=>{});}await wait(500);try{await shoot('spectrum-'+th);}finally{ctx.toolWindows.closeAll();await wait(400);}};
 // Pick Color: the loupe over the page's own picture.
 scenes.color=async th=>{await stage(th,pick(th,'sand','graphite'));const t=await show('apple'),wc=tabWC(t),p=await spot(wc);if(!p)throw Error('no picture to pick from');log('colour spot',p);const from={x:p.x-200,y:p.y-150};
  wc.focus();wc.sendInputEvent({type:'mouseMove',x:from.x,y:from.y});await wait(200);menu('Pick Color');await wait(900);await arrive(wc,from,p);await wait(1000);try{await shoot('color-'+th);}finally{await key(wc,'Escape');await wait(400);}};
 // Inspect Fonts: the card naming the typeface of the page's headline.
 scenes.fonts=async th=>{await stage(th,pick(th,'overcast','graphite'));const t=await show('op1'),wc=tabWC(t);
  const h=await js(`(()=>{const lines=[],walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);for(let n;(n=walk.nextNode());){const text=n.nodeValue.trim();if(text.length<7||!n.parentElement)continue;const g=document.createRange();g.selectNodeContents(n);const r=g.getBoundingClientRect(),c=getComputedStyle(n.parentElement);
    if(r.width>120&&r.top>70&&r.bottom<innerHeight*.72&&r.left>=0&&r.right<=innerWidth&&c.visibility!=='hidden'&&+c.opacity>.5)lines.push({r,size:parseFloat(c.fontSize),text:text.slice(0,40)});}
   const v=lines.find(o=>/evolution/i.test(o.text))||lines.sort((a,b)=>b.size-a.size)[0];return v&&{x:Math.round(v.r.x+v.r.width*.62),y:Math.round(v.r.y+v.r.height/2),text:v.text,size:v.size}})()`,wc);if(!h)throw Error('no headline on the page');log('headline',h);
  const from={x:h.x-300,y:h.y-90};wc.focus();wc.sendInputEvent({type:'mouseMove',x:from.x,y:from.y});await wait(200);menu('Inspect Fonts');await wait(900);await arrive(wc,from,h);await wait(1100);try{await shoot('fonts-'+th);}finally{await key(wc,'Escape');await wait(400);}};
 // Save Image: the frame on a picture a click would save.
 scenes.images=async th=>{downloads();await stage(th,pick(th,'sea','overcast'));const t=await show('cosmos'),wc=tabWC(t);
  // On a small window the page's pictures begin below the fold: the one nearest the middle that fits comes into view.
  const find=`(()=>{const fit=innerHeight-110,a=[...document.querySelectorAll('img')].map(i=>{const r=i.getBoundingClientRect();return {i,r,w:r.width,h:r.height}}).filter(o=>o.w>200&&o.h>160&&o.h<=fit&&o.r.top+scrollY>200&&o.r.left>=0&&o.r.right<=innerWidth)
    .sort((a,b)=>(Math.abs(a.r.left+a.w/2-innerWidth*.55)+Math.abs(a.r.top+a.h/2-innerHeight*.6)*.5)-(Math.abs(b.r.left+b.w/2-innerWidth*.55)+Math.abs(b.r.top+b.h/2-innerHeight*.6)*.5));return a[0]||null})()`;
  try{const moved=await js(`(()=>{const o=${find};if(!o)return null;const by=Math.round(o.r.top+o.h/2-innerHeight/2);if(Math.abs(by)>8)scrollBy(0,by);return by})()`,wc);if(moved===null)throw Error('no picture on the page');await wait(1400);
   const q=await js(`(()=>{const o=${find};if(!o)return null;const r=o.i.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top)}})()`,wc);if(!q)throw Error('no picture on the page');log('picture',q);
   wc.focus();wc.sendInputEvent({type:'mouseMove',x:q.x-90,y:q.y+140});await wait(200);menu('Save Image…');await wait(900);
   try{await arrive(wc,{x:q.x-90,y:q.y+140},{x:q.x,y:q.y});await wait(1000);await shoot('images-'+th);}finally{await key(wc,'Escape');await wait(400);}
  }finally{await js('scrollTo(0,0);1',wc).catch(()=>{});await wait(500);}};
 // Three pages side by side.
 scenes.split=async th=>{await stage(th,pick(th,'overcast','graphite'));await show('wiki');await show('leica');await show('apple');const ids=['apple','leica','wiki'].map(n=>G.t[n].id);await action('split-start',{ids});await until(()=>snapshot().split?.ids?.length===ids.length,6000);await wait(3200);
  try{await shoot('split-'+th);}finally{await action('split-end').catch(()=>{});await wait(900);}};
 // Lens: a link read over the page it was on.
 scenes.lens=async th=>{await stage(th,pick(th,'sand','graphite'));await show('wiki');await ctx.peek().open('https://en.wikipedia.org/wiki/Hokusai','personal');const lw=await until(()=>windowOf(/peek\.html/),8000);if(!lw)throw Error('Lens did not open');
  // Lens is a window of its own: it floats one step above the main window, which floats for the picture.
  lw.setAlwaysOnTop(true,'floating',2);lw.moveTop();
  const page=await until(()=>electron.webContents.getAllWebContents().find(w=>!w.isDestroyed()&&/wikipedia\.org\/wiki\/Hokusai/.test(w.getURL())&&w!==tabWC(G.t.wiki)),12000);if(page){await until(()=>!page.isLoading(),15000);await page.executeJavaScript(PAGES.code('wiki'),true).catch(e=>log('lens page',e.message));page.sendInputEvent({type:'mouseMove',x:2,y:2});page.sendInputEvent({type:'mouseLeave',x:-5,y:-5});}await wait(2800);
  try{await shoot('lens-'+th);}finally{try{ctx.peek().closeAll();}catch{}await wait(600);}};
 // Prism Shield's Privacy Report: what it stopped on the sites of this run.
 scenes.shield=async th=>{await stage(th,pick(th,'sea','graphite'));await show('yt');const rep=await action('privacy-report',{span:7}).catch(()=>null);log('report',{blocked:rep?.blocked,trackers:rep?.trackers,sites:rep?.sites});
  const p=await prefs('blocking');await js(`document.getElementById('privacy-report')?.scrollIntoView({block:'start'});1`,p).catch(()=>{});await wait(1100);try{await shoot('shield-'+th);}finally{ctx.toolWindows.closeAll();await wait(500);}};
 // The start page, after the day's pages: the light, and where its rays end.
 scenes.start=async th=>{await stage(th,pick(th,'sand','graphite'));if(snapshot().space!=='personal'){await action('space','personal');await wait(400);}ctx.makeTab('',true);await front();await wait(3400);
  try{await shoot('start-'+th);}finally{for(const t of [...allTabs()].filter(t=>!t.url))await action('close',t.id).catch(()=>{});await wait(400);}};
 // The project's own website, open in Prism.
 scenes.prismsite=async th=>{if(!fs.existsSync(path.join(SITE,'index.html')))throw Error('no copy of the website at '+tidy(SITE)+' (PRISM_SITE_SHOTS_SITE)');await stage(th,pick(th,'overcast','graphite'));if(snapshot().space!=='work'){await action('space','work');await wait(400);}
  serveSite(true);let t;try{t=await open('https://prism.crashoutent.com/');await front();await wait(5000);await shoot('prismsite-'+th);}finally{if(t)await action('close',t.id).catch(()=>{});serveSite(false);await wait(400);}};

 // ---- Runner: every scene in light, then every scene in dark.
 async function run(names,themes){await world();const list=names&&names.length?names:Object.keys(scenes),res={};
  for(const th of themes&&themes.length?themes:['light','dark'])for(const n of list){const id=n+'-'+th;if(!scenes[n]){res[n]='no such scene';continue;}const t0=Date.now();
   try{await calm();let late;await Promise.race([scenes[n](th),new Promise((_,no)=>{late=setTimeout(()=>no(Error('gave up after two and a half minutes')),150000);})]).finally(()=>clearTimeout(late));res[id]='ok '+((Date.now()-t0)/1000).toFixed(1)+'s';}
   catch(e){res[id]='FAILED '+tidy(String(e?.stack||e).split('\n').slice(0,3).join(' | '));}log(id,res[id]);}
  await calm().catch(()=>{});save(Object.fromEntries(Object.entries(res).filter(([n])=>scenes[n.replace(/-(light|dark)$/,'')])));return res;}
 return {run,scenes,world,calm,cleanup,stage,show,shoot,K,names:()=>Object.keys(scenes)};
};
