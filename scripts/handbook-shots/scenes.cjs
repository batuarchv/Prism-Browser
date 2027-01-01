// The handbook's scenes: one per rule, named by the rule's shot id. Each leaves the window showing the rule's feature and
// calls snap(name, focus). world() builds the made-up day they share (spaces, favorites, a pinned folder, tabs); calm()
// puts everything away between scenes. See README.md for which scenes want a second look on the Mac.
const fs=require('node:fs'),path=require('node:path');
module.exports=function(env){
 const K=require('./capture.cjs')(env),{G,W,H,MAC,wait,log,js,snapshot,tabWC,allTabs,set,until,box,byText,center,move,click,typeText,key,menu,menuItem,panel,windowOf,others,R,ofWindow,ofView,inView,ofPanel,inPanel,union,frame,snap,open,show}=K;
 const {ctx,win,action,electron}=env,{BrowserWindow,webContents}=electron;
 const U=(host,p='/')=>'https://'+host+'.example'+p;

 // ---- System questions
 // A question Prism asks with a sheet of the system ("Download this video?", "Leave this page?") would wait for an
 // answer that nobody gives during a capture run. Every such question is opened with a way to close it from here, and
 // is closed (as if Cancel had been pressed) after five seconds, unless a scene holds it open for its picture.
 function guardQuestions(){if(G.questions)return;G.questions=true;const dialog=electron.dialog,real=dialog.showMessageBox;
  dialog.showMessageBox=(...a)=>{const o={...(a[a.length-1]||{})};if(o.signal)return real.apply(dialog,a);const stop=new AbortController(),mine={message:String(o.message||''),close:()=>stop.abort()};o.signal=stop.signal;a[a.length-1]=o;G.question=mine;
   log('Prism asks:',mine.message);const timer=setTimeout(()=>{log('closed the question:',mine.message);stop.abort();},G.holdQuestion?60000:5000);
   return real.apply(dialog,a).finally(()=>{clearTimeout(timer);if(G.question===mine)G.question=null;});};}

 // ---- The shared day
 // Every file a scene saves goes to a folder of our own, never the Mac's real Downloads.
 function downloadsHome(){if(!G.downloads){const dir=path.join(electron.app.getPath('temp'),'prism-handbook-'+process.pid,'Downloads');fs.mkdirSync(dir,{recursive:true});G.downloads=dir;}ctx.settings.downloadDirectory=G.downloads;return G.downloads;}
 // Removes that folder again (the flow calls it before Prism exits).
 function cleanup(){if(G.downloads)try{fs.rmSync(path.dirname(G.downloads),{recursive:true,force:true});}catch{}}
 async function world(){if(G.world)return;log('setting the stage');guardQuestions();try{electron.nativeTheme.themeSource='light';}catch{}await K.wall();K.serveAll();downloadsHome();
  await Promise.race([js('typeof finishSetup==="function"&&(finishSetup(),1)').catch(()=>{}),wait(3000)]);
  for(const [k,v] of [['language','en'],['theme','light'],['tourDone',true],['tips',false],['addressBar','sidebar'],['searchSuggestions',false],['autoPip',false],['tabCleanupOffer',false],['translateOffer',false],['gmailPreview',false],['glancePreview',false],['reduceMotion',false],['sortDownloads',false],['autoRenameDownloads',false]])await set(k,v);
  await action('space-update',{id:'work',name:'Studio',icon:'palette',color:'preset:Sunset'}).catch(e=>log('space-update',e.message));
  for(const t of [...allTabs()])await action('close',t.id).catch(()=>{});
  // Favorites and one pinned folder.
  const fav=[['Harbor & Pine',U('harbor')],['The Morning Paper',U('morning')],['Tapes',U('tapes')],['Kettle Radio',U('kettle')],['Post',U('post')]];
  for(const [title,url] of fav)await action('save-bookmark',{id:'hb-'+new URL(url).hostname.split('.')[0],title,url,favorite:true});
  await action('folder','Lighthouse');
  for(const [title,p] of [['Tide tables','/tides'],['How the lens works','/lens'],['The soup rota','/soup']])await action('save-bookmark',{id:'hb-l'+p.slice(1),title,url:U('lantern',p),folder:'Lighthouse',favorite:false});
  // Tabs: the everyday space, then the studio.
  await action('space','personal');G.t={};
  G.t.harbor=await open(U('harbor'));G.t.morning=await open(U('morning'));G.t.tapes=await open(U('tapes'));G.t.kettle=await open(U('kettle'));G.t.lantern=await open(U('lantern','/lens'));G.t.tides=await open(U('lantern','/tides'));
  {const p=await open(U('post'));await wait(600);await action('close',p.id).catch(()=>{});} // so the Post favorite has its icon
  await action('tab-group',{id:G.t.tides.id,target:G.t.lantern.id});await wait(300);{const g=allTabs().find(t=>t.id===G.t.lantern.id)?.group;if(g)await action('group-rename',{group:g,name:'Lighthouse notes'});}
  await action('space','work');G.t.swatch=await open(U('swatch'),{space:'work'});G.t.type=await open(U('swatch','/type'),{space:'work'});G.t.grove=await open(U('grove'),{space:'work'});
  for(const t of [...allTabs()])if(!/^https:/.test(t.url||''))await action('close',t.id).catch(()=>{});
  await action('space','personal');ctx.selectTab(G.t.harbor.id);await K.front();await wait(800);G.world=true;log('stage ready:',allTabs().length,'tabs');}
 // Everything put away: popovers, Beam, Lens, extra windows, split view, Focus; back in the everyday space.
 async function calm(){try{ctx.toolWindows.closeAll?.();}catch{}
  try{ctx.peek?.()?.closeAll?.();}catch{}
  // Only windows a person could close themselves are closed here. Prism keeps others for itself (the popover's glass
  // host, the message card, the tab switcher) and those must stay.
  for(const w of others()){const url=w.webContents.getURL();if(/command-bar/.test(url)){try{await key(w.webContents,'Escape');}catch{}}else if(/moodboard\.html|device-preview\.html/.test(url)){try{w.close();}catch{}}}
  try{await ctx.pip?.()?.end?.();}catch{}
  if(snapshot().split)await action('split-end').catch(()=>{});
  await action('focus-stop').catch(()=>{});
  await js(`(()=>{const a=document.activeElement;if(a&&a!==document.body){a.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));a.blur();}document.querySelectorAll('[title]').forEach(e=>e.removeAttribute('title'));return 1})()`).catch(()=>{});await K.hush();await action('media','close').catch(()=>{});
  if(snapshot().space!=='personal')await action('space','personal').catch(()=>{});
  if(G.t?.harbor&&allTabs().includes(G.t.harbor))ctx.selectTab(G.t.harbor.id);
  await K.front();await move(win.webContents,{x:640,y:6},60);await wait(250);}

 const scenes={};
 // ---- way · Finding your way
 scenes.tabs=async()=>{await show(/harbor\.example\/$/);const sb=await K.SIDEBAR();await snap('tabs',frame(R(0,0,(sb?.w||260)+300,660),0));};
 // Beam over a page, turning dollars into lira as it is typed.
 async function beam(text){await ctx.commandBar().open();const bar=await until(()=>windowOf(/command-bar/));if(!bar)throw Error('Beam did not open');await wait(700);bar.webContents.focus();await typeText(bar.webContents,text,40);await wait(1400);return bar;}
 scenes.beam=async()=>{await show(/harbor\.example\/$/);const bar=await beam('120 usd in try');await snap('beam',frame(ofWindow(bar),36,[760,470]),{settle:900});await key(bar.webContents,'Escape');};
 // Organize tabs: open tabs become named groups. The names come from Apple Intelligence on a Mac that has it; here they
 // are given, so the picture is the same everywhere (PRISM_HANDBOOK_REAL_AI=1 asks the real one).
 scenes.tidy=async()=>{await show(/harbor\.example\/$/);const extra=[];for(const u of [U('morning','/story/3'),U('harbor','/story'),U('grove'),U('morning','/story/2')])extra.push(await open(u));ctx.selectTab(G.t.harbor.id);await wait(400);
  const ai=ctx.ai,keep={tabTopics:ai.tabTopics,beamName:ai.beamName};
  if(!process.env.PRISM_HANDBOOK_REAL_AI){ai.beamName=()=>'Apple Intelligence';ai.tabTopics=async list=>{const pick=re=>list.filter(x=>re.test(x.url)).map(x=>String(x.id));return [{name:'North coast trip',ids:pick(/harbor\.example/)},{name:'Morning reading',ids:pick(/morning\.example/)},{name:'Lighthouse notes',ids:pick(/lantern\.example/)},{name:'Listening',ids:pick(/kettle|tapes/)}];};}
  try{await action('tabs-tidy');await wait(1500);const sb=await K.SIDEBAR();await snap('tidy',frame(R(0,130,(sb?.w||260)+300,H-130),0),{settle:900,notes:true});}
  finally{Object.assign(ai,keep);await action('undo').catch(()=>{});await action('tabs-untidy').catch(()=>{});for(const t of extra)await action('close',t.id).catch(()=>{});
   // The group the everyday tabs had before.
   await action('tab-group',{id:G.t.tides.id,target:G.t.lantern.id}).catch(()=>{});}};
 scenes.spaces=async()=>{await show(/harbor\.example\/$/);await click(win.webContents,center(await box('#space-button')),{hold:120});await until(()=>ctx.toolWindows.visible()&&ctx.toolWindows.section()==='quick-spaces');await wait(1300);
  await snap('spaces',frame(union(ofPanel(),await box('.space-switcher')),30,[620,440]));ctx.toolWindows.closeAll();};
 // Lens: a link opened over the page it was on.
 scenes.lens=async()=>{const t=await show(/morning\.example\/$/);await ctx.peek().open(U('morning','/story/3'),'personal');const lw=await until(()=>windowOf(/peek\.html/),8000);if(!lw)throw Error('Lens did not open');await wait(2600);
  await snap('lens',frame(ofWindow(lw),40,[900,640]),{settle:900});};
 scenes.split=async()=>{await show(/harbor\.example\/$/);await action('split-start',{ids:[G.t.harbor.id,G.t.morning.id,G.t.lantern.id]});await until(()=>snapshot().split?.ids?.length===3);await wait(1600);const sb=await K.SIDEBAR();
  await snap('split',[Math.round((sb?.w||260)-60),0,W-Math.round((sb?.w||260)-60),H]);await action('split-end').catch(()=>{});};

 // Runs code in a page as if a person had clicked (so it may start sound or video), and never waits for ever.
 const asPerson=(wc,code,ms=6000)=>Promise.race([wc.executeJavaScript(code,true),wait(ms).then(()=>'no answer')]).catch(e=>String(e?.message||e));
 // Loads a tab afresh, so nothing in it keeps playing and no player row stays in the sidebar.
 async function fresh(t){const wc=tabWC(t);if(!wc)return;await js('document.querySelectorAll("video,audio").forEach(m=>m.pause());1',wc).catch(()=>{});wc.reload();await wait(300);await until(()=>!wc.isLoading(),8000);await wait(400);}
 // ---- light · Staying light
 // Settings on one of its pages, scrolled to a heading or row that starts with `to`.
 async function prefs(pane,to){await ctx.toolWindows.open(pane);const p=await until(()=>panel());if(!p)throw Error('Settings did not open');await until(()=>ctx.toolWindows.visible());await wait(1700);
  // `to`: the first heading or row that starts with one of these words and is on show is scrolled to the top.
  p.found=null;for(const word of [].concat(to||[])){const b=await js(`(()=>{const e=[...document.querySelectorAll('#prefs-content h2,#prefs-content h3,#prefs-content .setting-row,#prefs-content label,#prefs-content strong,#prefs-content .group-title')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(word)})&&x.getBoundingClientRect().width>0);if(!e)return null;e.scrollIntoView({block:'start'});const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`,p).catch(()=>null);if(b){p.found={word,box:b};await wait(600);break;}}
  if(to&&!p.found)log('Settings → '+pane+': none of these is on show:',[].concat(to).join(', '));
  return p;}
 scenes.sleep=async()=>{await show(/harbor\.example\/$/);for(const n of ['morning','tapes','kettle','tides'])await action('tab-sleep',G.t[n].id).catch(e=>log('sleep',n,e.message));await wait(900);
  const sb=await K.SIDEBAR(),rows=await box('#tabs');await snap('sleep-alt',frame(R(0,rows?rows.y-60:300,(sb?.w||260)+300,(rows?.h||300)+120),0,[560,420]),{alt:'the sidebar with four tabs asleep'});
  const p=await prefs('performance');
  // What shows tabs asleep is the live count; where that is folded away (Advanced), the fold is opened.
  await js(`(()=>{const fold=document.querySelector('#prefs-content [data-pane=performance] details.prefs-advanced');if(fold)fold.open=true;return 1})()`,p).catch(()=>{});await wait(900);
  try{await snap('sleep',frame(ofPanel(),14));}finally{ctx.toolWindows.closeAll();for(const n of ['morning','tapes','kettle','tides']){ctx.selectTab(G.t[n].id);await until(()=>tabWC(G.t[n])&&!tabWC(G.t[n]).isLoading(),8000);}ctx.selectTab(G.t.harbor.id);await wait(400);}};
 // Spectrum with a made-up week: the band at the foot of the sidebar and its panel.
 function seedSpectrum(){if(G.seeded)return;const sp=ctx.spectrum,realNow=Date.now.bind(Date),today=new Date();today.setHours(18,42,0,0);
  const at=(d,h,m)=>{const x=new Date(today);x.setDate(x.getDate()-d);x.setHours(h,m,0,0);return x.getTime();};
  const plan=[[9,5,10,30,'swatch.example','Swatch & Serif · Colour and type studio','work'],[10,40,11,50,'swatch.example','Grotesk Soft · Swatch & Serif','work'],[12,10,12,50,'grove.example','Grove Market · This week’s basket','personal'],[13,10,14,40,'tapes.example','Underwater light, part two · Tapes','personal'],[15,0,16,30,'lantern.example','How the lens works · Lantern Notes','personal'],[17,0,18,20,'harbor.example','Harbor & Pine · A journal of slow places','personal']];
  // Today's part ends a little before now whatever the hour of the run, so the day never claims time that has not
  // happened yet: it is moved earlier, and in the small hours, when the whole day would not fit after midnight, it is
  // squeezed into the time there is. In the first half hour of a day there is no room for a day at all.
  const first=at(0,9,5),last=at(0,18,30),midnight=at(0,0,5),room=realNow()-midnight-10*60000,k=Math.min(1,room/(last-first)),early=Math.max(0,last-realNow());
  const same=t=>t,today_=t=>k<1?midnight+(t-first)*k:t-early;
  const rec=(d,rows,when=same)=>{for(const [h1,m1,h2,m2,host,title,S] of rows){const from=when(at(d,h1,m1)),to=when(at(d,h2,m2));Date.now=()=>from;sp.focus(true,'https://'+host+'/',S,title);sp.moment([{url:'https://'+host+'/',title,space:S}]);Date.now=()=>to;sp.focus(false,'',S);}};
  try{for(let d=6;d>=1;d--)rec(d,plan.filter((_,i)=>(i+d)%4!==0));if(room>=20*60000)rec(0,plan,today_);else log('spectrum: the day has only just begun, so today is left empty (run it again after 00:35)');}catch(e){log('spectrum seed',e.message);}finally{Date.now=realNow;}G.seeded=true;}
 scenes.spectrum=async()=>{seedSpectrum();await show(/harbor\.example\/$/);const b=await until(()=>box('#spectrum .sp-strip'),6000);if(!b)throw Error('no Spectrum band');
  await click(win.webContents,{x:Math.round(b.x+b.w*.8),y:Math.round(b.y+b.h/2)},{hold:110});await until(()=>ctx.toolWindows.visible());await wait(2000);
  await snap('spectrum',frame(union(ofPanel(),b),24,[560,520]));ctx.toolWindows.closeAll();};
 scenes.focus=async()=>{seedSpectrum();await show(/swatch\.example\/$/,{space:'work'});await action('focus-start',{minutes:50});await wait(900);
  const b=await until(()=>box('#spectrum .sp-strip'),6000);if(!b)throw Error('no Spectrum band');await click(win.webContents,{x:Math.round(b.x+b.w*.8),y:Math.round(b.y+b.h/2)},{hold:110});await until(()=>ctx.toolWindows.visible());await wait(2000);
  const p=panel(),fb=p&&await box('.sp-focusbox',p).catch(()=>null),all=ofPanel();
  try{await snap('focus',frame(fb?union(inPanel(fb),R(all.x,all.y,all.w,Math.min(all.h,300))):all,24,[560,420]),{notes:true});}finally{await action('focus-stop').catch(()=>{});ctx.toolWindows.closeAll();await wait(500);await js(`document.querySelectorAll('.feedback-chip').forEach(e=>{e.hidden=true});1`).catch(()=>{});}};

 // ---- yours · Making it yours
 scenes.themes=async()=>{await show(/harbor\.example\/$/);await prefs('appearance');await snap('themes',frame(ofPanel(),14));};
 scenes.glass=async()=>{await show(/harbor\.example\/$/);const p=await prefs('appearance',['Window material','Liquid Glass','Light & motion']);const glass=/Window|Liquid/.test(p.found?.word||'');await snap('glass',frame(ofPanel(),14),{note:glass?'':'the glass rows are only on the Mac: this is the part of Look below the themes'});};
 scenes.layout=async()=>{await show(/harbor\.example\/$/);await set('addressBar','top');await wait(1500);
  try{await snap('layout',[0,0,W,Math.round(H*.62)]);}finally{await set('addressBar','sidebar');await wait(600);}};
 scenes['keys-own']=async()=>{await show(/harbor\.example\/$/);await prefs('keyboard');await snap('keys-own',frame(ofPanel(),14));};
 scenes.defaults=async()=>{await show(/harbor\.example\/$/);await prefs('general');await snap('defaults',frame(ofPanel(),14));};

 // A look for one site: The Morning Paper in dark, rounded type and a tint, with the control that did it.
 async function sitePopover(to){const b=await until(()=>box('#protocol'),5000);if(!b)throw Error('no lock button');await click(win.webContents,center(b),{hold:110});const p=await until(()=>ctx.toolWindows.visible()&&/site/.test(ctx.toolWindows.section()||'')&&panel(),6000);if(!p)throw Error('the site popover did not open');await wait(1500);
  if(to)await js(`(()=>{const e=[...document.querySelectorAll('#prefs-content *')].find(x=>x.children.length<3&&x.textContent.trim()===${JSON.stringify(to)});if(e)e.scrollIntoView({block:'start'});return !!e})()`,p).catch(()=>false);await wait(500);return p;}
 scenes['site-look']=async()=>{await show(/morning\.example\/$/);const t=G.t.morning;for(const [k,v] of [['dark','on'],['font','rounded'],['tint','#ff9f0a']]){await action('site-look',{key:k,value:v});await wait(600);}await wait(500);
  try{await sitePopover('Look');await snap('site-look',frame(ofPanel(),20,[620,460]));}finally{ctx.toolWindows.closeAll();await action('site-look-reset').catch(()=>{});await wait(500);await fresh(t);}};

 // ---- keep · Keeping things
 scenes['save-image']=async()=>{downloadsHome();const t=await show(/harbor\.example\/$/),wc=tabWC(t);K.menu('Save Image…');await wait(900);
  const img=await js(`(()=>{const i=[...document.images].filter(x=>x.getBoundingClientRect().width>150)[0];if(!i)return null;const r=i.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`,wc);if(!img)throw Error('no picture on the page');
  const at={x:Math.round(img.x+img.w*.55),y:Math.round(img.y+img.h*.5)};wc.focus();for(const d of [40,20,0]){wc.sendInputEvent({type:'mouseMove',x:at.x-d,y:at.y-d});await wait(120);}await wait(700);
  try{await snap('save-image',frame(inView(t,img),30,[620,440]));}finally{await key(wc,'Escape');await wait(300);}};
 // "Download this video?" is a sheet of the Mac itself: it is opened with a way to close it again from here.
 scenes['save-media']=async()=>{downloadsHome();await set('saveMedia',true);const t=await show(/tapes\.example\/$/),wc=tabWC(t);await js('window.playTape&&window.playTape();1',wc).catch(()=>{});await wait(900);
  const bar=await beam('mp3');try{await snap('save-media-alt',frame(ofWindow(bar),36,[760,470]),{alt:'the command in Beam, for when the sheet cannot be captured'});}finally{await key(bar.webContents,'Escape');await wait(500);}
  G.holdQuestion=true;G.question=null;
  try{K.menu('Download Video or MP3…');const asked=await until(()=>G.question,6000);if(!asked)throw Error('the sheet was not asked for');await wait(1500);K.front();await wait(300);
   await snap('save-media',[Math.round(W/2-360),70,720,540],{note:MAC?'':'Linux draft: the question is a separate system window here'});}
  finally{G.holdQuestion=false;G.question?.close();await wait(600);await fresh(t);}};
 // A page note, written on the page it belongs to.
 scenes.capture=async()=>{const t=await show(/lantern\.example\/lens/);const r=await action('page-note-open');if(r?.error)throw Error(r.error);const p=await until(()=>ctx.toolWindows.visible()&&/note/.test(ctx.toolWindows.section()||'')&&panel(),6000);if(!p)throw Error('the note did not open');await wait(1200);
  p.focus();await js(`(()=>{const a=document.querySelector('#prefs-content textarea');if(a)a.focus();return !!a})()`,p);await typeText(p,'Lamp room photos: ask Mara for the 1911 ones. The prism diagram goes on the cover.',12);await wait(700);
  try{await snap('capture',frame(ofPanel(),26,[620,440]));}finally{ctx.toolWindows.closeAll();}};
 // Reader opens the article as a book in Lens. reader-alt is the article with the Reader button in the address row.
 scenes.reader=async()=>{const t=await open(U('harbor','/story'));try{const b=await until(()=>box('#reader'),4000),form=await box('#address-form');
   await snap('reader-alt',frame(union(b,form,inView(t,{x:0,y:0,w:700,h:430})),10,[620,440]),{alt:'the article, with the Reader button in the address row'});
   const r=await action('reader-toggle');if(r?.error)throw Error(r.error);const page=await until(()=>electron.webContents.getAllWebContents().find(w=>!w.isDestroyed()&&/reader\.html/.test(w.getURL())),5000);
   const filled=page&&await until(()=>js(`(document.getElementById('reader-body')?.innerText||'').length>200`,page).catch(()=>false),8000);
   if(!filled)throw Error('the Reader book stayed empty (its page did not load)');
   // On a Mac with Apple Intelligence the book is tidied once it is open: "Tidying…" comes a moment after the first
   // page and stays for some seconds. It is given time to start, then waited out, so the picture is the book at rest.
   const busy=()=>js(`!!(window.PrismBook&&window.PrismBook.state().working)`,page).catch(()=>false);
   await until(busy,4000);const still=await until(async()=>!(await busy()),60000)?'':'Reader was still tidying after a minute';await wait(1500);const lens=windowOf(/peek\.html/);
   await snap('reader',lens?frame(ofWindow(lens),16,[760,520]):[0,0,W,H],still?{note:still}:{});}
  finally{if(ctx.reader?.isOn?.(t.id))await action('reader-toggle').catch(()=>{});try{ctx.peek().closeAll();}catch{}await action('close',t.id).catch(()=>{});await wait(400);}};
 scenes.downloads=async()=>{downloadsHome();const t=await show(/grove\.example\/$/,{space:'work'}),wc=tabWC(t);
  const files=[['Grove Market receipt (March).pdf',182],['north-coast-map.png',2400],['Low Tide (live at the boathouse).mp3',7300],['Swatch & Serif brand sheet.zip',12800]];
  if(!G.downloaded){for(const [name,kb] of files){wc.downloadURL(U('grove','/files/'+encodeURIComponent(name)+'?kb='+kb));await wait(900);}G.downloaded=true;await wait(2500);}
  const b=await until(()=>box('#downloads'),5000);if(!b)throw Error('no downloads button');await click(win.webContents,center(b),{hold:110});const p=await until(()=>ctx.toolWindows.visible()&&/downloads/.test(ctx.toolWindows.section()||'')&&panel(),6000);if(!p)throw Error('the downloads list did not open');await wait(1600);
  await snap('downloads',frame(ofPanel(),26,[620,440]));ctx.toolWindows.closeAll();};
 scenes.bookmarks=async()=>{await show(/harbor\.example\/$/);const p=await prefs('bookmarks');
  // The list can lie under other groups of its page (how favorites look comes first once the tab is Favorites): then
  // its search field goes to the top, so the picture is of the bookmarks themselves.
  await js(`(()=>{const bar=document.getElementById('bookmarks-search')?.closest('.credential-toolbar');if(bar&&bar.getBoundingClientRect().top-document.getElementById('prefs-content').getBoundingClientRect().top>200){bar.style.scrollMarginTop='10px';bar.scrollIntoView({block:'start'});}return 1})()`,p).catch(()=>{});await wait(700);
  await snap('bookmarks',frame(ofPanel(),14));};

 // ---- make · For makers
 // Pictures for the board: the demo sites' own drawings, turned into PNG files by a demo page.
 async function pictures(list){const wc=tabWC(G.t.harbor);return js(`Promise.all(${JSON.stringify(list)}.map(([n,w,h])=>new Promise(done=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);done(c.toDataURL('image/png').split(',')[1]);};i.onerror=()=>done('');i.src='/art/'+n+'.svg?w='+w+'&h='+h;})))`,wc,20000);}
 scenes.boards=async()=>{await show(/harbor\.example\/$/);const pics=(await pictures([[1,900,620],[4,620,820],[6,820,560],[9,620,620],[11,900,560]])).filter(Boolean);
  K.menu('Open Board');const bw=await until(()=>windowOf(/moodboard\.html/),8000);if(!bw)throw Error('no board window');bw.setBounds(win.getBounds());bw.show();bw.moveTop();bw.focus();await wait(1800);const b=bw.webContents;
  try{await js(`document.getElementById('mb-to-canvas')?.click();1`,b);await wait(600);
   const spots=[[.3,.36],[.62,.4],[.8,.68],[.2,.74],[.48,.76]];
   const drop=(make,[fx,fy])=>js(`(async()=>{const dt=new DataTransfer();${make};const c=document.elementFromPoint(innerWidth*${fx},innerHeight*${fy})||document.body,x=innerWidth*${fx},y=innerHeight*${fy};c.dispatchEvent(new DragEvent('dragover',{dataTransfer:dt,clientX:x,clientY:y,bubbles:true,cancelable:true}));c.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,clientX:x,clientY:y,bubbles:true,cancelable:true}));return c.id||c.tagName})()`,b);
   for(let i=0;i<pics.length;i++){await drop(`dt.items.add(new File([Uint8Array.from(atob(${JSON.stringify(pics[i])}),c=>c.charCodeAt(0))],'north-coast-${i+1}.png',{type:'image/png'}))`,spots[i]).catch(e=>log('drop',e.message));await wait(700);}
   await drop(`dt.setData('text/plain','#e07a5f #3d405b #81b29a #f2cc8f')`,[.5,.14]);await wait(400);await drop(`dt.setData('text/plain','#1f6f8b')`,[.86,.3]);await wait(400);
   await drop(`dt.setData('text/plain','Cover: the lamp room at dusk. Keep the orange small.')`,[.1,.42]);await wait(1200);
   await js(`document.getElementById('mb-arrange')?.click();1`,b).catch(()=>{});await wait(900);await js(`document.getElementById('mb-zoom')?.click();getSelection()?.removeAllRanges();document.activeElement?.blur();1`,b).catch(()=>{});await wait(1400);
   await snap('boards',[0,0,W,H]);}finally{try{bw.close();}catch{}await wait(500);}};
 // Pick Color: the loupe over a picture of the studio page.
 scenes['color-fonts']=async()=>{const t=await show(/swatch\.example\/$/,{space:'work'}),wc=tabWC(t);
  const p=await js(`(()=>{const e=document.querySelector('.work img');const r=(e||document.body).getBoundingClientRect();return {x:Math.round(r.x+r.width*.62),y:Math.round(r.y+r.height*.5)}})()`,wc);
  wc.focus();wc.sendInputEvent({type:'mouseMove',x:p.x-160,y:p.y-110});await wait(200);K.menu('Pick Color');await wait(900);for(let i=0;i<=8;i++){wc.sendInputEvent({type:'mouseMove',x:Math.round(p.x-160+160*i/8),y:Math.round(p.y-110+110*i/8)});await wait(90);}await wait(900);
  try{await snap('color-fonts',frame(inView(t,{x:p.x-150,y:p.y-150,w:300,h:300}),40,[620,440]));}finally{await key(wc,'Escape');await wait(300);}
  const h=await js(`(()=>{const e=document.querySelector('h1');const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width*.3),y:Math.round(r.y+r.height*.5)}})()`,wc);
  wc.sendInputEvent({type:'mouseMove',x:h.x-120,y:h.y-70});await wait(200);K.menu('Inspect Fonts');await wait(800);for(let i=0;i<=8;i++){wc.sendInputEvent({type:'mouseMove',x:Math.round(h.x-120+120*i/8),y:Math.round(h.y-70+70*i/8)});await wait(90);}await wait(900);
  try{await snap('color-fonts-alt',frame(inView(t,{x:h.x-220,y:h.y-120,w:560,h:320}),30,[620,440]),{alt:'Inspect Fonts naming the headline’s typeface'});}finally{await key(wc,'Escape');await wait(300);}};
 scenes.preview=async()=>{const t=await show(/grove\.example\/$/,{space:'work'});K.menu('Device Preview');const pw=await until(()=>windowOf(/device-preview\.html/),8000);if(!pw)throw Error('no Device Preview window');await wait(600);
  const m=win.getBounds(),r=pw.getBounds(),w=Math.min(r.width,W-120),h=Math.min(r.height,H-60);pw.setBounds({x:Math.round(m.x+(W-w)/2),y:Math.round(m.y+(H-h)/2),width:w,height:h});pw.moveTop();pw.focus();await wait(3200);
  try{await snap('preview',frame(ofWindow(pw),18,[620,440]));}finally{try{pw.close();}catch{}await wait(400);}};
 // Find Tempo and Key: Prism listens to the tab for about twelve seconds, then the card at the foot of the sidebar answers.
 scenes.tempo=async()=>{const t=await show(/kettle\.example\/$/),wc=tabWC(t);{const r=await asPerson(wc,`(()=>{const a=document.getElementById('song');a.muted=false;a.currentTime=0;return a.play().then(()=>1,e=>String(e))})()`);if(r!==1)log('the song did not start:',r);}await wait(1200);
  {const bar=await beam('bpm'),found=await js(`[...document.querySelectorAll('.command-row strong')].some(x=>/tempo/i.test(x.textContent))`,bar.webContents).catch(()=>false);try{if(found)await snap('tempo-alt',frame(ofWindow(bar),36,[760,470]),{alt:'the command in Beam'});}finally{await key(bar.webContents,'Escape');await wait(500);}}
  try{const r=await Promise.race([action('tempo',{tabId:t.id}),wait(26000).then(()=>({phase:'slow'}))]);log('tempo',JSON.stringify({phase:r?.phase,bpm:r?.tempo?.bpm,key:r?.key?.name,reason:r?.reason}));await wait(900);
   const card=await box('#tempo-card'),sb=await K.SIDEBAR();await snap('tempo',frame(union(card,R(0,H-320,(sb?.w||260)+320,320)),0,[580,420]),{note:r?.phase==='done'?'':'the tab could not be heard here: '+(r?.reason||r?.phase||'no answer')});}
  finally{await action('tempo-dismiss').catch(()=>{});await fresh(t);}};

 // ---- safe · Staying safe
 // The Privacy Report needs something to report: the demo pages ask for scripts from made-up trackers (addresses
 // the built-in Shield rules recognise by their paths), Shield stops them, and the report counts what it stopped.
 const TRACKERS=[['pixelmoth','/pixel.gif?event=view'],['bannerfinch','/banners/728x90.js?slot=top'],['tallyhound','/collect?v=1&tid=1'],['bidbadger','/prebid.js?v=1'],['beaconbird','/beacon.js?v=1'],['statmagpie','/matomo.js?v=1'],['trackweasel','/fingerprint.js?v=1']];
 async function seedShield(){if(G.shielded)return;const plan={morning:[9,7,6,5,4,3,2],grove:[5,4,0,3,2,0,1],tapes:[4,0,3,0,2,2,0],kettle:[2,0,2,0,0,1,0]};
  for(const [name,counts] of Object.entries(plan)){const wc=tabWC(name==='grove'?G.t.grove:G.t[name]);if(!wc)continue;const list=[];counts.forEach((n,i)=>{for(let k=0;k<n;k++)list.push('https://'+TRACKERS[i][0]+'.example'+TRACKERS[i][1]+'&n='+k);});
   await js(`(${JSON.stringify(list)}).forEach(u=>{const e=document.createElement('script');e.src=u;e.async=true;document.head.append(e);});1`,wc).catch(e=>log('trackers',name,e.message));await wait(500);}
  await wait(1800);G.shielded=true;}
 scenes.shield=async()=>{await show(/morning\.example\/$/);await seedShield();const rep=await action('privacy-report',{span:7}).catch(()=>null);log('report',JSON.stringify({blocked:rep?.blocked,trackers:rep?.trackers,sites:rep?.sites}));
  const p=await prefs('blocking');await js(`document.getElementById('privacy-report')?.scrollIntoView({block:'start'});1`,p).catch(()=>{});await wait(900);
  await snap('shield',frame(ofPanel(),14),{note:rep?.blocked?'':'nothing was counted: the report is empty'});};
 // Private: a page in the Private space and the popover under its lock. The bypass helper is left off unless
 // PRISM_HANDBOOK_REAL_BYPASS=1, so nothing extra is started on the Mac.
 scenes.private=async()=>{await action('space','private');await wait(700);
  try{if(!process.env.PRISM_HANDBOOK_REAL_BYPASS)await ctx.privateController()?.setMode('direct').catch(e=>log('private direct',e.message));
   const t=ctx.makeTab('about:blank',true,'private');await until(()=>tabWC(t),5000);K.serve(tabWC(t).session);await tabWC(t).loadURL(U('lantern','/soup')).catch(e=>log('private load',e.message));await until(()=>!tabWC(t).isLoading(),8000);await wait(900);K.front();
   const sb=await K.SIDEBAR();await snap('private-alt',frame(R(0,0,(sb?.w||260)+360,430),0),{alt:'the Private space without its popover'});
   await sitePopover();await snap('private',frame(union(ofPanel(),R(0,0,(sb?.w||260),120)),22,[620,460]));}
  finally{ctx.toolWindows.closeAll();for(const t of allTabs().filter(x=>x.space==='private'))await action('close',t.id).catch(()=>{});await action('end-private').catch(()=>{});await action('space','personal');await wait(600);}};
 // The account picker: two saved accounts for the made-up site, offered on its sign-in form.
 scenes.passwords=async()=>{await show(/harbor\.example\/$/);
  if(!G.accounts){for(const [username,password] of [['mara@lantern.example','tide-Table-0631'],['m.quill@post.example','lamp-Room-1911']]){const r=await action('password-add',{url:U('harbor','/signin'),origin:'https://harbor.example',username,password}).catch(e=>({error:e.message}));if(r?.error)log('password-add',r.error);}G.accounts=true;}
  const t=await open(U('harbor','/signin'));try{const wc=tabWC(t);let seen=await until(()=>ctx.autofill.status().visible,5000);
   if(!seen){const b=await js(`(()=>{const r=document.querySelector('#email').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`,wc);wc.focus();for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,x:b.x,y:b.y,button:'left',clickCount:1});seen=await until(()=>ctx.autofill.status().visible,5000);}
   if(!seen)throw Error('the account picker did not show');await wait(900);const form=await js(`(()=>{const r=document.querySelector('form').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`,wc);
   const v=ctx.autofill.view?.()?.getBounds?.();await snap('passwords',frame(union(inView(t,form),v&&R(v.x,v.y,v.width,v.height)),30,[620,460]));}
  finally{ctx.autofill.dismiss?.();await action('close',t.id).catch(()=>{});await wait(400);}};
 scenes.site=async()=>{await show(/harbor\.example\/$/);await sitePopover();await snap('site',frame(ofPanel(),22,[620,460]));ctx.toolWindows.closeAll();};
 scenes.clear=async()=>{await show(/harbor\.example\/$/);await action('clear-data-open');const p=await until(()=>ctx.toolWindows.visible()&&panel(),6000);if(!p)throw Error('Settings did not open');await wait(1800);
  const sheet=await js(`(()=>{const e=[...document.querySelectorAll('dialog[open],.clear-data,.sheet,[role=dialog]')].filter(x=>x.getBoundingClientRect().width>200)[0];if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()`,p).catch(()=>null);
  try{await snap('clear',frame(sheet?inPanel(sheet):ofPanel(),sheet?40:14,[620,460]));}finally{await key(p,'Escape');await wait(300);ctx.toolWindows.closeAll();}};

 // ---- friends · Friends and helpers
 // Beam answering from an open tab. The answer is a stand-in written for the demo page it quotes (the tide table),
 // unless PRISM_HANDBOOK_REAL_AI=1 asks the Mac's own model.
 scenes.ai=async()=>{await show(/lantern\.example\/tides/);await wait(500);const ai=ctx.ai,keep={name:ai.beamName,grounded:ai.beamGrounded,plain:ai.beam},real=!!process.env.PRISM_HANDBOOK_REAL_AI;
  if(!real){ai.beamName=()=>'Apple Intelligence';const say='High water on Friday is at 06:31, and low water at 12:40. That is from the tide table you have open in Lantern Notes.';
   ai.beamGrounded=async(input,o)=>{const src=(input.sources||[]).filter(x=>/tide|lantern/i.test((x.title||'')+(x.url||'')+(x.text||'').slice(0,400))).slice(0,2);await wait(500);o?.onPartial?.({answer:say.slice(0,40)});await wait(400);return {run:'',answer:say,sources:src.map(x=>x.id)};};
   ai.beam=async()=>({run:'',answer:say});}
  try{const bar=await beam('when is high water on friday?');const w=bar.webContents;await wait(600);
   const row=await js(`(()=>{const r=[...document.querySelectorAll('.command-row')];const a=r.find(x=>/^Ask /.test(x.querySelector('strong')?.textContent||''))||r[0];a?.click();return a?.textContent||''})()`,w);log('ai row',String(row).slice(0,60));
   const done=await until(()=>js(`(()=>{const el=document.getElementById('command-answer');return !!el&&!el.hidden&&!el.classList.contains('thinking')&&el.textContent.length>20})()`,w).catch(()=>false),real?45000:10000);
   if(!done)throw Error('Beam gave no answer');await wait(900);const chips=await js(`document.querySelectorAll('.command-source').length`,w).catch(()=>0);
   try{await snap('ai',frame(ofWindow(bar),36,[760,470]),{note:real?'':'the answer is a stand-in'+(chips?'':' (no source chip showed)')});}finally{await key(w,'Escape');await wait(400);}}
  finally{ai.beamName=keep.name;ai.beamGrounded=keep.grounded;ai.beam=keep.plain;}};
 scenes.extensions=async()=>{await show(/harbor\.example\/$/);await prefs('extensions');await snap('extensions',frame(ofPanel(),14));};
 // A web panel: the made-up mail site in the strip beside the page.
 scenes.apps=async()=>{await show(/morning\.example\/$/);await action('web-panel',{command:'add',url:U('post','/'),name:'Post'});const ok=await until(()=>snapshot().sidePanel?.kind==='web',8000);if(!ok)throw Error('the web panel did not open');
  try{const wc=await until(()=>electron.webContents.getAllWebContents().find(w=>!w.isDestroyed()&&/post\.example/.test(w.getURL())&&!allTabs().some(t=>tabWC(t)===w)),6000);if(wc){K.serve(wc.session);if(!/Post/.test(wc.getTitle()||'')){wc.reload();await wait(1500);}}
   await wait(2200);const side=await box('#side-panel'),strip=await box('.web-panel-strip');await snap('apps',frame(union(side,strip),0,[620,560]));}
  finally{for(const x of snapshot().webPanels||[])await action('web-panel',{command:'remove',id:x.id}).catch(()=>{});await action('web-panel',{command:'close'}).catch(()=>{});await wait(600);}};
 scenes['move-in']=async()=>{await show(/harbor\.example\/$/);await prefs('imports');await snap('move-in',frame(ofPanel(),14),{note:'on the Mac this page names the browsers it finds: check that nothing personal shows'});};
 // ⌃Tab with pictures: every tab is visited once so it has its picture, then the switcher is held open.
 scenes.watch=async()=>{const pictures=ctx.tabPictures();await set('tabSwitcher',true);const order=['tides','lantern','kettle','tapes','morning','harbor'];
  for(const n of order){ctx.selectTab(G.t[n].id);await until(()=>tabWC(G.t[n])&&!tabWC(G.t[n]).isLoading(),8000);await until(()=>pictures.has(G.t[n].id),5000);await wait(250);}
  win.focus();pictures.press(1);const shown=await until(()=>pictures.window('switch')?.isVisible(),5000);if(!shown)throw Error('the switcher did not show');pictures.press(1);await wait(900);
  try{await snap('watch',frame(ofWindow(pictures.window('switch')),30,[760,420]));}finally{win.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape',modifiers:['control']});await until(()=>!pictures.isOpen(),3000);if(pictures.isOpen())pictures.key?.({type:'keyUp',key:'Control',control:false});await wait(300);}};
 // A video floating in picture in picture over another page.
 scenes.play=async()=>{const t=await show(/tapes\.example\/$/),wc=tabWC(t);await asPerson(wc,'window.playTape&&window.playTape();1');await until(()=>js(`(()=>{const v=document.querySelector('video');return !!v&&v.videoWidth>0&&!v.paused})()`,wc).catch(()=>false),6000);await wait(600);
  try{ctx.selectTab(G.t.harbor.id);const row=await until(()=>box('#media-row'),6000);await wait(700);if(row){const sb=await K.SIDEBAR();await snap('play-alt',frame(union(row,R(0,H-300,(sb?.w||260)+320,300)),0,[580,420]),{alt:'the player row in the sidebar while the video plays in another tab'});}
   const ok=await ctx.pip().enter(t);if(!ok)throw Error('picture in picture did not start');await wait(900);
   const pw=electron.BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&w.getTitle()==='Picture in Picture');if(!pw)throw Error('no picture in picture window');
   const m=win.getBounds(),w=440,h=Math.round(w*9/16);pw.setBounds({x:m.x+W-w-28,y:m.y+H-h-28,width:w,height:h});await wait(900);
   // Picture in picture can bring another app's windows forward on the Mac: put the stage back before the picture.
   await K.front();pw.moveTop();await wait(600);
   await snap('play',frame(ofWindow(pw),60,[700,460]),{note:MAC?'':'Linux draft: the floating window stays blank here'});}
  finally{await ctx.pip().end('close').catch?.(()=>{});await wait(500);await fresh(t);ctx.selectTab(G.t.harbor.id);}};

 // ---- Runner
 async function run(names){await world();const list=names&&names.length?names:Object.keys(scenes),res={};
  for(const n of list){if(!scenes[n]){res[n]='no such scene';continue;}const t0=Date.now();try{await calm();let late;await Promise.race([scenes[n](),new Promise((_,no)=>{late=setTimeout(()=>no(Error('gave up after two minutes')),120000);})]).finally(()=>clearTimeout(late));res[n]='ok '+((Date.now()-t0)/1000).toFixed(1)+'s';}catch(e){res[n]='FAILED '+String(e?.stack||e).split('\n').slice(0,3).join(' | ');}log(n,res[n]);}
  await calm().catch(()=>{});K.save(Object.fromEntries(Object.entries(res).filter(([n])=>scenes[n])));return res;}
 return {run,scenes,world,calm,cleanup,K,names:()=>Object.keys(scenes)};
};
