// Agent access (src/agent-access.cjs): the MCP server's doors (key, Origin, Host), the approval question, and what an
// agent can and can't reach. Runs without Electron: the host is a fake with a few tabs.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createAgentAccess,TOOLS,readKey}=require('../src/agent-access.cjs');

function fakeHost(answer='once'){const asked=[];let next=10;
 const tabs=[{id:1,space:'personal',title:'Mail',url:'https://mail.example/'},{id:2,space:'private',title:'Secret',url:'https://private.example/'},{id:3,space:'work',title:'Locked',url:'https://locked.example/'},{id:4,space:'personal',title:'New tab',url:''}];
 const closed=[];
 return {asked,closed,tabs,host:{version:'0.70.0',tabs:()=>tabs,activeId:()=>1,allowed:t=>t.space==='personal'&&/^https?:/.test(t.url),spaceList:()=>[{id:'personal',name:'Personal'}],spaceFor:n=>n.toLowerCase()==='personal'?'personal':null,
  open:(url,space)=>{const t={id:next++,space:space||'personal',title:'',url};tabs.push(t);return t;},wake:async()=>null,visible:()=>false,select:()=>{},close:async id=>{closed.push(id);},
  alwaysAllowed:n=>n==='Trusted',approve:async info=>{asked.push(info.name);return answer;},notify:()=>{}}};}

async function server(answer){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-agent-'));const f=fakeHost(answer);
 const a=createAgentAccess({host:f.host,keyFile:path.join(dir,'agent-access.json'),port:0});await a.start();
 const s=a.snapshot(),base=`http://127.0.0.1:${s.port}/mcp`;
 const post=async(body,{session,key=a.snapshot().key,headers={}}={})=>{const r=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',...(key?{Authorization:'Bearer '+key}:{}),...(session?{'Mcp-Session-Id':session}:{}),...headers},body:JSON.stringify(body)});
  const text=await r.text();return {status:r.status,session:r.headers.get('mcp-session-id'),body:text?(()=>{try{return JSON.parse(text);}catch{return text;}})():null};};
 const init=async(name='Claude Code')=>{const r=await post({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name,version:'2.1'}}});await post({jsonrpc:'2.0',method:'notifications/initialized'},{session:r.session});return r;};
 const tool=async(session,name,args={})=>(await post({jsonrpc:'2.0',id:7,method:'tools/call',params:{name,arguments:args}},{session})).body.result;
 return {a,f,dir,base,post,init,tool,stop:()=>a.stop()};}

test('the key is made once, kept private, and replaced on request',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-key-')),file=path.join(dir,'k.json');
 const k1=readKey(file),k2=readKey(file);assert.equal(k1,k2);assert.ok(k1.length>=32);if(process.platform!=='win32')assert.equal(fs.statSync(file).mode&0o777,0o600);
 assert.notEqual(readKey(file,{fresh:true}),k1);});

test('requests without the key, from a web page, or under another host name are turned away',async()=>{const s=await server();try{
 assert.equal((await s.post({jsonrpc:'2.0',id:1,method:'ping'},{key:''})).status,401);
 assert.equal((await s.post({jsonrpc:'2.0',id:1,method:'ping'},{key:'wrong-key-wrong-key-wrong-key-wrong'})).status,401);
 assert.equal((await s.post({jsonrpc:'2.0',id:1,method:'initialize',params:{}},{headers:{Origin:'https://evil.example'}})).status,403);
 const http=require('node:http'),port=s.a.snapshot().port;
 const status=await new Promise(r=>{const q=http.request({host:'127.0.0.1',port,path:'/mcp',method:'POST',headers:{Host:'evil.example:'+port,Authorization:'Bearer '+s.a.snapshot().key,'Content-Type':'application/json'}},res=>{res.resume();r(res.statusCode);});q.end('{}');});
 assert.equal(status,421);
 const r=await fetch(s.base.replace('/mcp','/other'),{headers:{Authorization:'Bearer '+s.a.snapshot().key}});assert.equal(r.status,404);
 assert.equal((await fetch(s.base,{headers:{Authorization:'Bearer '+s.a.snapshot().key}})).status,405,'no event stream');
}finally{await s.stop();}});

test('initialize gives a session, picks the protocol, and lists the tools',async()=>{const s=await server();try{
 const r=await s.init();assert.equal(r.status,200);assert.ok(r.session);assert.equal(r.body.result.protocolVersion,'2025-06-18');assert.equal(r.body.result.serverInfo.name,'prism');
 const old=await s.post({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'1999-01-01',clientInfo:{name:'x'}}});assert.equal(old.body.result.protocolVersion,'2025-11-25');
 assert.equal((await s.post({jsonrpc:'2.0',method:'notifications/initialized'},{session:r.session})).status,202);
 const list=await s.post({jsonrpc:'2.0',id:2,method:'tools/list'},{session:r.session});assert.deepEqual(list.body.result.tools.map(t=>t.name),TOOLS.map(t=>t.name));
 assert.ok(!TOOLS.some(t=>/password|cookie|evaluate|javascript/i.test(t.name)),'no tool for secrets or raw scripts');
 assert.equal((await s.post({jsonrpc:'2.0',id:3,method:'tools/list'},{session:'nope'})).status,404,'unknown session');
 assert.equal((await s.post({jsonrpc:'2.0',id:3,method:'tools/list'})).status,400,'initialize first');
 const batch=await s.post([{jsonrpc:'2.0',id:4,method:'ping'},{jsonrpc:'2.0',id:5,method:'tools/list'}],{session:r.session});assert.equal(batch.body.length,2);
 assert.equal((await s.post({jsonrpc:'2.0',id:6,method:'nope'},{session:r.session})).body.error.code,-32601);
 const gone=await fetch(s.base,{method:'DELETE',headers:{Authorization:'Bearer '+s.a.snapshot().key,'Mcp-Session-Id':r.session}});assert.equal(gone.status,200);
 assert.equal((await s.post({jsonrpc:'2.0',id:7,method:'ping'},{session:r.session})).status,404);
}finally{await s.stop();}});

test('the first action asks the person once per connection; Private, locked and blank tabs never show',async()=>{const s=await server('once');try{
 const {session}=await s.init('Claude Code');assert.deepEqual(s.f.asked,[],'nothing asked on connect');
 const first=await s.tool(session,'list_tabs');assert.ok(!first.isError);assert.deepEqual(first.structuredContent.tabs.map(t=>t.tabId),[1]);
 await s.tool(session,'list_spaces');assert.deepEqual(s.f.asked,['Claude Code'],'asked once');
 for(const id of [2,3,4,99]){const r=await s.tool(session,'read_page',{tabId:id});assert.equal(r.isError,true,'tab '+id);assert.match(r.content[0].text,/list_tabs/);}
 assert.equal(s.a.snapshot().connections[0].state,'allowed');
}finally{await s.stop();}});

test('a refused connection stays refused, and an always-allowed app is not asked',async()=>{const s=await server('deny');try{
 const {session}=await s.init('Some App');const r=await s.tool(session,'list_tabs');assert.equal(r.isError,true);assert.match(r.content[0].text,/didn’t allow/);
 await s.tool(session,'list_tabs');assert.deepEqual(s.f.asked,['Some App'],'not asked again');
 const t=await s.init('Trusted');assert.ok(!(await s.tool(t.session,'list_tabs')).isError);assert.deepEqual(s.f.asked,['Some App']);
}finally{await s.stop();}});

test('agents open only web addresses, in spaces they can use, and close only their own tabs',async()=>{const s=await server();try{
 const {session}=await s.init();
 for(const url of ['file:///etc/passwd','javascript:alert(1)','prism-notes://release','chrome://settings','nonsense'])assert.equal((await s.tool(session,'open_tab',{url})).isError,true,url);
 assert.match((await s.tool(session,'open_tab',{url:'https://example.com',space:'Work'})).content[0].text,/no space/);
 const opened=await s.tool(session,'open_tab',{url:'https://example.com/a'});assert.ok(!opened.isError,JSON.stringify(opened));const id=opened.structuredContent.tabId;assert.equal(opened.structuredContent.openedByYou,true);
 assert.match((await s.tool(session,'close_tab',{tabId:1})).content[0].text,/only tabs they opened/);assert.deepEqual(s.f.closed,[]);
 assert.ok(!(await s.tool(session,'close_tab',{tabId:id})).isError);assert.deepEqual(s.f.closed,[id]);
 // Another connection can't close the first one's tab either.
 const other=await s.init('Codex');const again=await s.tool(other.session,'open_tab',{url:'https://example.com/b'});
 assert.equal((await s.tool(session,'close_tab',{tabId:again.structuredContent.tabId})).isError,true);
}finally{await s.stop();}});

test('a new key ends every connection; Disconnect ends one',async()=>{const s=await server();try{
 const a=await s.init('A'),b=await s.init('B');assert.equal(s.a.snapshot().connections.length,2);
 s.a.disconnect(a.session);assert.deepEqual(s.a.snapshot().connections.map(c=>c.name),['B']);
 const old=s.a.snapshot().key;s.a.newKey();assert.notEqual(s.a.snapshot().key,old);assert.equal(s.a.snapshot().connections.length,0);
 assert.equal((await s.post({jsonrpc:'2.0',id:1,method:'ping'},{key:old,session:b.session})).status,401);
 const setup=s.a.setup();assert.match(setup.claude,/^claude mcp add --transport http prism http:\/\/127\.0\.0\.1:\d+\/mcp --header "Authorization: Bearer [\w-]+"$/);
 assert.equal(JSON.parse(setup.json).mcpServers.prism.type,'http');assert.match(setup.codex,/\[mcp_servers\.prism\]\nurl = "http:\/\/127\.0\.0\.1:\d+\/mcp"/);
}finally{await s.stop();}});

test('the server listens on this Mac only and stops cleanly',async()=>{const s=await server();const port=s.a.snapshot().port;
 const {networkInterfaces}=os,outside=Object.values(networkInterfaces()).flat().find(i=>i&&!i.internal&&i.family==='IPv4');
 if(outside){const r=await fetch(`http://${outside.address}:${port}/mcp`,{method:'POST'}).then(()=>'open',()=>'refused');assert.equal(r,'refused');}
 await s.stop();assert.equal(s.a.snapshot().on,false);assert.equal(await fetch(s.base,{method:'POST'}).then(()=>'open',()=>'refused'),'refused');});

// 0.1 Beta: saved logins and revealed passwords stay away from agents.
test('every tool marks its tab as in use by an agent, for half a minute',async()=>{const s=await server();try{
 assert.equal(s.a.acting(1),false);const session=(await s.init()).session;
 await s.tool(session,'select_tab',{tabId:1});assert.equal(s.a.acting(1),true);assert.equal(s.a.acting(4),false);
 const opened=JSON.parse((await s.tool(session,'open_tab',{url:'https://example.com/'})).content[0].text);assert.equal(s.a.acting(opened.tabId),true,'a tab it opened, too');
 const real=Date.now;try{Date.now=()=>real()+31000;assert.equal(s.a.acting(1),false,'and no longer after that');}finally{Date.now=real;}
 const source=fs.readFileSync(path.join(__dirname,'../src/agent-access.cjs'),'utf8');assert.match(source,/const t=findTab\(args\.tabId,s\);touch\(t\.id\);try\{/,'before anything is done in the tab');assert.match(source,/\}finally\{touch\(t\.id\);\}\}/,'and again when it is done');
 assert.match(fs.readFileSync(path.join(__dirname,'../src/main.cjs'),'utf8'),/createAutofill\(\{paused:tab=>!!agentAccess\?\.acting\(tab\.id\),/);}finally{await s.stop();}});
test('no saved login is offered, moved through or filled in a tab an agent is using',async()=>{
 const {createAutofill}=require('../src/autofill.cjs'),handlers={},shown=[],filled=[];let quiet=false;
 class WebContentsView{constructor(){this.webContents={send:(...a)=>shown.push(a[0]),setWindowOpenHandler(){},on(){},once(){},loadFile:async()=>{},close(){}};}setBackgroundColor(){}setBorderRadius(){}setVisible(v){this.visible=v;}setBounds(){}}
 const origin='https://login.example.com',wc={id:5,mainFrame:{},isDestroyed:()=>false,getURL:()=>origin+'/',getZoomFactor:()=>1,send(){},focus(){},
  executeJavaScriptInIsolatedWorld:async(_world,[{code}])=>{if(/hunter2/.test(code)){filled.push(code);return {filled:true};}return {kind:'login',origin,passwordForm:true,rect:{x:10,y:10,width:200,height:30}};}};
 const tab={id:1,space:'personal',navigationVersion:1,view:{webContents:wc,getBounds:()=>({x:0,y:0,width:800,height:600})}};
 const autofill=createAutofill({WebContentsView,ipcMain:{on:(channel,handler)=>{handlers[channel]=handler;}},window:()=>({contentView:{addChildView(){},removeChildView(){}},getContentSize:()=>[1000,700]}),activeTab:()=>tab,
  readVault:()=>[{origin,username:'ada',password:'hunter2'}],wallet:{list:()=>[]},settings:{language:'en',autofillSuggestions:true},nativeTheme:{shouldUseDarkColors:false},isOverlay:()=>false,paused:t=>quiet&&t===tab});
 const event={sender:wc,senderFrame:wc.mainFrame},settle=()=>new Promise(r=>setTimeout(r,20));
 try{
  // The person: the list comes up, and Down then Return fills the account.
  handlers['prism-autofill-focus'](event);await settle();assert.equal(autofill.status().visible,true);assert.equal(autofill.status().rows[0].label,'ada');
  handlers['prism-autofill-key'](event,'ArrowDown');handlers['prism-autofill-key'](event,'Enter');await settle();assert.equal(filled.length,1);
  // An agent is using the tab: focusing the field brings nothing up.
  quiet=true;handlers['prism-autofill-focus'](event);await settle();assert.equal(autofill.status().visible,false);
  // A list that was already up goes unanswered, and is put away at the next focus.
  quiet=false;handlers['prism-autofill-focus'](event);await settle();assert.equal(autofill.status().visible,true);quiet=true;
  handlers['prism-autofill-key'](event,'ArrowDown');handlers['prism-autofill-key'](event,'Enter');await settle();assert.equal(filled.length,1,'keys pick nothing');
  handlers['prism-autofill-login'](event);await settle();assert.equal(filled.length,1);handlers['prism-autofill-focus'](event);await settle();assert.equal(autofill.status().visible,false);
 }finally{autofill.destroy();}});
test('a password keeps being one after the site shows it as plain text',()=>{const vm=require('node:vm'),{_scripts}=require('../src/agent-page.cjs');
 // A small stand-in for a page: a sign-in form whose password field is switched to text, and a few other fields.
 const field=(o)=>({tagName:'INPUT',type:'text',name:'',id:'',value:'',autocomplete:'',disabled:false,isContentEditable:false,labels:[],style:{p:{},getPropertyValue(k){return this.p[k]||'';},getPropertyPriority(){return '';},setProperty(k,v){this.p[k]=v;},removeProperty(k){delete this.p[k];}},
  getAttribute(k){return k==='autocomplete'?this.autocomplete:null;},getBoundingClientRect:()=>({width:100,height:20}),...o});
 const pw=field({type:'password',name:'f_3',value:'hunter2'}),twin=field({name:'f_3b',value:'other'}),named=field({id:'user-pass',value:'typed'}),passenger=field({name:'passenger_name',value:'Ada'}),empty=field({name:'password',value:''});
 const all=[pw,twin,named,passenger,empty],context=vm.createContext({window:{},location:{href:'https://login.example.com/'},scrollY:0,innerHeight:600,WeakRef:class{constructor(x){this.x=x;}deref(){return this.x;}},
  getComputedStyle:()=>({visibility:'visible',display:'block',opacity:'1'}),
  document:{title:'Sign in',body:{innerText:'Sign in'},documentElement:{scrollHeight:600},querySelectorAll:q=>q==='input[type=password]'?all.filter(e=>e.type==='password'):q.startsWith('input:not([type=password])')?all.filter(e=>e.type!=='password'&&e.type!=='hidden'):all}});
 for(const el of all)el.isConnected=true;
 const read=()=>Object.fromEntries(vm.runInContext(_scripts.READ(20000),context).elements.map((e,i)=>[['pw','twin','named','passenger','empty'][i],e.value]));
 assert.deepEqual(read(),{pw:'(hidden)',twin:'other',named:'(hidden)',passenger:'Ada',empty:''});
 pw.type='text';assert.equal(read().pw,'(hidden)','the same field, shown as text');
 // Some sites swap in a second field with the first one's name.
 twin.name='f_3';assert.equal(read().twin,'(hidden)');
 assert.equal(vm.runInContext(_scripts.COVER,context),3);assert.deepEqual([pw,twin,named,passenger,empty].map(e=>e.style.p['-webkit-text-security']||''),['disc','disc','disc','','']);
 vm.runInContext(_scripts.UNCOVER,context);assert.deepEqual(all.map(e=>Object.keys(e.style.p).length),[0,0,0,0,0],'and each field gets its own look back');
 assert.match(fs.readFileSync(path.join(__dirname,'../src/agent-access.cjs'),'utf8'),/name==='screenshot'\)\{const image=await page\.picture\(wc\);/);});
