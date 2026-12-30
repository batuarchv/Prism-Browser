// The first launch (PRISM_TEST_FLOW=welcome-launch-flow.cjs PRISM_TEST_WELCOME=1, with PRISM_TEST_STAGE=1 for the stage and
// PRISM_TEST_LANGUAGES=tr-TR,en for a Turkish computer):
// setup runs in a small window in the middle of the screen, the stage hands its logo over, the chosen use becomes spaces
// and a colour, and the window grows into the browser at the end. Screenshots go to reports/welcome/.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const {screen}=require('electron');
const {SIZE,compactFrame}=require('../src/welcome-flow.cjs');const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,snapshot,settings,library})=>{const js=code=>win.webContents.executeJavaScript(code);
 const reports=path.resolve(__dirname,'../reports/welcome');fs.mkdirSync(reports,{recursive:true});const shot=async(name,wait=600)=>{await delay(wait);fs.writeFileSync(path.join(reports,name+'.png'),(await win.webContents.capturePage()).toPNG());};
 const until=async(test,ms,what)=>{const end=Date.now()+ms;while(Date.now()<end){if(await test())return;await delay(100);}assert.fail('timed out: '+what);};
 const step=()=>js("document.getElementById('onboarding').dataset.step");const next=async()=>{const from=await step();await js("document.getElementById('setup-next').click()");for(let i=0;i<60&&await step()===from;i++)await delay(100);await delay(700);};
 const staged=process.env.PRISM_TEST_STAGE==='1';
 try{assert.equal(process.env.PRISM_TEST_WELCOME,'1','run with PRISM_TEST_WELCOME=1');assert.equal(settings.onboardingComplete,false);
  // The window is the small setup window, centred and fixed in size.
  const area=screen.getDisplayMatching(win.getBounds()).workArea,want=compactFrame(area),b=win.getBounds();
  assert.deepEqual({width:b.width,height:b.height},{width:Math.min(SIZE.width,area.width),height:Math.min(SIZE.height,area.height)});assert.ok(Math.abs(b.x-want.x)<=2&&Math.abs(b.y-want.y)<=2,'centred: '+JSON.stringify(b));
  assert.equal(win.isResizable(),false);assert.equal(snapshot().welcome.compact,true);
  await until(()=>js("typeof onboardingOpen!=='undefined'&&onboardingOpen"),8000,'setup opens');assert.equal(await js('document.documentElement.dataset.welcome'),'window');
  // The stage lands the logo and the window becomes visible; without a stage it is simply there.
  if(staged)assert.ok(['pending','landed'].includes(snapshot().welcome.stage),'stage runs: '+snapshot().welcome.stage);else assert.equal(snapshot().welcome.stage,'none');
  await until(()=>snapshot().welcome.stage!=='pending',14000,'the stage lands');await until(()=>win.getOpacity()===1,2000,'the window is shown');
  await until(async()=>['play','done',undefined].includes(await js("document.getElementById('onboarding').dataset.intro")),3000,'the intro plays');
  assert.equal(await step(),'hello');assert.equal(await js("document.querySelector('#onboarding .fr-word').textContent"),'prism.');
  assert.match(await js("getComputedStyle(document.querySelector('#onboarding .fr-word')).fontFamily"),/Prism Sans/);assert.equal(await js("document.fonts.check('650 88px \"Prism Sans\"')"),true,'Prism Sans is loaded');
  await shot('1-hello',2600);
  // The line under the wordmark keeps changing.
  const word=()=>js("document.querySelector('#onboarding .fr-roll-word.on')?.textContent");const first=await word();await until(async()=>await word()!==first,4000,'the line changes');
  await next();assert.equal(await step(),'purpose');assert.equal(await js("document.querySelectorAll('#onboarding .fr-use').length"),6);
  await js("document.querySelector('#onboarding .fr-use[data-use=designers]').click()");await until(()=>js("document.querySelectorAll('#onboarding .fr-plan-space').length===3"),3000,'the plan shows three spaces');await shot('2-purpose');
  await next();assert.equal(await step(),'import');const state=snapshot();
  const tr=/^tr/.test(process.env.PRISM_TEST_LANGUAGES||'');assert.equal(state.settings.language,tr?'tr':'en','setup speaks the computer’s language');
  assert.deepEqual(state.settings.spaces.map(s=>s.name),tr?['Stüdyo','İlham','Kişisel']:['Studio','Inspiration','Personal']);assert.equal(state.settings.setupPurpose,'designers');await shot('3-import');
  await next();assert.equal(await step(),'look');await next();assert.equal(await step(),'favorites');
  assert.equal(await js("document.querySelectorAll('#onboarding .fr-site.on, #onboarding .fr-site[aria-checked=true], #onboarding .fr-site[aria-pressed=true]').length")>0,true,'the setup ticks its favorites');await shot('4-favorites');
  await next();assert.equal(await step(),'basics');assert.equal(await js("document.querySelector('#onboarding .fr-engine[aria-checked=true]').dataset.engine"),'google');await shot('5-basics');await next();assert.equal(await step(),'done');await shot('6-done');
  // Start Browsing: the small window grows into the browser.
  await js("document.getElementById('setup-next').click()");await until(()=>snapshot().settings.onboardingComplete===true,3000,'setup finishes');
  await until(()=>{const now=win.getBounds();return now.width>b.width&&now.height>b.height;},4000,'the window grows');assert.equal(win.isResizable(),true);assert.equal(snapshot().welcome.compact,false);
  await until(()=>js("!onboardingOpen&&document.getElementById('onboarding').hidden"),8000,'setup closes');assert.ok(library().bookmarks.some(x=>x.favorite),'favorites were added');await shot('7-browser',900);
  console.log('WELCOME LAUNCH FLOW OK'+(staged?' (stage)':''));
 }catch(error){console.error(error);process.exitCode=1;}finally{app.exit(process.exitCode||0);}
};
