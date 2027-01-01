// Agents in the real app (src/agent-access.cjs, agent-page.cjs): off until turned on; once on, an MCP client opens a
// page in the background, reads it (password and card fields hidden), types and clicks there, then again with the tab
// in front (real typing and clicks), chooses an option, goes back, takes a screenshot, and can't reach Private or close
// the person's tabs. Turning it off closes the server. With PRISM_TEST_SHOTS=dir it also captures the Settings card.
// Optional: PRISM_TEST_MCP_CLIENT=/path/client.mjs runs a client built on the official MCP SDK against the app.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,what,ms=10000){const end=Date.now()+ms;for(;;){const v=await check();if(v)return v;if(Date.now()>end)throw Error('timeout: '+what);await delay(80);}}
exports.run=async({app,win,action,makeTab,selectTab,toolWindows,snapshot,settings,tabs,agentAccess})=>{
 const shots=process.env.PRISM_TEST_SHOTS||'';const grab=async name=>{if(!shots)return;await delay(600);require('node:child_process').execFileSync('import',['-window','root',path.join(shots,name+'.png')]);};
 const form=`<!doctype html><title>Order form</title><body style="font:16px sans-serif;margin:24px">
  <h1>Order a print</h1><label>Your name <input id="name" name="name"></label>
  <label>Password <input id="pw" type="password" value="hunter2-secret"></label>
  <button id="show" type="button" onclick="const f=document.getElementById('pw');f.type=f.type==='password'?'text':'password';">Show password</button>
  <label>Card <input id="cc" autocomplete="cc-number" value="4242424242424242"></label>
  <label>Size <select id="size"><option value="s">Small</option><option value="l">Large</option></select></label>
  <button id="go" onclick="document.getElementById('out').textContent='Hello, '+document.getElementById('name').value+' ('+document.getElementById('size').value+')';">Say hello</button>
  <p id="out"></p><p id="key"></p><a href="/two">Next page</a>
  <script>document.getElementById('name').addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('key').textContent='Enter pressed';});</script></body>`;
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end(q.url==='/two'?'<title>Second page</title><h1>Page two</h1>':form);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const checks=[];
 try{
  // Off by default: no server.
  assert.equal(settings.agentAccess,false);assert.equal(agentAccess(),null);assert.equal(snapshot().agentAccess.on,false);checks.push('off by default');
  const mine=makeTab(base+'/mine');selectTab(mine.id);await until(()=>!mine.loading&&mine.view?.webContents.getURL().startsWith(base),'person’s tab');
  await action('set-setting',{key:'agentAccess',value:true});const a=await until(()=>agentAccess()?.snapshot().on&&agentAccess(),'server on');
  const {url,key}=a.snapshot();assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);checks.push('on at '+url);
  let session='',n=0;
  const rpc=async(method,params)=>{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+key,...(session?{'Mcp-Session-Id':session}:{})},body:JSON.stringify({jsonrpc:'2.0',id:++n,method,params})});
   if(!session)session=r.headers.get('mcp-session-id')||'';return (await r.json()).result;};
  const tool=async(name,args={})=>{const r=await rpc('tools/call',{name,arguments:args});if(r.isError)throw Error(name+': '+r.content[0].text);return r.structuredContent||r.content[0];};
  await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'claude-code',title:'Claude Code',version:'2.0.0'}});
  assert.equal((await rpc('tools/list')).tools.length,require('../src/agent-access.cjs').TOOLS.length);

  // Background tab: the person's tab stays in front.
  const opened=await tool('open_tab',{url:base+'/form'});assert.equal(snapshot().activeId,mine.id,'stayed on the person’s tab');assert.equal(opened.title,'Order form');checks.push('open_tab in the background');
  const id=opened.tabId;let pageRead=await tool('read_page',{tabId:id});
  assert.match(pageRead.text,/Order a print/);const ref=label=>pageRead.elements.find(e=>e.name.startsWith(label))?.ref;
  const pw=pageRead.elements.find(e=>e.role==='password'),cc=pageRead.elements.find(e=>e.name.startsWith('Card'));
  assert.equal(pw.value,'(hidden)');assert.equal(cc.value,'(hidden)');assert.ok(!JSON.stringify(pageRead).includes('hunter2')&&!JSON.stringify(pageRead).includes('4242'),'no secrets');checks.push('read_page: '+pageRead.elements.length+' elements, password and card hidden');
  await tool('type',{tabId:id,ref:ref('Your name'),text:'Ada'});await tool('select_option',{tabId:id,ref:ref('Size'),option:'Large'});await tool('click',{tabId:id,ref:ref('Say hello')});
  pageRead=await tool('read_page',{tabId:id});assert.match(pageRead.text,/Hello, Ada \(l\)/);checks.push('type, choose and click in a background tab');
  // The site's own "show password" button: the field stays hidden from the agent, and no saved login is offered there.
  await tool('click',{tabId:id,ref:ref('Show password')});pageRead=await tool('read_page',{tabId:id});
  assert.equal(pageRead.elements.find(e=>e.name.startsWith('Password')).value,'(hidden)');assert.ok(!JSON.stringify(pageRead).includes('hunter2'),'a password shown as text is still not read');
  assert.equal(agentAccess().acting(id),true);assert.equal(agentAccess().acting(mine.id),false);checks.push('a revealed password stays hidden; the tab counts as in use by an agent');
  // In front: real typing and a real click.
  await tool('select_tab',{tabId:id});await until(()=>snapshot().activeId===id,'tab in front');
  await tool('type',{tabId:id,ref:ref('Your name'),text:'Grace',clear:true});await tool('click',{tabId:id,ref:ref('Say hello')});
  pageRead=await tool('read_page',{tabId:id});assert.match(pageRead.text,/Hello, Grace \(l\)/);
  await tool('type',{tabId:id,ref:ref('Your name'),text:'!'});await tool('press_key',{tabId:id,key:'Enter'});
  pageRead=await tool('read_page',{tabId:id});assert.match(pageRead.text,/Enter pressed/);checks.push('real typing, click and Enter in the front tab');
  await tool('click',{tabId:id,ref:pageRead.elements.find(e=>e.name==='Next page').ref});assert.equal((await tool('wait_for',{tabId:id,text:'Page two'})).found,true);
  assert.equal((await tool('navigate',{tabId:id,go:'back'})).title,'Order form');checks.push('link, wait_for, back');
  await tool('scroll',{tabId:id,to:'bottom'});
  const shot=await rpc('tools/call',{name:'screenshot',arguments:{tabId:id}});assert.equal(shot.content[0].type,'image');assert.ok(shot.content[0].data.length>1000);checks.push('screenshot '+Math.round(shot.content[0].data.length*3/4/1024)+' KB');
  await grab('agent-page');
  // Out of reach.
  const secret=makeTab(base+'/secret',false,'private');
  assert.ok(!(await tool('list_tabs')).tabs.some(t=>t.tabId===secret.id),'Private tab not listed');
  const refuse=await rpc('tools/call',{name:'read_page',arguments:{tabId:secret.id}});assert.equal(refuse.isError,true);
  for(const u of ['file:///etc/hostname','prism-notes://release'])assert.equal((await rpc('tools/call',{name:'navigate',arguments:{tabId:id,url:u}})).isError,true,u);
  assert.equal((await rpc('tools/call',{name:'close_tab',arguments:{tabId:mine.id}})).isError,true);assert.ok(tabs.includes(mine),'person’s tab still open');
  await tool('close_tab',{tabId:id});assert.ok(!tabs.some(t=>t.id===id));checks.push('Private hidden, file:// refused, person’s tab kept, own tab closed');
  tabs.splice(tabs.indexOf(secret),1);
  // The official SDK client, as Claude Code connects.
  if(process.env.PRISM_TEST_MCP_CLIENT){const out=await new Promise((resolve,reject)=>require('node:child_process').execFile('node',[process.env.PRISM_TEST_MCP_CLIENT,url,key,String(mine.id)],{encoding:'utf8',timeout:30000},(e,so,se)=>e?reject(Error(String(se||e.message))):resolve(so)));// async: the server answers from this same process
   const r=JSON.parse(out.trim().split('\n').pop());assert.equal(r.error,false);assert.equal(r.title,'Order form');checks.push('MCP SDK client: '+out.trim());}
  // Claude Code's own CLI, with the exact command Settings copies (PRISM_TEST_CLAUDE_CLI=1; needs `claude` on PATH).
  if(process.env.PRISM_TEST_CLAUDE_CLI){const dir=require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'prism-cc-')),sh=cmd=>new Promise((resolve,reject)=>require('node:child_process').execFile('bash',['-c',cmd],{cwd:dir,encoding:'utf8',timeout:60000},(e,so,se)=>e?reject(Error(String(se||so||e.message))):resolve(so)));
   const setup=agentAccess().setup().claude;await sh(setup);const list=await sh('claude mcp list');await sh('claude mcp remove prism').catch(()=>{});
   assert.match(list,/prism:.*Connected/,list);checks.push('claude mcp list: '+list.split('\n').find(l=>l.startsWith('prism:')).replace(/Bearer [\w-]+/,'Bearer …'));}
  // Settings card.
  if(shots){await win.webContents.executeJavaScript(`openPanel('extensions')`);const st=await until(()=>toolWindows.visible()&&toolWindows.get(),'settings');
   await until(()=>st.webContents.executeJavaScript(`!!document.getElementById('agent-access-card')&&document.querySelectorAll('#agent-access-card .setting-row').length>4`),'agents card');
   await st.webContents.executeJavaScript(`document.getElementById('agent-access-card').scrollIntoView({block:'center'})`);await delay(700);
   require('node:fs').writeFileSync(path.join(shots,'agent-settings.png'),(await st.webContents.capturePage()).toPNG());
   await win.webContents.executeJavaScript('closePanel()');}
  assert.ok(snapshot().agentAccess.connections.some(c=>c.name==='Claude Code'&&c.state==='allowed'),'connections listed');
  await action('set-setting',{key:'agentAccess',value:false});assert.equal(agentAccess(),null);
  assert.equal(await fetch(url,{method:'POST'}).then(()=>'open',()=>'refused'),'refused');checks.push('off closes the server');
  console.log(JSON.stringify({passed:true,checks}));app.exit(0);
 }finally{server.closeAllConnections?.();server.close();}
};
