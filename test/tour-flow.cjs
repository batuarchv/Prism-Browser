// 0.46 tour (smoke profile), reached from Help after the first run: Show Me Around begins the tour,
// the tour spotlights real controls with a card beside each, moves with Next/Back/arrow keys and ends with Esc.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,snapshot,settings,action,makeTab,selectTab})=>{const js=code=>win.webContents.executeJavaScript(code);
 const reports=path.resolve(__dirname,'../reports');fs.mkdirSync(reports,{recursive:true});const shot=async name=>{await delay(550);fs.writeFileSync(path.join(reports,name+'.png'),(await win.webContents.capturePage()).toPNG());};
 try{settings.tourDone=false;const t=makeTab('data:text/html,<title>Home</title><body style="background:%23f6f4ef">');selectTab(t.id);await delay(800);
  await js('showSetup()');for(let i=0;i<24&&await js("document.getElementById('onboarding').dataset.step!=='done'");i++){await js("document.getElementById('setup-next').click()");await delay(300);}
  assert.equal(await js("document.getElementById('setup-skip').hidden"),true,'All set is the last step');await shot('welcome-done');
  await js("document.getElementById('setup-next').click()");for(let i=0;i<50&&await js('onboardingOpen');i++)await delay(100);assert.equal(snapshot().settings.onboardingComplete,true);await action('tour');await delay(400);
  assert.equal(await js('window.prismTour.isOpen()'),true,'Show Me Around starts the tour');const steps=await js('window.prismTour.steps()');console.log('tour steps',steps.join(' | '));
  assert.ok(steps.length>=6&&steps[0]==='#address-form'&&steps.includes('Lens')&&steps.includes('.space-switcher')&&steps.includes('Boards'),'steps');
  const box=sel=>js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
  for(let i=0;i<steps.length;i++){await delay(500);await shot('tour-'+(i+1));const card=await box('#tour .tour-card'),win2=await js('({w:innerWidth,h:innerHeight})');
   assert.ok(card.x>=0&&card.y>=0&&card.x+card.w<=win2.w+1&&card.y+card.h<=win2.h+1,'card on screen at step '+(i+1)+': '+JSON.stringify(card));
   // The ring keeps the same gap (2–6 px) on all four sides, also at the window's edge (0.1 Beta fix: Downloads sat low).
   if(/^[#.]/.test(steps[i])){const spot=await box('#tour .tour-spot'),el=await box(steps[i]);const sides=[el.x-spot.x,spot.x+spot.w-(el.x+el.w),el.y-spot.y,spot.y+spot.h-(el.y+el.h)];
    assert.ok(Math.max(...sides)-Math.min(...sides)<1.5&&Math.min(...sides)>=1.5&&Math.max(...sides)<=6.5,'even ring around '+steps[i]+': '+JSON.stringify({spot,el,sides}));}
   assert.equal(await js("document.querySelector('#tour .tour-count').textContent"),(i+1)+' of '+steps.length);
   if(i===1){await js("document.getElementById('tour').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))");assert.equal(await js("document.querySelector('#tour .tour-count').textContent"),'1 of '+steps.length,'← goes back');await js("document.getElementById('tour').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");}
   if(i<steps.length-1)await js("document.querySelector('#tour .tour-next').click()");}
  assert.equal(await js("document.querySelector('#tour .tour-next').textContent"),'Discover Prism','the last card hands over to Discover Prism');await js("document.querySelector('#tour .tour-next').click()");await delay(600);
  assert.ok(snapshot().tabs.some(t=>t.url==='prism-notes://discover'),'Discover Prism opens in a tab');
  assert.equal(await js('window.prismTour.isOpen()'),false);assert.equal(snapshot().settings.tourDone,true);
  // Help → Show Me Around (the action) brings it back, and Esc ends it.
  await action('tour');await delay(300);assert.equal(await js('window.prismTour.isOpen()'),true,'Show me around reopens');
  await js("document.getElementById('tour').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");await delay(200);assert.equal(await js('window.prismTour.isOpen()||!!window.tourOpen'),false,'Esc ends the tour');
  console.log('TOUR FLOW OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}};
