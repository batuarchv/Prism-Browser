const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/reading-list.cjs');const {pageMenu}=require('../src/page-menu.cjs');
test('adding keeps web pages only, newest first, and moves a repeat to the top as unread',()=>{
 let {list,added}=R.addToReadingList([],{url:'https://a.example/story',title:'  A   story ',minutes:6,excerpt:'About A'},1);assert.equal(added.title,'A story');
 ({list}=R.addToReadingList(list,{url:'https://b.example/'},2));assert.deepEqual(list.map(e=>e.title),['b.example','A story']);
 list=R.setRead(list,list[1].id,true,3);const again=R.addToReadingList(list,{url:'https://a.example/story'},4);
 assert.equal(again.existed,true);assert.equal(again.list.length,2);assert.equal(again.list[0].url,'https://a.example/story');assert.equal(again.list[0].readAt,undefined);assert.equal(again.list[0].minutes,6,'keeps what it knew');
 for(const url of ['javascript:alert(1)','file:///etc/passwd','https://user:pw@x.example/','prism://settings',''])assert.equal(R.addToReadingList(list,{url}).added,null,url);});
test('read, unread, remove and clear read',()=>{
 let list=[];for(let i=0;i<4;i++)list=R.addToReadingList(list,{url:'https://x.example/'+i},i+1).list;
 list=R.setRead(list,list[0].id,true,10);list=R.setRead(list,list[2].id,true,20);
 let view=R.readingView(list);assert.equal(view.unread.length,2);assert.deepEqual(view.read.map(e=>e.url),['https://x.example/1','https://x.example/3']);
 list=R.setRead(list,view.read[0].id,false);assert.equal(R.readingView(list).unread.length,3);
 list=R.removeFromReadingList(list,list[0].id);assert.equal(list.length,3);list=R.clearRead(list);assert.equal(list.length,3-R.readingView(list).read.length);assert.ok(list.every(e=>!e.readAt));});
test('stored lists are cleaned: bad rows, duplicates and the size limit',()=>{
 const raw=[{id:'a',url:'https://ok.example/',title:'x'.repeat(500),at:1},{id:'b',url:'https://ok.example/',at:2},{id:'BAD ID',url:'https://c.example/',at:3},{id:'d',url:'ftp://c.example/',at:4},{id:'e',url:'https://e.example/',at:5,minutes:-3,excerpt:'y'.repeat(900)},null,'x'];
 const out=R.normalizeReadingList(raw);assert.deepEqual(out.map(e=>e.id),['a','e']);assert.equal(out[0].title.length,300);assert.equal(out[1].minutes,undefined);assert.equal(out[1].excerpt.length,280);
 const many=Array.from({length:R.LIMIT+20},(_,i)=>({id:'i'+i,url:'https://m.example/'+i,at:i}));assert.equal(R.normalizeReadingList(many).length,R.LIMIT);
 assert.deepEqual(R.normalizeReadingList({}),[]);});
test('page menu offers Add Link/Page to Reading List only when allowed',()=>{
 const wc={isDestroyed:()=>false,focus(){},navigationHistory:{canGoBack:()=>false,canGoForward:()=>false}};const got=[];
 const items=pageMenu({wc,params:{linkURL:'https://news.example/a',linkText:' Big news '},readLater:p=>got.push(p),openTab(){},clipboard:{writeText(){}}});
 items.find(i=>i.label==='Add Link to Reading List').click();assert.deepEqual(got[0],{url:'https://news.example/a',title:'Big news'});
 items.find(i=>i.label==='Add Page to Reading List').click();assert.equal(got[1],undefined);
 const unsafe=pageMenu({wc,params:{linkURL:'javascript:void 0'},readLater:()=>{},openTab(){},clipboard:{writeText(){}}});assert.ok(!unsafe.some(i=>i.label==='Add Link to Reading List'));
 const privateMenu=pageMenu({wc,params:{linkURL:'https://news.example/a'},openTab(){},clipboard:{writeText(){}}});assert.ok(!privateMenu.some(i=>/Reading List/.test(i.label||'')));});
test('new strings are translated into every language',()=>{require('../src/checkup-locales.js');const {catalog,languages}=require('../src/locales.js');const {add}=require('../src/checkup-locales.js');for(const key of Object.keys(add))for(const lang of languages.slice(1))assert.equal(typeof catalog[key]?.[lang],'string',key+':'+lang);});
