// Boards (0.70): board files, placing new cards, cards from other tools, the one-file page and GitHub Pages sharing.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const M=require('../src/moodboard.cjs'),C=require('../src/collection-page.cjs'),G=require('../src/github-share.cjs'),R=require('../src/references.cjs');
const png=(w=8,h=6)=>{const b=Buffer.alloc(33);b.writeUInt32BE(0x89504e47,0);b.writeUInt32BE(0x0d0a1a0a,4);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;};

test('board files keep only valid cards',()=>{
 const b=M.normalizeBoard({items:[{id:'note1',kind:'note',x:10,y:20,w:200,h:100,text:'hi',tint:'#FFF4B8'},{kind:'image',ref:'../../x'},{kind:'link',url:'javascript:alert(1)'},{kind:'color',hex:'red'},{kind:'color',hex:'#AABBCC',x:1e9},{kind:'palette',colors:['#111111','bad','#222222']},{kind:'script'},{id:'note1',kind:'note',text:'dupe'}],view:{zoom:99}},'personal');
 assert.deepEqual(b.items.map(i=>i.kind),['note','color','palette']);assert.equal(b.items[0].tint,'#fff4b8');assert.equal(b.items[1].x,1e6);assert.deepEqual(b.items[2].colors,['#111111','#222222']);assert.equal(b.view.zoom,4);
 assert.equal(M.normalizeItem({kind:'link',url:'https://a.example/',icon:'javascript:x'}).icon,'');
 assert.equal(M.normalizeItem({kind:'font',family:'Inter',weight:650,size:24,sample:'Hello'}).font.family,'Inter');
});
test('new cards land in a free spot in the middle of the view',()=>{
 const board=M.normalizeBoard({view:{x:0,y:0,zoom:1,w:1000,h:600},items:[{id:'a1',kind:'note',x:390,y:225,w:220,h:150}]});
 const at=M.placeNew(board,{w:220,h:150});const hit=at.x<390+220+16&&at.x+220+16>390&&at.y<225+150+16&&at.y+150+16>225;assert.equal(hit,false);
 assert.deepEqual(M.placeNew(M.normalizeBoard({view:{x:0,y:0,zoom:1,w:1000,h:600}}),{w:200,h:100}),{x:400,y:250});
 assert.deepEqual(M.defaultSize({kind:'image',width:1600,height:800}),{w:320,h:160});
});
test('shapes from the colour and font tools become cards',()=>{
 assert.deepEqual(M.itemFrom({kind:'color',hex:'#1a2b3c',rgb:[26,43,60],source:{url:'https://x.example/'}}),{kind:'color',hex:'#1a2b3c',name:undefined,source:'https://x.example/'});
 assert.equal(M.itemFrom({kind:'palette',colors:['#111111'],from:'page'}).kind,'palette');
 assert.equal(M.itemFrom({kind:'font',family:'Inter',weight:400,size:16,sample:'Aa'}).font.family,'Inter');
 assert.equal(M.itemFrom({kind:'unknown'}),null);
});
function fakeBoard(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-board-'));const references=R.createReferences({dir:path.join(dir,'References')});
 const board=M.createMoodboard({dir:path.join(dir,'Moodboards'),references,surfaces:{send(){},register(){},preload:'',page:n=>n},spaces:()=>[{id:'personal',name:'Personal',color:'#507fad'},{id:'work',name:'Work'},{id:'private',name:'Private'}],currentSpace:()=>'personal'});
 return {dir,references,board};}
test('cards added from Prism are saved to the space’s board, never Private',async()=>{
 const {dir,board}=fakeBoard();
 assert.deepEqual(board.boards().map(b=>[b.id,b.ready]),[['personal',true]],'no boards yet: the current space shows an empty one');
 await board.add({kind:'link',url:'https://example.com/',title:'Example'},{board:'work'});await board.add({kind:'note',text:'idea'});
 assert.deepEqual(board.boards().map(b=>b.id),['work'],'with no board named, a card goes to the board used last');
 const work=JSON.parse(fs.readFileSync(path.join(dir,'Moodboards','work.json'),'utf8'));assert.deepEqual(work.items.map(i=>i.kind),['link','note']);
 await board.add({kind:'note',text:'p'},{board:'personal'});assert.equal(board.load('personal').items[0].text,'p');
 await assert.rejects(board.add({kind:'note',text:'x'},{board:'private'}),/Private/);assert.equal(fs.existsSync(path.join(dir,'Moodboards','private.json')),false);
 await assert.rejects(board.add({kind:'bogus'}),/can’t go on a board/);
});
test('pictures dropped on a board go to References with their facts',async()=>{
 const {board,references}=fakeBoard();
 const r=await board.add({kind:'image',url:'https://images.unsplash.com/photo-1.png'},{board:'personal'}).catch(e=>e);assert.ok(r instanceof Error,'no network in the test, so the fetch fails cleanly');
 const res=await board.ask('drop',{name:'red-poster.png'},new Uint8Array(png(1200,800)));assert.equal(res.ref.title,'red-poster');assert.equal(res.ref.width,1200);assert.equal(references.load().length,1);
 const ok=await board.add({kind:'image',ref:res.ref.id},{board:'personal'});assert.equal(ok.ok,true);
 const list=await board.ask('refs',{query:'poster'});assert.equal(list.total,1);
 assert.equal((await board.ask('ref-remove',{id:res.ref.id})).used,true,'a picture on a board asks first');
 assert.equal((await board.ask('ref-remove',{id:res.ref.id,force:true})).removed,true);assert.equal(board.load('personal').items.length,0);
});
test('the one-file page has the board, the credits and no scripts or outside requests',()=>{
 const board={name:'Spring <2027>',items:[{id:'i1',kind:'image',ref:'r1',x:0,y:0,w:300,h:200,z:1},{id:'n1',kind:'note',x:320,y:0,w:200,h:120,z:2,text:'<script>alert(1)</script>'},{id:'l1',kind:'link',url:'https://example.com/a?b=1&c=2',title:'Ex',x:0,y:220,w:260,h:88,z:3},{id:'c1',kind:'color',hex:'#ff0000',x:300,y:220,w:132,h:168,z:4}]};
 const images={r1:{src:'data:image/png;base64,AAAA',title:'Red',artist:'Ana',site:'Unsplash',license:R.licenseById('unsplash')}};
 const html=C.renderCollection({board,images,language:'en'});
 assert.match(html,/<title>Spring &lt;2027&gt;<\/title>/);assert.doesNotMatch(html,/<script/i);assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
 assert.match(html,/default-src 'none'; img-src data:/);assert.doesNotMatch(html,/src="https?:/);assert.match(html,/href="https:\/\/example\.com\/a\?b=1&amp;c=2"/);
 assert.match(html,/“Red” by Ana, via Unsplash/);assert.match(html,/#FF0000/);
 assert.match(C.renderCollection({board,images,language:'tr'}),/Krediler/);
 const unknown=C.renderCollection({board,images:{r1:{src:'data:image/png;base64,AAAA'}}});assert.match(unknown,/Licence unknown/);
 const size=C.printSize(board);assert.equal(size.width,16.5);assert.ok(size.height>4&&size.height<200);
});
test('GitHub Pages sharing: device sign-in, then the page goes into the person’s prism-boards repository',async()=>{
 assert.equal(G.slugify('Moodboard: İlkbahar Şık 2027!'),'moodboard-ilkbahar-sik-2027');assert.equal(G.pageUrl('Batu','x'),'https://batu.github.io/prism-boards/x/');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-gh-'));const calls=[];let stored='';
 const safeStorage={encryptStringAsync:async s=>Buffer.from('enc:'+s),decryptStringAsync:async b=>({result:String(b).replace(/^enc:/,'')})};
 const reply=(status,data)=>({status,ok:status<300,json:async()=>data});
 const fetcher=async(url,o={})=>{calls.push([o.method||'GET',url.replace('https://api.github.com','')]);
  if(url.endsWith('/login/device/code'))return reply(200,{device_code:'dev',user_code:'ABCD-1234',verification_uri:'https://github.com/login/device',interval:5,expires_in:900});
  if(url.endsWith('/login/oauth/access_token'))return reply(200,calls.filter(c=>c[1].endsWith('access_token')).length<2?{error:'authorization_pending'}:{access_token:'tok'});
  if(url.endsWith('/user'))return reply(200,{login:'batuarchv'});
  if(url.endsWith('/repos/batuarchv/prism-boards'))return reply(404,{});
  if(url.endsWith('/user/repos')){stored=JSON.parse(o.body);return reply(201,{default_branch:'main'});}
  if(url.includes('/contents/')&&(o.method||'GET')==='GET')return reply(404,{});
  if(url.includes('/contents/')&&o.method==='PUT')return reply(201,{});
  if(url.endsWith('/pages')&&(o.method||'GET')==='GET')return reply(404,{});
  if(url.endsWith('/pages')&&o.method==='POST')return reply(201,{});
  return reply(500,{});};
 const share=G.createGitHubShare({file:path.join(dir,'gh.enc'),safeStorage,fetcher,clientId:()=>'Iv1.abcdef123',wait:async()=>{}});
 assert.equal(share.available(),true);assert.equal(await share.account(),null);
 const start=await share.startSignIn();assert.equal(start.code,'ABCD-1234');
 assert.deepEqual(await share.finishSignIn(),{login:'batuarchv'});
 const r=await share.publish({slug:'Spring board',html:'<!doctype html><p>hi</p>'});
 assert.equal(r.url,'https://batuarchv.github.io/prism-boards/spring-board/');assert.equal(stored.private,false);assert.equal(stored.name,'prism-boards');
 assert.ok(calls.some(c=>c[0]==='PUT'&&c[1]==='/repos/batuarchv/prism-boards/contents/spring-board/index.html'));assert.ok(calls.some(c=>c[0]==='POST'&&c[1]==='/repos/batuarchv/prism-boards/pages'));
 assert.equal(G.createGitHubShare({file:path.join(dir,'x'),safeStorage,clientId:()=>''}).available(),false);
});
test('board strings cover every language and the right-click entries',()=>{
 const {keys}=require('../src/board-locales.js');const {catalog,languages}=require('../src/locales.js');
 for(const k of keys)for(const lang of languages.slice(1))assert.equal(typeof catalog[k]?.[lang],'string',k+':'+lang);
 for(const k of ['Open Board','Save Image to Board','New Board','Everything Only','Add Link to Board','Add Text to Board','Saved to {board}.'])assert.ok(catalog[k],k);
});

test('boards are collections: new boards, Everything only, old space boards kept, menu order',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-board-'));fs.mkdirSync(path.join(dir,'Moodboards'));
 fs.writeFileSync(path.join(dir,'Moodboards','work.json'),JSON.stringify({items:[{id:'n1',kind:'note',x:0,y:0,w:200,h:100,text:'old'}]}));
 const references=R.createReferences({dir:path.join(dir,'References')});
 const board=M.createMoodboard({dir:path.join(dir,'Moodboards'),references,surfaces:{send(){},register(){},preload:'',page:n=>n},spaces:()=>[{id:'personal',name:'Personal'},{id:'work',name:'Work'},{id:'private',name:'Private'}],currentSpace:()=>'personal'});
 const old=board.boards();assert.equal(old.length,1);assert.equal(old[0].id,'work');assert.equal(old[0].name,'Work');assert.equal(old[0].count,1,'a board from before 0.71 is kept');
 const pic=await board.ask('drop',{name:'a.png'},new Uint8Array(png(800,600)));
 const made=await board.ask('board-new',{name:'Spring',refs:[pic.ref.id]});assert.match(made.id,/^b-/);assert.equal(board.load(made.id).items.length,1);
 assert.equal((await board.ask('board-add',{id:made.id,refs:[pic.ref.id]})).added,0,'the same picture is not added twice');
 const r=await board.add({kind:'image',ref:pic.ref.id},{board:made.id});assert.equal(r.existed,true);
 const fresh=await board.add({kind:'note',text:'n'},{board:'new'});assert.notEqual(fresh.board,made.id);assert.equal(board.boards().length,3);
 assert.equal(board.menuBoards()[0].id,fresh.board);assert.equal(board.menuBoards()[0].last,true,'the board used last is first in the right-click menu');
 const lib=await board.ask('drop',{name:'b.png'},new Uint8Array(png(400,300)));assert.equal(references.load().length,2);
 await board.ask('board-rename',{id:made.id,name:'Spring light'});assert.equal(board.boards().find(b=>b.id===made.id).name,'Spring light');
 await board.ask('board-delete',{id:made.id});assert.equal(board.boards().some(b=>b.id===made.id),false);assert.ok(references.get(pic.ref.id),'deleting a board keeps its pictures');
 const idx=JSON.parse(fs.readFileSync(path.join(dir,'Moodboards','boards.json'),'utf8'));assert.equal(idx.version,2);assert.equal(idx.boards.some(b=>b.space==='private'),false);
 await assert.rejects(board.add({kind:'note',text:'x'},{board:'private'}));assert.equal(board.boards().some(b=>b.space==='private'),false);assert.ok(lib);
});
test('inspiration: groups Prism sees, pictures that fit a board, its spectrum',async()=>{
 const V=require('../src/vibe-core.js'),{createInspo}=require('../src/inspo.cjs');let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const pix=(a,b)=>{const N=48,d=new Uint8Array(N*N*4),A=V.rgbOf(a).map(v=>v+(rnd()-.5)*24),B=V.rgbOf(b).map(v=>v+(rnd()-.5)*24),share=.55+rnd()*.3;for(let i=0;i<N*N;i++){const c=(i%N)/N<share?A:B;d.set([c[0],c[1],c[2],255],i*4);}
  const s=new Uint8Array(288);for(let i=0;i<72;i++){const c=(i%9)/9<share?A:B;s.set([c[0],c[1],c[2],255],i*4);}return V.analysePixels(d,{small:s});};
 const refs=[];const add=(n,k,a,b,labels)=>{for(let i=0;i<n;i++)refs.push({id:k+i,...pix(a,b),labels:labels.map(t=>({t,c:.8})),at:Date.now()-refs.length});};
 add(7,'warm','#d9774a','#f2d6a2',['sunset','desert']);add(6,'green','#2f6b3a','#dfe8d2',['plant','leaf']);add(5,'night','#141a33','#3d4f9a',['city','night_sky']);
 refs.push({id:'shot',...pix('#ffffff','#eeeeee'),labels:[{t:'screenshot',c:.9}],utility:true,at:0});
 const references={load:()=>refs,get:id=>refs.find(r=>r.id===id),print:()=>null};
 const boardsMap={b1:['warm0','warm1','warm2','warm3']};let asked=null;
 const ai={boardNames:async gs=>{asked=gs;return gs.map(g=>({key:g.key,name:g.labels?.includes('plant')?'Botanical studies':'Group',words:['calm']}));}};
 const inspo=createInspo({references,ai,members:id=>boardsMap[id]||[],boards:()=>[{id:'b1'}]});
 const gs=await inspo.suggest({minSize:4});assert.ok(gs.length>=2);for(const g of gs)assert.equal(new Set(g.ids.map(x=>x.replace(/\d+$/,''))).size,1,g.ids.join());
 assert.equal(gs.some(g=>g.ids.includes('shot')),false,'screenshots are never grouped');assert.ok(gs.find(g=>g.ids[0].startsWith('green')).name==='Botanical studies');assert.ok(asked.length>=1);
 const fits=inspo.fitsFor('b1');assert.ok(fits.length>=1);for(const f of fits)assert.match(f.id,/^warm[4-6]$/);
 const sp=await inspo.spectrum('b1');assert.ok(sp.palette.length>=2);assert.ok(sp.facts.colors.includes('orange')||sp.facts.colors.includes('beige'));
 assert.equal(inspo.bestBoard('warm5')?.id,'b1');
});

const vm=require('node:vm'),{EventEmitter}=require('node:events');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function elements(){
 const nodes={},element=()=>({hidden:true,children:[],dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){},contains(){return false;}},
  addEventListener(k,f){this[k]=f;},append(){},replaceChildren(){},remove(){},focus(){},blur(){},setAttribute(){},querySelectorAll(){return [];}});
 const $=id=>nodes[id]??=element(),document=Object.assign(element(),{body:element(),documentElement:element(),getElementById:$,createElement:element});
 return {$,document,icon(){},addEventListener(){},applySurfaceTheme(){},setTimeout:()=>1,clearTimeout(){}};
}
test('board renderer flushes edits on switch, native close and quit, and routes late drops to their board',async t=>{
 const {dir,references}=fakeBoard();t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 class Window extends EventEmitter{
  webContents=new EventEmitter();isDestroyed(){return !!this.closed;}show(){}focus(){}async loadFile(){}
  close(){let stop=false;this.emit('close',{preventDefault(){stop=true;}});if(!stop){this.closed=true;this.emit('closed');}}
 }
 const app=new EventEmitter(),events=[];app.quit=()=>events.push('quit');
 let receive,ctx,finish;
 const board=M.createMoodboard({dir,app,BrowserWindow:Window,references,spaces:()=>[{id:'personal'},{id:'work'}],
  surfaces:{register(){},page:n=>n,send(w,s){events.push(s.type);receive(structuredClone(s));}}});
 const surface={on:f=>receive=f,send:(k,v)=>{events.push(k);board.command(k,v);},ask:(k,v)=>k==='drop'?new Promise(r=>finish=r):board.ask(k,v)};
 const env=elements(),load=()=>vm.runInNewContext(fs.readFileSync(require.resolve('../src/moodboard.js'),'utf8'),{...env,surface,BoardGrid:c=>{ctx=c;return {show(){},hide(){},refresh(){},isOpen:()=>false};}});
 const paste=text=>env.document.paste({preventDefault(){},clipboardData:{getData:k=>k==='text/plain'?text:''}});
 const w=board.open('personal');load();paste('first');paste('https://example.com/a.png');board.open('work');
 assert.equal(board.load('personal').items[0].text,'first');assert.equal(ctx.items().length,0);
 const pic=await board.ask('drop',{name:'a.png'},new Uint8Array(png()));finish(pic);await tick();
 assert.deepEqual(board.members('personal'),[pic.ref.id]);assert.equal(ctx.items().length,0);
 paste('second');w.close();assert.equal(w.closed,true);assert.equal(board.load('work').items[0].text,'second');
 const view={x:-22,y:-35,zoom:1.5,w:1100,h:700};board.store('work',{...board.load('work'),view});board.command('view','canvas');
 board.open('work');load();assert.deepEqual(ctx.board().view,view);assert.equal(ctx.board().shape,'canvas');assert.equal(env.$('mb-zoom').textContent,'150%');
 paste('last');app.emit('before-quit',{preventDefault(){events.push('prevent');}});await tick();
 assert.deepEqual(events.slice(-5),['prevent','flush','save','flushed','quit']);assert.equal(app.listenerCount('before-quit'),0);
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'work.json'))).items.at(-1).text,'last');
});
test('clipboard rejects malformed batches and exports consume the pending save',async t=>{
 const {dir,board}=fakeBoard();t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const note=M.normalizeItem({kind:'note',text:'fresh'});
 for(const bad of [null,{kind:'color'},{kind:'palette',colors:['#abcdef',2]},{kind:'font'},{kind:'link'},{kind:'image'},{kind:'note',w:0}])
  assert.equal(await board.ask('paste',[note,{x:1,y:1,w:10,h:10,...bad}]),null);
 assert.deepEqual(await board.ask('paste',[note]),[note]);
 board.command('board','work');assert.equal((await board.ask('export-page',{id:'work',items:[note]})).cancelled,true);
 assert.equal(board.load('work').items[0].text,'fresh');
 let html;const b=M.createMoodboard({dir,clipboard:{writeText(){}},share:{available:()=>true,async publish(v){html=v.html;return {url:'https://example.com',slug:v.slug};}}});
 b.command('board','work');await b.ask('share-publish',{id:'work',items:[note]});assert.match(html,/fresh/);
});
test('Everything ignores old results after typing and clearing',async()=>{
 const env=elements(),pending=[],refs=new Map();let run;
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/board-grid.js'),'utf8'),Object.assign(env,{ResizeObserver:class{observe(){}},setTimeout:f=>run=f}));
 const grid=env.BoardGrid({...env,refs,imgs:new Map(),board:()=>null,el:env.document.createElement,t:k=>k,fmt:k=>k,thumbs:async()=>{},
  surface:{ask:(k,v)=>k==='refs'?new Promise(resolve=>pending.push({query:v.query,resolve})):[]}});
 const show=grid.show('all'),target=env.$('mb-gsearch');target.value='red';target.input({target});await run();
 target.keydown({target,key:'Escape',preventDefault(){},stopPropagation(){}});assert.deepEqual(pending.map(p=>p.query),['','red','']);
 for(const n of [2,1,0])pending[n].resolve({items:[{id:String(n)}],total:1});await show;await tick();assert.deepEqual([...refs.keys()],['2']);
});
