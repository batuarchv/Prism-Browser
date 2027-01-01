const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=name=>fs.readFileSync(require.resolve('../src/'+name+'.js'),'utf8'),tick=()=>new Promise(resolve=>setImmediate(resolve));
function page(){
 const nodes=[],ids={},states=[],timers=new Set();
 function el(){const events={},node={children:[],dataset:{},elements:{},style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){},toggle(){},contains:()=>false},
  after(){},querySelector(){},append(...args){this.children.push(...args);},replaceChildren(...args){this.children=args;},setAttribute(k,v){this[k]=v;},removeAttribute(){},scrollIntoView(){},select(){},
  addEventListener(k,f,capture){const list=events[k]??=[];if(capture)list.unshift(f);else list.push(f);},removeEventListener(){},fire(k,e){for(const f of events[k]||[])f(e);},
  focus(){document.activeElement=this;this.fire('focus');},blur(){document.activeElement=null;this.fire('blur');},getBoundingClientRect:()=>({top:0,height:20,right:100,width:100}),
  closest:()=>$('address-form'),querySelectorAll:()=>[]};nodes.push(node);return node;}
 const $=id=>ids[id]??=Object.assign(el(),{id}),document={addEventListener(){},createElement:el,getElementById:$,querySelector:$,documentElement:el(),body:el()};
 const ctx=vm.createContext({...el(),$,document,nodes,timers,icon:el,symbol:el,makeButton:(text,onclick)=>({text,onclick,dataset:{},setAttribute(){}}),
  toolMode:false,PrismUI:require('../src/ui-logic.js'),prism:{onState:f=>states.push(f),action:async()=>null},emit(s){ctx.state=s;for(const f of states)f(s);},requestAnimationFrame(){},getComputedStyle:()=>({}),innerWidth:900,innerHeight:700,
  setTimeout:f=>{timers.add(f);return f;},clearTimeout:f=>timers.delete(f),run:(name,code=source(name))=>vm.runInContext(code,ctx,{filename:name})});
 ctx.window=ctx;return ctx;
}
test('start tiles clear across empty spaces, ignore late results, and never show in Private or privacy everywhere',async()=>{
 const p=page(),requests=[];p.prism.action=name=>name==='top-sites'?new Promise(resolve=>requests.push(resolve)):Promise.resolve([]);
 p.matchMedia=()=>({matches:false});p.ResizeObserver=class{observe(){}disconnect(){}};p.queueMicrotask=queueMicrotask;p.performance=performance;const el=p.document.createElement;
 p.document.createElement=()=>Object.assign(el(),{before(){},prepend(){}});for(const id of ['welcome','home-favorites'])Object.assign(p.$(id),{before(){},prepend(){}});
 p.run('start-page');
 const grid=p.nodes.find(n=>n.id==='start-sites'),site=host=>({host,url:'https://'+host+'/'}),show=(space,privacyEverywhere=false)=>p.emit({space,activeId:null,tabs:[],settings:{privacyEverywhere}});
 const urls=()=>grid.children.map(b=>b.dataset.url);
 show('home');requests.shift()([site('home.test')]);await tick();assert.deepEqual(urls(),['https://home.test/']);
 show('work');assert.deepEqual(urls(),[]);show('play');assert.equal(requests.length,2,'a space asks even while another answer is on its way');
 const [work,play]=requests.splice(0);work([site('work.test')]);await tick();assert.deepEqual(urls(),[]);play([site('play.test')]);await tick();assert.deepEqual(urls(),['https://play.test/']);
 show('private');assert.deepEqual(urls(),[]);assert.equal(requests.length,0);
 show('work');show('work',true);requests.shift()([site('work.test')]);await tick();assert.deepEqual(urls(),[]);
 show('home',true);assert.deepEqual(urls(),[]);assert.equal(requests.length,0);
});
test('archive replaces equal counts and ignores out-of-order results',async()=>{
 const p=page(),requests=[];p.$('tabs').after=box=>p.box=box;p.act=()=>new Promise(resolve=>requests.push(resolve));p.run('archive-ui');
 const [toggle,list]=p.box.children,show=space=>p.emit({space,archived:1});
 show('a');toggle.onclick();requests.shift()([{url:'a'}]);await tick();assert.equal(list.children[0].children[0].title,'a');
 show('b');assert.equal(list.children.length,0);show('c');requests.pop()([{url:'c'}]);await tick();requests.pop()([{url:'b'}]);await tick();assert.equal(list.children[0].children[0].title,'c');
});
test('drag uses the replacement row, aborts on removal and navigates visible tabs',()=>{
 const p=page(),list=p.$('tabs'),row=id=>Object.assign(p.icon(),{dataset:{tabId:id},closest(s){return s==='.tab'?this:null;},querySelector(){return this.main;},main:p.icon()});
 const a=row('1'),b=row('2'),folded=row('3');let rows=[a];list.contains=()=>true;list.setPointerCapture=()=>{};
 list.querySelectorAll=s=>s.includes(':not(.group-folded)')?rows:s==='.tab .tab-main'?[a.main,folded.main,b.main]:[];
 p.document.documentElement.dataset.motion='reduced';p.renderTabs=()=>{};p.run('tab-drag');
 const down=()=>list.fire('pointerdown',{target:a,button:0,clientX:0,clientY:0}),move=()=>p.fire('pointermove',{clientX:10,clientY:0});
 down();rows=[];move();assert.ok(!p.tabsDragging);down();rows=[row('1')];let lifted=false;rows[0].style.setProperty=()=>lifted=true;move();assert.ok(lifted);assert.equal(p.tabsDragging,true);p.fire('pointerup',{type:'pointerup'});assert.equal(p.tabsDragging,false);
 rows=[a,b];a.main.closest=()=>a.main;list.fire('keydown',{target:a.main,key:'ArrowDown',preventDefault(){}});assert.equal(p.document.activeElement,b.main);
});
test('focus restores the deep URL before suggestions, then expansion follows tab and space changes',()=>{
 const p=page(),url='https://host.test/path?q=1',input=p.$('address'),area=p.$('address-expanded'),calls=[];
 Object.assign(p,{URL,overlay(){},panel:null,suggestionsOpen:false,act:(...a)=>calls.push(a)});
 p.$('settings').parentElement=p.icon();p.run('suggestions');p.run('address-dock');p.run('address-expand');
 const show=(space,id,url,addressBar)=>p.emit({space,activeId:id,tabs:[{id,url}],settings:{addressBar},bookmarks:[]});
 show('work',1,url,'top');assert.equal(input.value,'host.test');input.focus();assert.equal(input.value,url);assert.equal(p.suggestionsOpen,false,'an unchanged address opens no list');
 input.fire('input');p.run('suggestions','acceptSuggestion()');assert.equal(calls[0][1],url);
 show('work',1,url,'expanding');input.focus();assert.equal(area.value,url);show('work',2,'','expanding');assert.equal(area.value,'');assert.equal(p.suggestionsOpen,false);
 show('private',2,'https://other.test/','expanding');area.blur();for(const f of p.timers)f();assert.equal(input.value,'https://other.test/');
});
test('on Prism’s own pages the field reads Prism, empties for typing and takes the name back',()=>{
 const p=page(),input=p.$('address'),area=p.$('address-expanded'),settle=()=>{for(const f of [...p.timers]){p.timers.delete(f);f();}};
 Object.assign(p,{URL,overlay(){},panel:null,suggestionsOpen:false,act(){},prismGlassLogo:{src:()=>'../assets/prism-glass-64.png'},prismOwnIcon:url=>url==='https://drawn.test/'?'drawn.png':''});
 p.$('settings').parentElement=p.icon();p.run('suggestions');p.run('address-dock');p.run('address-expand');p.run('own-pages');
 const show=(id,url,addressBar)=>p.emit({space:'work',activeId:id,tabs:[{id,url}],settings:{addressBar},bookmarks:[]});
 show(1,'prism-notes://discover','top');assert.equal(input.value,'Prism');assert.equal(input.title,'','the raw address is not in the tooltip either');
 input.focus();assert.equal(input.value,'','empty, so the placeholder invites a search');assert.equal(p.suggestionsOpen,false);input.blur();settle();assert.equal(input.value,'Prism');
 input.focus();input.value='cats';input.blur();settle();assert.equal(input.value,'Prism','an abandoned search does not stay in the field');
 show(2,'https://host.test/a','top');assert.equal(input.value,'host.test');input.focus();assert.equal(input.value,'https://host.test/a','a site still gets its whole address');input.blur();settle();
 show(3,'prism-notes://release','expanding');assert.equal(input.value,'Prism');input.focus();assert.equal(area.value,'','the expanding field opens empty too');
 assert.match(p.prismOwnIcon('prism-notes://arc'),/prism-glass/);assert.equal(p.prismOwnIcon('https://drawn.test/'),'drawn.png');assert.equal(p.prismOwnIcon('https://other.test/'),'');
});
test('Beam reset cancels queued suggestions and invalidates pending results',async()=>{
 const p=page(),calls=[];p.Image=class {};p.surface={on:f=>p.receive=f,ask:async name=>{calls.push(name);return [];}};
 p.run('command-bar');const input=p.$('command-input'),type=()=>{input.value='query';input.fire('input');};
 type();await tick();const [late]=p.timers;assert.ok(late);p.receive({type:'reset'});assert.equal(p.timers.size,0);await late();
 type();p.receive({type:'reset'});await tick();assert.equal(p.timers.size,0);assert.deepEqual(calls,['query','query']);
});
test('a second card reveal masks the first immediately',async()=>{
 const p=page();p.panel='autofill';p.act=async(name,id)=>name==='wallet-list'?[{id:1},{id:2}]:name==='wallet-reveal'?{number:'number'+id}:[];
 p.run('wallet-ui');p.refreshPasswordManager();await tick();const rows=p.nodes.find(n=>n.id==='wallet-rows'),detail=i=>rows.children[i].children[1].children[1].textContent;
 await rows.children[0].children[2].onclick();assert.match(detail(0),/number1/);await rows.children[1].children[2].onclick();assert.doesNotMatch(detail(0),/number1/);assert.match(detail(1),/number2/);
});
test('extension search stays accessible below six while filtering',()=>{
 const p=page(),src=source('renderer');Object.assign(p,{state:{settings:{},extensions:Array.from({length:6},(_,i)=>({name:String(i)}))},extensionsKey:'',panel:null,emptyState:p.icon});
 p.run('renderer',src.slice(src.indexOf('function renderExtensions()'),src.indexOf("$('extension-search')?.addEventListener")));
 const input=p.$('extension-search');input.value='5';p.renderExtensions();p.state.extensions.pop();p.renderExtensions();assert.equal(input.hidden,false);
 input.value='';p.renderExtensions();assert.equal(p.$('extension-list').children.length,5);
});
test('CSS saves carry the editor origin and stale timers and blur cannot write to another site',async()=>{
 const p=page(),settings={},a='https://a.test',b='https://b.test';let site=a;
 const wc={getURL:()=>site,isDestroyed:()=>false,getZoomFactor:()=>1};
 const controls=require('../src/site-controls.cjs').createSiteControls({settings,activeTab:()=>({view:{webContents:wc}}),readHidden:()=>({}),saveSettings(){},permissions:{forSite:()=>[]}});
 Object.assign(p,{URLSearchParams,location:{search:'?tool'},act:(name,value)=>name==='site-info'?controls.info():controls.handle(name,value)});
 p.run('site-controls-ui');await p.refreshSiteControls();p.nodes.find(n=>n['aria-expanded']==='false').onclick();
 const area=p.nodes.find(n=>n.className==='site-css');area.value='a{}';area.oninput();assert.equal(p.timers.size,1);area.onblur();assert.equal(settings.siteLook[a].css,'a{}');
 area.value='b{}';area.oninput();site=b;area.onblur();assert.equal(settings.siteLook[b],undefined);area.oninput();await p.refreshSiteControls();assert.equal(p.timers.size,0);area.onblur();
 assert.equal(settings.siteLook[b],undefined);await controls.handle('site-look',{key:'css',value:'direct{}'});assert.equal(settings.siteLook[b].css,'direct{}');
});
