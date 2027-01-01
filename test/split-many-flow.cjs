// Split view with three and four pages in the real app (PRISM_TEST_FLOW=split-many-flow.cjs): pages and their name
// strips sit where split-layout.cjs says, a divider can be dragged with the pointer, a tab dropped on a page's edge joins
// beside it, layouts change from the menu, closing steps back down to two. PRISM_TEST_SHOTS=dir saves pictures.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,selectTab,tabs,snapshot})=>{
 const checks=[],check=name=>{checks.push(name);console.log('ok -',name);};
 const until=async(f,what,ms=9000)=>{const end=Date.now()+ms;for(;;){try{const v=await f();if(v)return v;}catch{}if(Date.now()>end)throw Error('Timed out: '+what);await delay(40);}};
 const js=code=>win.webContents.executeJavaScript(code),wc=win.webContents;
 const colours=['#f3d9c8','#cfe3f2','#d9eed2','#efe2f5','#f5efcf'];
 const server=http.createServer((q,res)=>{const i=Number(q.url.slice(1))||0;res.setHeader('Content-Type','text/html');res.end(`<title>Page ${i}</title><body style="margin:0;background:${colours[i%5]};font:600 28px system-ui;display:grid;place-items:center;height:100vh">Page ${i}</body>`);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const shots=process.env.PRISM_TEST_SHOTS,shoot=async name=>{if(!shots)return;await delay(700);fs.mkdirSync(shots,{recursive:true});const {execFileSync}=require('node:child_process');try{execFileSync('import',['-window','root',path.join(shots,name+'.png')]);}catch(e){console.log('shot failed',String(e).slice(0,120));}};
 const shown=()=>tabs.filter(t=>t.view?._prismVisible);
 const heads=()=>js(`[...document.querySelectorAll('#split-heads:not([hidden]) .split-head')].map(e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),name:e.querySelector('.split-name span:last-child')?.textContent}})`);
 try{
  await js('finishSetup()').catch(()=>{});win.show();win.setContentSize(1500,940);await delay(400);
  const pages=[1,2,3,4,5].map(i=>makeTab(base+'/'+i));await until(()=>pages.every(t=>t.view&&!t.view.webContents.isLoading()),'pages load');
  selectTab(pages[0].id);
  // Three pages from Settings' action: columns on a wide window, each page under its own name.
  assert.equal((await action('split-start',{ids:[pages[0].id,pages[1].id,pages[2].id]})),undefined);let s=snapshot().split;
  assert.equal(s.ids.length,3);assert.equal(s.mode,'columns');await until(()=>shown().length===3,'three pages shown');
  const g=s.geometry;for(const [i,id] of s.ids.entries()){const b=tabs.find(t=>t.id===id).view.getBounds();assert.deepEqual(b,g.panes[i],'page '+i+' where the layout says');}
  const h=await until(async()=>{const x=await heads();return x.length===3&&x;},'three name strips');for(const [i,head] of h.entries()){assert.equal(head.x,g.cells[i].x);assert.equal(head.y,g.cells[i].y);assert.equal(head.name,'Page '+(i+1));}
  assert.equal(await js(`document.getElementById('workspace-bar').hidden`),true,'the two-page bar steps aside');check('three pages side by side, each under its own name');
  await shoot('three-columns');
  // Drag the first divider with the pointer.
  const d=await js(`(()=>{const r=document.querySelector('.split-divider').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`);const w0=tabs.find(t=>t.id===s.ids[0]).view.getBounds().width;
  wc.sendInputEvent({type:'mouseDown',x:d.x,y:d.y,button:'left',clickCount:1});for(let k=1;k<=8;k++){wc.sendInputEvent({type:'mouseMove',x:d.x+k*20,y:d.y,button:'left',modifiers:['leftButtonDown']});await delay(30);}wc.sendInputEvent({type:'mouseUp',x:d.x+160,y:d.y,button:'left',clickCount:1});
  await until(()=>Math.abs(tabs.find(t=>t.id===s.ids[0]).view.getBounds().width-(w0+160))<=12,'divider drag widens the first page');check('a divider drags with the pointer');
  await action('split-size',{even:true,key:'r'});await until(()=>Math.abs(tabs.find(t=>t.id===s.ids[0]).view.getBounds().width-w0)<=2,'even sizes');check('even sizes');
  // One large and two stacked, then a fourth page dropped on the bottom edge of the third: the grid.
  await action('split-mode','main');s=snapshot().split;assert.equal(s.mode,'main');assert.ok(s.geometry.cells[0].width>s.geometry.cells[1].width);await shoot('one-large');check('layout menu choice: one large, two stacked');
  const r=await action('drag-split-begin');assert.equal(r.panes.length,3,'a picture of every page');assert.ok(r.panes.every(p=>p.image&&p.rect.width>0));
  await action('split-drop',{id:pages[3].id,side:'bottom',target:pages[2].id});s=snapshot().split;assert.deepEqual(s.ids,[pages[0].id,pages[1].id,pages[2].id,pages[3].id]);assert.equal(s.mode,'main','joins the stack under its target');
  await action('split-mode','grid');s=snapshot().split;assert.equal(s.mode,'grid');
  await until(()=>shown().length===4,'four shown');const gg=s.geometry;assert.equal(gg.cells[0].x,gg.cells[2].x);assert.equal(gg.cells[0].y,gg.cells[1].y);check('a tab dropped on a page edge joins: grid of four');
  await shoot('grid');
  // Four is the most: a fifth replaces the page it is dropped on, and the menu adds nothing.
  assert.ok((await action('split-add',{id:pages[4].id}))?.error);await action('drag-split-begin');await action('split-drop',{id:pages[4].id,side:'right',target:pages[1].id});s=snapshot().split;assert.equal(s.ids.length,4);assert.equal(s.ids[1],pages[4].id);assert.ok(!pages[1].view?._prismVisible);check('four at most; a fifth takes the place it is dropped on');
  // Clicking a strip's name makes that page the current one; selecting another tab puts it in the current page's place.
  await js(`document.querySelectorAll('.split-head .split-name')[3].click()`);await until(()=>snapshot().activeId===s.ids[3],'name selects');
  selectTab(pages[1].id);s=snapshot().split;assert.equal(s.ids[3],pages[1].id);check('names select, other tabs take the current place');
  // Closing: a page's × takes it out, three stay; closing a tab leaves two, which is the old split with its bar.
  await js(`document.querySelectorAll('.split-head .split-away')[1].click()`);await until(()=>snapshot().split?.ids.length===3,'× closes one side');
  s=snapshot().split;assert.ok(['grid','columns','main'].includes(s.mode)?s.mode!=='grid':true);
  await action('close',s.ids[2]);s=snapshot().split;assert.equal(s.ids.length,2);assert.ok(['vertical','horizontal'].includes(s.mode));
  await until(()=>js(`!document.getElementById('workspace-bar').hidden&&document.getElementById('split-heads').hidden`),'back to the two-page bar');assert.equal(shown().length,2);check('closing steps back down to two pages');
  // Adding from the tab menu's action, rotating, and the group action.
  await action('split-add',{id:pages[3].id});const before=[...snapshot().split.ids];assert.equal(before.length,3);await action('split-swap');assert.deepEqual(snapshot().split.ids,[before[2],before[0],before[1]]);check('add to split view, move pages around');
  await action('split-end');assert.equal(snapshot().split,null);await until(()=>shown().length===1,'one page again');check('end split view');
  // The window gets small: the pages keep their place inside it, none under the minimum by much.
  await action('split-start',{ids:[pages[0].id,pages[1].id,pages[3].id,pages[4].id],mode:'columns'});win.setContentSize(1100,800);await delay(500);s=snapshot().split;for(const p of s.geometry.cells)assert.ok(p.x>=s.area.x-1&&p.x+p.width<=s.area.x+s.area.width+1);check('small window: four columns stay inside');
  await action('space','work').catch(()=>{});await action('space','personal').catch(()=>{});
  fs.mkdirSync(path.join(__dirname,'../reports'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../reports/split-many.json'),JSON.stringify({passed:true,checks}));
  console.log(JSON.stringify({passed:true,checks:checks.length}));server.close();app.exit(0);
 }catch(e){console.error('FAILED',e);server.close();app.exit(1);}};
