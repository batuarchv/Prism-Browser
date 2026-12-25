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
 assert.deepEqual(board.boards().map(b=>b.id),['personal','work']);
 await board.add({kind:'link',url:'https://example.com/',title:'Example'},{board:'work'});await board.add({kind:'note',text:'idea'});
 const work=JSON.parse(fs.readFileSync(path.join(dir,'Moodboards','work.json'),'utf8')),personal=JSON.parse(fs.readFileSync(path.join(dir,'Moodboards','personal.json'),'utf8'));
 assert.equal(work.items[0].kind,'link');assert.equal(personal.items[0].text,'idea');
 await board.add({kind:'note',text:'x'},{board:'private'});assert.equal(fs.existsSync(path.join(dir,'Moodboards','private.json')),false);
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
 for(const k of ['Open Board','Add Image to Board','Save to References','Add Link to Board','Add Text to Board'])assert.ok(catalog[k],k);
});
