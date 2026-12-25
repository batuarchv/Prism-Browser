// Translate this page (0.70), smoke profile, local page: an English page offers the translate button in the address
// field; one click translates the page's text in place (title too) but not code, form fields or translate="no"; text
// the page adds later is translated as well; another click brings the original back. Apple's translation is stubbed
// (ai.detectLanguage / ai.translate). Also: Organize tabs by topic makes named groups from ai.tabTopics.
const assert=require('node:assert/strict'),http=require('node:http');
const shot=name=>process.env.PRISM_TEST_SHOTS?new Promise(r=>require('node:child_process').exec(`import -window root ${process.env.PRISM_TEST_SHOTS}/${name}.png`,()=>r())):Promise.resolve();
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=8000){const deadline=Date.now()+ms;while(!await check()){if(Date.now()>deadline)throw Error(message);await delay(100);}}
const PAGE=`<!doctype html><html lang="en"><head><title>Light and glass</title></head><body><main><h1>How light bends</h1><p>A prism splits white light into <b>colours</b>.</p>
<pre><code>const n = 1.5;</code></pre><input value="keep me" placeholder="Search"><p translate="no">BrandName</p><p id="late"></p></main>
<script>setTimeout(()=>{document.getElementById('late').textContent='Added later by the page';},2500)</script></body></html>`;
exports.run=async({app,win,makeTab,selectTab,action,snapshot,settings,ai,tabs})=>{
 const server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(PAGE);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  settings.language='tr';const sent=[];
  ai.detectLanguage=async v=>{assert.match(v.text,/prism/i);assert.equal(v.target,'tr');return {source:'en',status:'installed'};};
  ai.translate=async v=>{sent.push(...v.texts);assert.equal(v.target,'tr');return {texts:v.texts.map(x=>'«'+x+'»'),source:'en'};};
  const t=makeTab(base+'/a',true,'personal');
  await eventually(()=>t.translation?.state==='offer','translate offered',10000);
  assert.equal(t.translation.targetName,'Türkçe');
  const shell=code=>win.webContents.executeJavaScript(code);
  await eventually(async()=>await shell("!document.getElementById('translate-page').hidden"),'button shown');
  assert.match(await shell("document.getElementById('translate-page').title"),/Türkçe/);await delay(500);await shot('1-offer');
  await action('translate-toggle');
  await eventually(()=>t.translation.state==='on','translated');
  const page=code=>t.view.webContents.executeJavaScript(code);
  assert.equal(await page("document.querySelector('h1').textContent"),'«How light bends»');
  assert.equal(await page("document.querySelector('b').textContent"),'«colours»');
  assert.equal(await page("document.querySelector('code').textContent"),'const n = 1.5;');
  assert.equal(await page("document.querySelector('[translate=no]').textContent"),'BrandName');
  assert.equal(await page("document.querySelector('input').value"),'keep me');
  assert.equal(await page('document.title'),'«Light and glass»');
  assert(!sent.some(x=>/const n|BrandName|keep me/.test(x)),'skipped text never sent');
  // The toolbar button hears about the new state a moment after the page does (it can be in a separate panel window).
  await eventually(async()=>await shell("document.getElementById('translate-page').getAttribute('aria-pressed')")==='true','button shows translated');
  await eventually(async()=>await page("document.getElementById('late').textContent")==='«Added later by the page»','later text translated',8000);await delay(300);await shot('2-translated');
  // Page scripts never see Prism's code: it lives in its own world.
  assert.equal(await page('typeof window.__prismT'),'undefined');
  await action('translate-toggle');
  await eventually(()=>t.translation.state==='offer','back to the original');
  assert.equal(await page("document.querySelector('h1').textContent"),'How light bends');
  assert.equal(await page("document.getElementById('late').textContent"),'Added later by the page');
  assert.equal(await page('document.title'),'Light and glass');
  // Organize tabs by topic.
  ai.beamName=()=>'Apple Intelligence';
  const more=[makeTab(base+'/b',false,'personal'),makeTab(base+'/c',false,'personal')];await delay(400);
  ai.tabTopics=async list=>[{name:'Işık',ids:[String(t.id),String(more[1].id)]},{name:'Other',ids:list.map(x=>String(x.id)).filter(id=>id!==String(t.id)&&id!==String(more[1].id))}];
  await action('tabs-tidy');
  await eventually(()=>t.groupName==='Işık'&&more[1].groupName==='Işık'&&t.group===more[1].group,'topic group made');
  const order=tabs.filter(x=>x.space==='personal'&&!x.pinned&&!x.favoriteId).map(x=>x.id);assert.equal(order.indexOf(more[1].id),order.indexOf(t.id)+1,'group members side by side');
  await action('tabs-untidy');assert.equal(t.group||'','');
  console.log('translate page flow passed');
 }finally{server.close();app.exit(0);}
};
