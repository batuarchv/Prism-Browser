// The start page of 0.1.1 as it is used (PRISM_TEST_FLOW=start-page-flow.cjs): the caret is ready, typing answers from
// tabs, favorites, history and sums, Enter opens what lies straight ahead, a ray opens its site, pages left half way are
// one press away, and Private, small windows and cards behave.
const assert=require('node:assert/strict'),http=require('node:http');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,selectTab,tabs,snapshot})=>{
 const checks=[],check=name=>{checks.push(name);console.log('ok -',name);};
 const until=async(f,what,ms=8000)=>{const end=Date.now()+ms;for(;;){try{const v=await f();if(v)return v;}catch{}if(Date.now()>end)throw Error('Timed out: '+what);await delay(40);}};
 const js=code=>win.webContents.executeJavaScript(code),active=()=>tabs.find(t=>t.id===snapshot().activeId);
 const server=http.createServer((q,res)=>res.end(`<title>${q.url==='/tram'?'The tram at seven':'Page '+q.url}</title>hi`));await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const loaded=t=>until(()=>t.view&&!t.view.webContents.isLoading()&&t.title&&t.view.webContents.getURL().startsWith(base),'loaded '+t.url);
 const type=text=>js(`(()=>{const f=document.getElementById('search');f.focus();f.value=${JSON.stringify(text)};f.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 const key=k=>js(`document.getElementById('search').dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}))`),enter=()=>js(`document.getElementById('search-form').requestSubmit()`);
 const answers=()=>js(`[...document.querySelectorAll('.fan-answer')].map(a=>({title:a.querySelector('.start-site-title').textContent,kind:a.dataset.kind,lit:a.classList.contains('lit'),y:Math.round(parseFloat(a.style.getPropertyValue('--y')))}))`);
 try{
  await js('finishSetup()').catch(()=>{});win.setContentSize(1240,820);win.show();
  const tram=makeTab(base+'/tram');selectTab(tram.id);await loaded(tram);const gone=makeTab(base+'/half-way');selectTab(gone.id);await loaded(gone);await action('close',gone.id);
  await action('save-bookmark',{title:'Lamp',url:base+'/lamp',favorite:true});await action('save-bookmark',{title:'Mirror',url:base+'/mirror',favorite:true});
  await action('new');await until(()=>js(`document.getElementById('welcome').hasAttribute('data-fan')`),'the fan');
  await until(()=>js(`document.querySelectorAll('.fan-rays>i').length===document.querySelectorAll('#welcome .home-favorite:not(.off),#welcome .start-site:not(.off)').length`),'one ray for each place');
  win.webContents.focus();win.webContents.send('focus-address');await until(()=>js(`document.activeElement.id==='search'`),'the caret is on the light');check('ready to type');
  await until(()=>js(`[...document.querySelectorAll('.start-left')].some(b=>b.dataset.url.endsWith('/half-way'))`),'left half way');check('what was left half way is there');
  // Answers.
  await type('lam');await until(async()=>(await answers()).some(r=>r.title==='Lamp'),'the favorite');let rows=await answers();assert.equal(rows[0].kind,'go','a word searches, as in Beam');assert.ok(rows[0].lit);
  const middle=rows[0].y;await key('ArrowDown');await until(async()=>(await answers())[1].lit,'the next one');rows=await answers();assert.equal(rows[1].y,middle,'the fan turns: the chosen answer lies straight ahead');assert.ok(rows[0].y<middle);await key('ArrowUp');
  await key('Escape');await until(async()=>!(await answers()).length&&await js(`!document.getElementById('search').value`),'Escape clears');check('typing turns the rays into answers');
  await type('12*4');await until(async()=>(await answers())[0]?.title==='= 48','sums');await type('seven');await until(async()=>(await answers())[1]?.kind==='tab','open tabs');await key('ArrowDown');await enter();await until(()=>active()?.id===tram.id,'Enter goes to the open tab');check('sums and open tabs');
  await action('new');await until(()=>js(`document.documentElement.hasAttribute('data-start')&&!document.getElementById('search').value`),'an empty start page');const count=tabs.length;
  await type('lam');await until(async()=>(await answers())[1]?.kind==='favorite','the favorite');await key('ArrowDown');await enter();await until(()=>active()?.url===base+'/lamp','Enter opens it');check('Enter opens what is straight ahead');
  // Enter before the answers caught up goes by what was typed.
  await action('new');await until(()=>js(`document.documentElement.hasAttribute('data-start')`),'start');await type(base.replace('http://','')+'/typed');await enter();await until(()=>active()?.url===base+'/typed','typed address');check('Enter is never too early');
  // A ray is as good as its icon.
  await action('new');await until(()=>js(`document.documentElement.hasAttribute('data-start')&&document.querySelectorAll('.fan-rays>i').length>1`),'start again');await delay(300);
  const at=await js(`(()=>{const el=[...document.querySelectorAll('#welcome .home-favorite')].find(e=>e.textContent.includes('Mirror')),w=document.getElementById('welcome').getBoundingClientRect(),v=n=>parseFloat(el.style.getPropertyValue(n)),o=parseFloat(document.getElementById('welcome').style.getPropertyValue('--fan-out')),y0=parseFloat(document.getElementById('welcome').style.getPropertyValue('--fan-y'));return {x:Math.round(w.left+o+(v('--x')-o)*.6),y:Math.round(w.top+y0+(v('--y')-y0)*.6)}})()`);
  await until(()=>{win.webContents.sendInputEvent({type:'mouseMove',...at});return js(`document.querySelector('#welcome .home-favorite.lit')?.textContent.includes('Mirror')`);},'the ray lights');
  for(const kind of ['mouseDown','mouseUp'])win.webContents.sendInputEvent({type:kind,button:'left',clickCount:1,...at});await until(()=>active()?.url===base+'/mirror','the ray opens its site');check('a ray opens its site');
  await action('new');await until(()=>js(`!!document.querySelector('.start-left')`),'left half way again');await js(`[...document.querySelectorAll('.start-left')].find(b=>b.dataset.url.endsWith('/half-way')).click()`);await until(()=>active()?.url===base+'/half-way','goes on');check('pick up where you left off');
  // The search engine's own suggestions stand under your results: only for searches, and only while the setting allows it.
  const net=require('electron').net,realFetch=net.fetch,sent=[];net.fetch=async(url,options)=>{if(!/suggest/.test(String(url)))return realFetch.call(net,url,options);const q=new URL(url).searchParams.get('q');sent.push({q,credentials:options?.credentials});await delay(40);return new Response(JSON.stringify([q,[q,q+' map',q+' weather',q+' hours',q+' tickets',q+' news']]));};
  try{await action('new');await until(()=>js(`document.documentElement.hasAttribute('data-start')`),'start');await type('museum');await until(async()=>(await answers()).filter(r=>r.kind==='suggest').length>=3,'suggestions');let list=await answers();
   assert.equal(list[0].kind,'go');assert.equal(list.findIndex(r=>r.kind==='suggest'),list.filter(r=>r.kind!=='suggest').length,'your own results stay on top');assert.ok(!list.some((r,i)=>i&&r.title==='museum'),'what you typed is there once');assert.ok(list.length<=7);assert.ok(sent.every(r=>r.credentials==='omit'));
   await type('museum m');await until(async()=>(await answers()).some(r=>r.title==='museum m map'),'the next ones');
   const before=sent.length;await type('example.com/secret');await delay(400);assert.equal(sent.length,before,'an address is not sent');await action('set-setting',{key:'searchSuggestions',value:false});await type('garden');await delay(400);assert.equal(sent.length,before,'off is off');assert.ok(!(await answers()).some(r=>r.kind==='suggest'));await action('set-setting',{key:'searchSuggestions',value:true});
   await action('space','private');await until(()=>snapshot().space==='private','Private');await type('garden');await delay(400);assert.equal(sent.length,before,'never in Private');await action('space','personal');await until(()=>snapshot().space==='personal','back');
   await action('new');await delay(400);await type('museum');await until(async()=>(await answers()).some(r=>r.title==='museum weather'),'again');const at=(await answers()).findIndex(r=>r.title==='museum weather');for(let i=0;i<at;i++)await key('ArrowDown');await enter();await until(()=>/q=museum(\+|%20)weather/.test(active()?.url||''),'Enter searches the suggestion');
  }finally{net.fetch=realFetch;}check('search suggestions under your results');
  // Small windows and cards keep the grid; Private shows nothing of yours.
  await action('new');win.setContentSize(820,620);await until(()=>js(`!document.getElementById('welcome').hasAttribute('data-fan')&&getComputedStyle(document.getElementById('home-favorites').closest('.start-grid')).display==='grid'`),'the grid');
  win.setContentSize(1240,820);await until(()=>js(`document.getElementById('welcome').hasAttribute('data-fan')`),'the fan again');await action('set-setting',{key:'favoriteStyle',value:'cards'});await until(()=>js(`!document.getElementById('welcome').hasAttribute('data-fan')`),'cards');await action('set-setting',{key:'favoriteStyle',value:'icons'});check('small windows and cards');
  await action('space','private');await until(()=>snapshot().space==='private','Private');await delay(500);assert.equal(await js(`document.querySelectorAll('#start-sites .start-site').length+[...document.querySelectorAll('.start-left')].filter(b=>b.getClientRects().length).length`),0);await type('seven');await until(async()=>(await answers()).length>0,'a search');assert.ok((await answers()).every(r=>!['tab','history','favorite'].includes(r.kind)));check('Private shows nothing of yours');
  console.log(JSON.stringify({passed:true,checks,count}));app.exit(0);
 }finally{server.closeAllConnections?.();server.close();}
};
