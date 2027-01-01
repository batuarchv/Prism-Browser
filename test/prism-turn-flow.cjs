// The start page's prism turned by hand in the real app (PRISM_TEST_FLOW=prism-turn-flow.cjs): a drag, a press, two
// fingers, the arrow keys, typing, a new tab, Reduce Motion. PRISM_TURN_SHOTS=<folder> keeps pictures of one step.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,snapshot,library})=>{
 const check=name=>console.log('ok -',name),js=code=>win.webContents.executeJavaScript(code);
 const until=async(f,what,ms=8000)=>{const end=Date.now()+ms;for(;;){try{const v=await f();if(v)return v;}catch{}if(Date.now()>end)throw Error('Timed out: '+what);await delay(30);}};
 const shots=process.env.PRISM_TURN_SHOTS,shot=async name=>{if(shots)fs.writeFileSync(path.join(shots,name+'.png'),(await win.webContents.capturePage()).toPNG());};
 const order=()=>js(`[...document.querySelectorAll('#welcome :is(.home-favorite,.start-site):not(.off)')].sort((a,b)=>parseFloat(a.style.getPropertyValue('--y'))-parseFloat(b.style.getPropertyValue('--y'))).map(e=>e.querySelector('.bookmark-title,.start-site-title').textContent)`);
 const calm=()=>until(()=>js(`!document.getElementById('welcome').hasAttribute('data-turning')`),'at rest');
 const send=e=>win.webContents.sendInputEvent(e),turn=(list,by)=>list.map((_,i)=>list[((i-by)%list.length+list.length)%list.length]);
 win.webContents.on('console-message',e=>{if(e.level==='error')console.log('page:',e.message);});
 try{
  await js('finishSetup()').catch(()=>{});win.setContentSize(1240,820);win.show();await js(`window.ticks=[];{const p=PrismTick.play;PrismTick.play=how=>{ticks.push(how);return p(how);};}0`);
  for(const name of ['Arxiv','Behance','Cosmos','Dribbble','Etsy'])await action('save-bookmark',{title:name,url:'https://'+name.toLowerCase()+'.example/',favorite:true});
  await action('new');await until(async()=>(await order()).length===5,'five places');await delay(900);const first=await order();assert.equal(first[0],'Arxiv');
  const grip=await js(`(()=>{const r=document.querySelector('.fan-grip').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),w:r.width};})()`),px=await js(`Math.max(54,Math.min(92,parseFloat(document.getElementById('welcome').style.getPropertyValue('--fan-size'))*.3))`);
  const at=x=>({x:Math.round(grip.x+x),y:grip.y});await shot('0-rest');
  await js('PrismLive.warm()');
  // A drag: part of a step follows the hand and changes nothing yet; past half way it is one step, with one tick.
  send({type:'mouseMove',...at(0)});send({type:'mouseDown',button:'left',clickCount:1,...at(0)});for(let i=1;i<=6;i++){send({type:'mouseMove',button:'left',modifiers:['leftButtonDown'],...at(px*.3*i/6)});await delay(16);}await delay(60);
  assert.equal(await js('ticks.length'),0);assert.ok(await js(`document.getElementById('welcome').hasAttribute('data-turning')`));await shot('1-third');
  // Without a graphics chip the picture stays and only the sites move.
  const gl=await js('!PrismLive.shared.failed');if(gl)assert.equal(await js(`!!document.querySelector('.fan canvas.prism-live')`),true,'the glass is live while it turns');else console.log('no WebGL here: the glass stays a picture');
  for(let i=1;i<=6;i++){send({type:'mouseMove',button:'left',modifiers:['leftButtonDown'],...at(px*(.3+.35*i/6))});await delay(16);}await until(()=>js('ticks.length===1'),'one tick past half way');await shot('2-past-half');
  for(let i=0;i<8;i++){send({type:'mouseMove',button:'left',modifiers:['leftButtonDown'],...at(px*(.65-(i%2)*.1))});await delay(16);}assert.equal(await js('ticks.length'),1,'a hand resting on the edge does not tick again');
  await delay(120);send({type:'mouseUp',button:'left',clickCount:1,...at(px*.6)});await calm();assert.deepEqual(await order(),turn(first,1),'each site is one place further, the last one came round to the top');check('a drag turns it one step');await shot('3-after');
  assert.equal(await js(`document.querySelectorAll('.fan-rays>i').length`),5,'one ray for each place again');assert.equal(await js(`[...document.querySelectorAll('.fan-rays>i,#welcome .home-favorite:not(.off)')].every(e=>!e.style.opacity)`),true);
  await delay(300);assert.equal(await js(`!!document.querySelector('.fan canvas.prism-live')`),false,'at rest it is a still picture');
  // The other way, and a press.
  send({type:'mouseMove',...at(0)});send({type:'mouseDown',button:'left',clickCount:1,...at(0)});for(let i=1;i<=10;i++){send({type:'mouseMove',button:'left',modifiers:['leftButtonDown'],...at(-px*2*i/10)});await delay(16);}await delay(120);send({type:'mouseUp',button:'left',clickCount:1,...at(-px*2)});await calm();
  assert.deepEqual(await order(),turn(first,-1),'two steps back');assert.equal(await js('ticks.length'),3);check('and back');
  send({type:'mouseMove',...at(0)});send({type:'mouseDown',button:'left',clickCount:1,...at(0)});send({type:'mouseUp',button:'left',clickCount:1,...at(0)});await until(()=>js('ticks.length===4'),'a press ticks');await calm();assert.deepEqual(await order(),first);assert.equal(await js(`document.activeElement.id`),'search','the field keeps the caret');check('a press is one step');
  // Letting go over the light, with every site in its place, ends the turn: it must not open the site that light leads to.
  {const out=Math.round(Math.ceil((grip.w/2+20)/px)*px),tab=await js('state.activeId'),count=await js('state.tabs.length');send({type:'mouseMove',...at(0)});send({type:'mouseDown',button:'left',clickCount:1,...at(0)});for(let i=1;i<=10;i++){send({type:'mouseMove',button:'left',modifiers:['leftButtonDown'],...at(out*i/10)});await delay(16);}await delay(120);send({type:'mouseUp',button:'left',clickCount:1,...at(out)});await calm();await delay(300);
   assert.equal(await js('state.tabs.length'),count,'no site opened');assert.equal(await js('state.activeId'),tab);assert.equal(await js(`document.getElementById('welcome').hidden`),false);assert.notDeepEqual(await order(),first);check('letting go over the light opens nothing');
   for(let i=0;i<6&&JSON.stringify(await order())!==JSON.stringify(first);i++){await js('prismTurner.nudge(1)');await delay(60);await calm();}assert.deepEqual(await order(),first);await js('ticks.length=4;0');
   // A plain press on the light still opens it.
   send({type:'mouseMove',...at(out)});send({type:'mouseDown',button:'left',clickCount:1,...at(out)});send({type:'mouseUp',button:'left',clickCount:1,...at(out)});await until(async()=>await js('state.activeId')!==tab||await js('state.tabs.length')!==count||await js(`document.getElementById('welcome').hidden`),'a press on the light opens its site');check('a press on the light opens its site');
   await action('new');await until(async()=>JSON.stringify(await order())===JSON.stringify(first)&&!await js(`document.getElementById('welcome').hidden`),'the start page again');await delay(900);}
  // Two fingers, over the sites as well; the search field's side of the page stays out of it.
  const wheel=(x,y,dx,dy)=>send({type:'mouseWheel',x,y,deltaX:dx,deltaY:dy,canScroll:true});
  for(let i=0;i<6;i++){wheel(120,grip.y+200,30,0);await delay(16);}await delay(200);assert.deepEqual(await order(),first);
  for(let i=0;i<5;i++){wheel(grip.x+300,grip.y,px/4,0);await delay(16);}await until(()=>js('ticks.length===5'),'a swipe ticks');await calm();assert.deepEqual(await order(),turn(first,1));check('two fingers');
  // The arrow keys turn it without a sound.
  const key=k=>js(`{const f=document.getElementById('search');f.focus();f.dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true,cancelable:true}));}`);
  await key('ArrowLeft');await calm().then(()=>delay(60)).then(calm);assert.deepEqual(await order(),first);assert.equal(await js('ticks.length'),5);check('the arrow keys, quietly');
  // While something is typed the turn goes through the answers and stops at their ends.
  const type=text=>js(`(()=>{const f=document.getElementById('search');f.focus();f.value=${JSON.stringify(text)};f.dispatchEvent(new Event('input',{bubbles:true}));})()`),lit=()=>js(`[...document.querySelectorAll('.fan-answer')].findIndex(a=>a.classList.contains('lit'))`);
  await type('e');await until(async()=>await js(`document.querySelectorAll('.fan-answer').length`)>2,'answers');assert.equal(await lit(),0);
  const pull=async by=>{send({type:'mouseMove',...at(0)});send({type:'mouseDown',button:'left',clickCount:1,...at(0)});for(let i=1;i<=6;i++){send({type:'mouseMove',button:'left',modifiers:['leftButtonDown'],...at(by*i/6)});await delay(16);}await delay(120);send({type:'mouseUp',button:'left',clickCount:1,...at(by)});await delay(500);};
  await pull(-px);assert.equal(await lit(),1,'the next answer lies ahead');await pull(px*2);assert.equal(await lit(),0);assert.equal(await js('ticks.length'),7,'no tick where there is nothing further');await key('ArrowDown');await delay(400);assert.equal(await lit(),1);assert.equal(await js('ticks.length'),7);
  await type('');await until(async()=>(await order()).length===5,'the places again');assert.deepEqual(await order(),first,'the answers did not move the sites');check('typing');
  // More sites than places: they come round.
  for(const name of ['Figma','Github','Hulu','Imdb','Jstor','Kagi'])await action('save-bookmark',{title:name,url:'https://'+name.toLowerCase()+'.example/',favorite:true});await action('new');
  await until(async()=>(await order()).length===9,'nine places');const nine=await order();assert.ok(!nine.includes('Kagi'));await pull(px);await calm();assert.deepEqual(await order(),['Kagi',...nine.slice(0,8)],'the next one comes in at the top');await shot('4-more');
  const saved=library().bookmarks.filter(b=>b.favorite).map(b=>b.title);assert.deepEqual(saved.slice(0,3),['Arxiv','Behance','Cosmos'],'the favorites keep their own order');await action('new');await delay(500);assert.deepEqual(await order(),nine,'a new tab starts from the beginning');check('sites that did not fit come round');
  // Reduce Motion: the same steps, nothing in between, the glass stays still.
  await action('set-setting',{key:'reduceMotion',value:true});await until(()=>js(`document.documentElement.dataset.motion==='reduced'`),'Reduce Motion');await pull(px);assert.deepEqual(await order(),['Kagi',...nine.slice(0,8)]);assert.equal(await js(`!!document.querySelector('.fan canvas.prism-live')`),false);check('Reduce Motion');
  console.log(JSON.stringify({passed:true,audio:await js('PrismTick.stats()')}));app.exit(0);
 }catch(error){console.error(error);console.log(await js(`JSON.stringify({turn:prismTurner?.stats(),ticks:ticks.length})`).catch(()=>''));app.exit(1);}
};
