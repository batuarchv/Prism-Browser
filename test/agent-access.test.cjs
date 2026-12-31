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
