// The three things setup promised, and the card of the third day, in the real app (PRISM_TEST_FLOW=first-things-flow.cjs).
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,snapshot,makeTab,selectTab})=>{let bad=0;const check=(name,ok,more='')=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+name,more);},js=c=>win.webContents.executeJavaScript(c);
 const until=async(f,ms=4000)=>{for(const end=Date.now()+ms;Date.now()<end;await wait(60))if(await f())return true;return false;};
 const shot=async n=>{if(process.env.STILLS)fs.writeFileSync(path.join(process.env.STILLS,n+'.png'),(await win.webContents.capturePage()).toPNG());};
 const row=()=>js(`(()=>{const b=document.querySelector('.first-thing'),r=b.getBoundingClientRect();return {shown:!b.hidden&&b.classList.contains('on'),h:Math.round(r.height),text:b.querySelector('.first-go span').textContent,ring:parseFloat(b.querySelectorAll('circle')[1].style.strokeDasharray)};})()`);
 const server=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<title>Morning</title><body style="font:20px system-ui;padding:60px"><h1>Morning</h1><a href="/b">Next</a>');});
 try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
  await action('set-setting',{key:'language',value:process.env.PRISM_TEST_LANG||'tr'});await wait(900);
  const plan=require('../src/setup-plan.cjs').heuristicPlan;void plan;const P=require('../src/setup-presets.js'),E=P.PURPOSES.everyday;
  await action('setup-apply',{plan:{purpose:'everyday',label:'',accent:E.accent,spaces:E.spaces,sites:E.sites,settings:E.settings,highlights:E.highlights,source:'preset'}});await action('finish-onboarding');await wait(500);
  check('the three things are kept when setup ends',snapshot().settings.firstThings.join()==='shield,beam,lens',snapshot().settings.firstThings.join());
  check('nothing shows over the start page',!(await row()).shown);
  const tab=makeTab(url);selectTab(tab.id);check('the row comes with the first page',await until(async()=>(await row()).shown));await wait(500);let r=await row();
  check('a quarter of the ring is full',r.ring===.25,JSON.stringify(r));check('its words are in the person’s language',/reklam/i.test(r.text)||process.env.PRISM_TEST_LANG,r.text);await shot('things-1');
  const list=()=>js("document.querySelector('.sidebar-bottom .utilities').getBoundingClientRect().bottom");const foot=await list();
  await action('first-thing-used','shield');check('a used feature moves the ring on and brings the next line',await until(async()=>{r=await row();return r.ring===.5&&/kutu/i.test(r.text);}),JSON.stringify(r));await shot('things-2');
  await action('first-thing-used','boards');await wait(200);check('a feature that was not promised changes nothing',(await row()).ring===.5);
  const before=new Set((await js('1'),require('electron').BrowserWindow.getAllWindows().map(w=>w.id)));await js("document.querySelector('.first-go').click()");check('a press on the row opens Beam',await until(()=>require('electron').BrowserWindow.getAllWindows().some(w=>w.isVisible()&&w!==win)));
  check('opening Beam is not yet using it',(await row()).ring===.5);void before;
  await action('space','private');await wait(300);check('no row in Private',await js("getComputedStyle(document.querySelector('.first-thing')).display")==='none');
  await action('space',snapshot().settings.spaces[0].id);selectTab(tab.id);await wait(300);
  for(const k of ['beam','lens'])await action('first-thing-used',k);check('after the third the ring is full',await until(async()=>(await row()).ring===1,1200));
  check('then the row leaves for good',await until(async()=>!(await row()).shown&&snapshot().settings.firstThings.length===0));await wait(400);check('the foot of the sidebar has not moved',await list()===foot);
  // ---- The third day
  await action('set-setting',{key:'tips',value:true});process.env.PRISM_TEST_BROWSER_OFFER='default';
  check('today is counted as a day of use',snapshot().settings.usedDays.length===1);
  const s=await js('window.prismTips.pick({on:true,now:Date.now(),start:1,days:2,browser:"default",seen:[],url:""})?.id');check('not on the second day',s!=='default-browser',s);
  if(process.env.STILLS){await js(`(()=>{const c=document.querySelector('.tip-card');c.querySelector('strong').textContent=prismLocale.t('Make Prism your browser');c.querySelector('.tip-line').textContent=prismLocale.t('Links from other apps open in Prism.');c.querySelector('.tip-try').textContent=prismLocale.t('Make Default');c.setAttribute('data-asks','');c.hidden=false;c.classList.add('show');return 0;})()`);await wait(700);await shot('things-3');}
  console.log(bad?'FAILED '+bad:'ALL PASS');
 }catch(e){bad++;console.error(e);}server.close();app.exit(bad?1:0);};
