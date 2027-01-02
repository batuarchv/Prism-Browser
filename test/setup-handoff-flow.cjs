// The end of setup in the real app: PRISM_TEST_FLOW=setup-handoff-flow.cjs with PRISM_TEST_WELCOME=1. On a Mac the window
// once grew while the page was held up making its glass, and stood there half empty for a second. So: the glass is ready
// before the last page is left, a page that is held up holds the window too, and no picture is drawn twice.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,snapshot})=>{const check=name=>console.log('ok - '+name);const js=c=>win.webContents.executeJavaScript(c,true);
 const until=async(f,what,ms=Number(process.env.SLOW)||6000)=>{for(const end=Date.now()+ms;Date.now()<end;await wait(30))if(await f())return;throw Error('Waited for: '+what);};
 const errors=[];win.webContents.on('console-message',e=>{if(e.level==='error'&&!/^ResizeObserver loop/.test(e.message))errors.push(e.message);});
 const sizes=[],real=win.setBounds.bind(win);win.setBounds=(b,animate)=>{sizes.push({at:performance.now(),...b,animate:!!animate});real(b,animate);};
 try{await until(()=>js("!!document.getElementById('onboarding')&&!document.getElementById('onboarding').hidden"),'setup');
  // No graphics chip in the cloud: let the processor draw the glass, unless this run has no WebGL at all.
  await js('PrismLive.shared.soft=true;PrismLive.shared.failed=false;0');await wait(2500);
  const step=()=>js("document.getElementById('onboarding').dataset.step"),at=()=>win.getBounds();
  await until(()=>js("setupIntro==='done'||setupIntro===''"),'the arrival to end',15000);
  const seen=[];for(let i=0;i<9&&await step()!=='done';i++){const from=await step();seen.push(from);await js("document.getElementById('setup-next').click()");await until(async()=>await step()!==from,'the page after '+from);await wait(250);}
  assert.equal(await step(),'done',seen.join());const small=at();
  await until(()=>js('PrismLive.ready()'),'the glass is made ready while setup stands still',9000);const live=await js('!PrismLive.shared.failed');
  assert.equal(await js('PrismLive.shared.held'),true);assert.equal(await js("PrismTick.stats().state")!=='none',true,'so is the sound');check('the glass and the sound are ready before the last page is left'+(live?'':' (no WebGL here)'));
  // Every picture the page draws on the way, and a hold-up of .7 s as soon as the move has begun.
  await js(`window.__log=[];window.__held=null;{const run=()=>{const s=document.getElementById('onboarding'),w=document.getElementById('welcome');if(s.dataset.leaving!==undefined||s.hidden)__log.push([Date.now(),innerWidth,w.dataset.landing||'',s.hidden]);
    if(!__held&&__log.length===4){const a=Date.now();while(Date.now()-a<700);__held=[a,Date.now()];}if(__log.length<900)requestAnimationFrame(run);};requestAnimationFrame(run);}0`);
  const offset=Date.now()-performance.now();await js("document.getElementById('setup-next').click();document.getElementById('setup-next').click();0");await until(()=>js("document.getElementById('onboarding').hidden"),'setup leaves');await wait(700);
  const [log,held]=await js('[__log,__held]');assert.ok(held);for(const s of sizes)s.at+=offset;const after=sizes.filter(s=>s.width>small.width);
  assert.ok(after.length>=3,'in steps: '+after.length);assert.ok(sizes.every(s=>!s.animate),'never by the system');
  const during=after.filter(s=>s.at>held[0]+60&&s.at<held[1]);assert.ok(during.length<=1,'held up with the page: '+during.length);
  const full=at();assert.ok(full.width>small.width&&full.height>small.height);assert.deepEqual({width:after.at(-1).width,height:after.at(-1).height},{width:full.width,height:full.height});check(`the window grows with the page (${after.length} steps, none while the page is held up)`);
  let width=0;for(const [,w]of log){assert.ok(w>=width,'never smaller again');width=w;}assert.equal(width,(await js('innerWidth')));assert.equal(snapshot().settings.onboardingComplete,true);assert.equal(await js('PrismLive.shared.held'),false,'graphics memory can be given back');
  // (A machine that draws very few pictures can see the light and the landing in one.)
  assert.match(log.map(l=>l[2]).filter((x,i,a)=>x!==a[i-1]).join(),/^wait(,light)?,$/,'the light waits, comes, and stays');check('one light, once');
  // A site whose icon arrives now is drawn anew: it keeps its place in time instead of fading in again, and its place on
  // the page instead of flying in from the corner.
  await wait(900);if(snapshot().bookmarks.some(b=>b.favorite)){await js("window.__tile=document.querySelector('#home-favorites .home-favorite');0");await js(`window.__way=[];{const sites=()=>[...document.querySelectorAll('#home-favorites .home-favorite:not(.off)')].map(e=>getComputedStyle(e).transform).join();window.__stood=sites();let n=0;const look=()=>{const t=document.querySelector('#home-favorites .home-favorite');if(t!==__tile){__way.push(sites());if(++n>12)return;}requestAnimationFrame(look);};look();}0`);
   const one=snapshot().bookmarks.find(b=>b.favorite);await action('save-bookmark',{...one,title:'Renamed'});await until(()=>js("document.querySelector('#home-favorites .home-favorite')!==__tile"),'the sites drawn anew');await js('new Promise(r=>requestAnimationFrame(r))');
   const now=await js("(()=>{const t=document.querySelector('#home-favorites .home-favorite'),el=t.querySelector('.bookmark-title');return {anew:t!==__tile,seen:getComputedStyle(el).opacity,playing:el.getAnimations().filter(a=>a.playState==='running').length};})()");
   assert.deepEqual(now,{anew:true,seen:'1',playing:0});check('a site drawn anew does not fade in again');
   await until(()=>js('__way.length>12'),'the pictures after it');const [stood,way]=await js('[__stood,__way]');assert.ok(stood.includes('matrix'));assert.deepEqual([...new Set(way)],[stood],'every site stays where it stood');check('nor does it fly in');}
  assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,steps:after.length,live}));
 }catch(e){console.error(e);console.log(JSON.stringify({passed:false,errors}));process.exitCode=1;}app.exit(process.exitCode||0);};
