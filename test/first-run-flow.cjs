// First run (PRISM_TEST_FLOW=first-run-flow.cjs): prism. → What will you use Prism for → Bring your things (Arc card on
// a synthetic home) → Make it yours → Pick your favorites → You're all set. Screenshots of every step in light and dark go to reports/.
// Never reads the real browsers or Keychain.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const {dialog}=require('electron');
const migrate=require('../src/browser-migrate.cjs');const {fixture}=require('./import-fixture.cjs');const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,snapshot,settings,action,library,tabs,makeTab,selectTab})=>{const js=code=>win.webContents.executeJavaScript(code);
 const reports=path.resolve(__dirname,'../reports/first-run');fs.mkdirSync(reports,{recursive:true});const shot=async name=>{await delay(700);fs.writeFileSync(path.join(reports,name+'.png'),(await win.webContents.capturePage()).toPNG());};
 const {home,key}=fixture();process.env.PRISM_IMPORT_HOME=home;const original={box:dialog.showMessageBox,key:migrate.keychainKey};
 dialog.showMessageBox=async()=>({response:1});migrate.keychainKey=async()=>Buffer.from(key);
 const step=()=>js("document.getElementById('onboarding').dataset.step");const next=async()=>{const from=await step();await js("document.getElementById('setup-next').click()");for(let i=0;i<60&&await step()===from;i++)await delay(100);await delay(500);};
 try{settings.tourDone=false;const t=makeTab('data:text/html,<title>Home</title><body style="background:%23f6f4ef">');selectTab(t.id);await delay(600);
  for(const theme of (process.env.FIRST_RUN_THEMES||'light,dark').split(',')){
   library().bookmarks=library().bookmarks.filter(b=>!b.favorite);await action('set-setting',{key:'theme',value:theme});await delay(300);
   await js('showSetup()');await delay(300);assert.equal(await step(),'hello');assert.equal(await js("document.getElementById('setup-back').hidden"),true);assert.equal(await js("document.querySelector('#onboarding .fr-word').textContent"),'prism.');assert.match(await js("document.querySelector('#onboarding .fr-for').textContent"),/^for \S/);await shot(theme+'-1-hello');
   await next();assert.equal(await step(),'purpose');assert.equal(await js("document.querySelectorAll('#onboarding .fr-use').length"),6,'five uses and your own');
   // Light leaves the choice alone, so nothing changes; dark picks a use and gets its spaces, colour and favorites.
   if(theme==='dark'){await js("document.querySelector('#onboarding .fr-use[data-use=developers]').click()");await delay(500);assert.deepEqual(await js("[...document.querySelectorAll('#onboarding .fr-plan-space')].map(e=>e.textContent)"),['Code','Docs','Personal']);assert.equal(await js("document.querySelectorAll('#onboarding .fr-plan-tries li').length"),3);}
   await shot(theme+'-2-purpose');const before=snapshot().settings.spaces.map(s=>s.name).join();
   await next();assert.equal(await step(),'import');await delay(1200);const names=snapshot().settings.spaces.map(s=>s.name);
   if(theme==='dark'){for(const name of ['Code','Docs'])assert.ok(names.includes(name),'the setup made '+name+': '+names);assert.equal(snapshot().settings.setupPurpose,'developers');}else assert.equal(names.join(),before,'an untouched choice changes nothing');
   assert.equal(await js("!document.querySelector('#onboarding .fr-arc').hidden"),true,'Arc card shows when Arc is installed');
   assert.equal(await js("getComputedStyle(document.querySelector('#onboarding .import-source[data-browser=arc]')).display"),'none','Arc is not listed twice');await shot(theme+'-3-import');
   await next();assert.equal(await step(),'look');assert.equal(await js("document.querySelectorAll('#onboarding .fr-color').length"),6);
   assert.equal(await js("document.querySelector('#onboarding .fr-mode[aria-checked=true]').dataset.mode"),theme);await shot(theme+'-4-look');
   await next();assert.equal(await step(),'favorites',library().bookmarks.some(b=>b.favorite)?'favorites already exist':'');
   if(theme==='light'){await js("document.querySelectorAll('#onboarding .fr-site')[0].click();document.querySelectorAll('#onboarding .fr-site')[4].click()");assert.match(await js("document.getElementById('setup-next').textContent"),/Add 2 Favorites/);}
   else{assert.match(await js("document.getElementById('setup-next').textContent"),/Add 8 Favorites/,'the setup ticks its own sites');assert.match(await js("document.querySelector('#onboarding .fr-site').textContent"),/GitHub/);}
   await shot(theme+'-5-favorites');
   if(theme==='light'){await next();const favs=library().bookmarks.filter(b=>b.favorite).map(b=>b.url);assert.deepEqual(favs.sort(),['https://www.wikipedia.org/','https://www.youtube.com/']);
    await js("document.getElementById('setup-back').click()");for(let i=0;i<60&&await step()!=='favorites';i++)await delay(100);await delay(500);assert.equal(await step(),'favorites');await next();
    assert.equal(library().bookmarks.filter(b=>b.favorite).length,2,'going back and forward adds nothing twice');}
   else await next();
   assert.equal(await step(),'basics');assert.equal(await js("document.querySelector('#onboarding .fr-engine[aria-checked=true]').dataset.engine"),'google');await shot(theme+'-6-basics');await next();assert.equal(await step(),'done');assert.equal(await js("document.getElementById('setup-skip').hidden"),true);assert.equal(await js("document.getElementById('setup-tour').hidden"),false);await shot(theme+'-7-done');
   if(theme==='light'){const seen=await js("(()=>{const had=state.images,G='data:image/png;base64,iVBORw0KGgo=';state.images={...had,'https://www.google.com':{icon:G},'https://www.youtube.com':{icon:G}};const src=u=>symbol(u,'').src;const r=[src('https://www.google.com/maps'),src('https://www.google.com/'),src('https://www.youtube.com/'),PrismSetupIcons.src('maps'),PrismSetupIcons.src('google'),G];state.images=had;return r;})()");
    assert.equal(seen[0],seen[3],"Maps keeps its own icon when Google's has come");assert.equal(seen[1],seen[4]);assert.equal(seen[2],seen[5],"other sites show the site's own icon");}
   if(theme==='light'){await js("document.getElementById('setup-next').click()");await delay(500);assert.equal(snapshot().settings.onboardingComplete,true);assert.equal(await js('onboardingOpen'),false);assert.equal(await js('window.prismTour.isOpen()'),false,'tour is opt-in');}
   else{await js("document.getElementById('setup-tour').click()");for(let i=0;i<40&&!(await js('window.prismTour.isOpen()'));i++)await delay(100);assert.equal(await js('window.prismTour.isOpen()'),true,'Show Me Around starts the tour');await js("document.getElementById('tour').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");}
  }
  // With favorites already there (an import brought some), the favorites step is left out.
  await js('showSetup()');await delay(300);const ids=await js('setupSteps.map(s=>s.id).join()');assert.equal(ids,'hello,purpose,import,look,basics,done');
  // Turkish: the wordmark stays, the line under it and the screens are translated.
  await action('set-setting',{key:'language',value:'tr'});await delay(400);await js('showSetup()');await delay(400);assert.equal(await js("document.querySelector('#onboarding .fr-word').textContent"),'prism.');assert.match(await js("document.querySelector('#onboarding .fr-for').textContent"),/ için$/);await shot('tr-1-hello');
  await next();assert.equal(await js("document.getElementById('setup-title').textContent"),'Prism’i ne için kullanacaksın?');
  // The empty field shows examples in turn, each fading out for the next; a typed word stops that and sizes the field again.
  assert.equal(await js("document.getElementById('setup-own').placeholder"),'başka bir şey');for(let i=0;i<50&&await js("document.getElementById('setup-own').placeholder")==='başka bir şey';i++)await delay(100);
  assert.equal(await js("document.getElementById('setup-own').placeholder"),'oyuncular','the first example follows');assert.match(await js("document.getElementById('setup-own').style.width"),/^\d+px$/,'the line glides to the new length');
  // Your own words: the setup comes back for them (the model is a stand-in here) and Continue applies it.
  await js("(()=>{const i=document.getElementById('setup-own');i.value='fotoğrafçı';i.dispatchEvent(new Event('input',{bubbles:true}));})()");assert.equal(await js("document.getElementById('setup-own').style.width"),'');
  let waited=false;const typed=Date.now();for(let i=0;i<120&&!(await js("document.querySelectorAll('#onboarding .fr-plan-space').length"));i++){waited=waited||await js("document.querySelector('#onboarding .fr-plan-page').parentElement.dataset.mode")==='busy';await delay(50);}
  assert.ok(await js("document.querySelectorAll('#onboarding .fr-plan-space').length")>=2,'a setup for your own words');assert.equal(waited,false,'a field Prism knows is set up at once, with no wait for the model');assert.ok(Date.now()-typed<2500,'and it is there in a moment');
  // The words name a field Prism knows, so the small Prism shows that field's own sites, with the icons the setup brought along.
  const own=await js("[...document.querySelectorAll('#onboarding .fr-plan-sites > *')].map(s=>s.dataset.url||'')");assert.ok(own.some(u=>/lightroom\.adobe/.test(u))&&own.some(u=>/pixieset/.test(u)),'photographers get their own sites: '+own);
  assert.equal(await js("[...document.querySelectorAll('#onboarding .fr-plan-sites > *')].every(s=>!s.dataset.url||!!s.firstElementChild)"),true,'every site has a picture or its letter');await shot('tr-2-purpose-own');
  await next();assert.equal(await js("document.getElementById('setup-title').textContent"),'Eşyalarını getir');assert.equal(snapshot().settings.setupPurpose,'custom');assert.equal(snapshot().settings.setupLabel,'fotoğrafçı');await shot('tr-3-import');
  // Arc: one button brings every profile over, then the Moving from Arc page opens after setup.
  await js("document.querySelector('#onboarding .fr-arc .primary').click()");for(let i=0;i<40&&!(await js('arcMoved'));i++)await delay(150);assert.equal(await js('arcMoved'),true,'Arc import finished: '+await js("document.querySelector('#onboarding .fr-arc-status').textContent"));
  await shot('tr-3-import-arc-done');await js("document.getElementById('setup-skip').click()");for(let i=0;i<40&&!tabs.some(x=>/arc/.test(x.url||''));i++)await delay(100);assert.ok(tabs.some(x=>/arc/.test(x.url||'')),'Moving from Arc opens');
  await action('set-setting',{key:'language',value:'en'});
  console.log('FIRST RUN FLOW OK');
 }catch(error){console.error(error);process.exitCode=1;}
 finally{dialog.showMessageBox=original.box;migrate.keychainKey=original.key;app.exit(process.exitCode||0);}
};
