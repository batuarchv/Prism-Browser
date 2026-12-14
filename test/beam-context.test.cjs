const test=require('node:test'),assert=require('node:assert/strict');
const {createBeamContext,words,excerpt,readable,QUESTION,THIS_PAGE}=require('../src/beam-context.cjs');
const view=(url,payload,{loading=false}={})=>({webContents:{isDestroyed:()=>false,isLoading:()=>loading,getURL:()=>url,getTitle:()=>'',executeJavaScript:async()=>JSON.stringify(payload)}});
test('questions, "this page" and words',()=>{for(const q of ['what was the hotel price?','Hangi sekmede uçak bileti vardı','bu sayfayı özetle','fiyat neydi','is it open on sunday'])assert.ok(QUESTION.test(q),q);
 for(const q of ['github','open settings','new tab'])assert.ok(!QUESTION.test(q),q);
 assert.ok(THIS_PAGE.test('summarize this page'));assert.ok(THIS_PAGE.test('bu sayfada ne yazıyor'));assert.ok(!THIS_PAGE.test('hotel prices'));
 assert.deepEqual(words('Which tab had the İstanbul hotel price?'),['istanbul','hotel','price']);
 assert.ok(!readable('https://www.paypal.com/x'));assert.ok(!readable('https://online.akbank.com/'));assert.ok(!readable('https://accounts.google.com/'));assert.ok(readable('https://www.booking.com/hotel'));
 const long='a '.repeat(3000)+'the hotel price is 120 euro '+'b '.repeat(3000);const part=excerpt(long,['hotel','price'],500);assert.ok(part.includes('120 euro')&&part.length<520);});
test('sources: matching tabs with their text, the current tab for "this page", history, never Private or banks',async()=>{
 const tabs=[{id:1,url:'https://www.booking.com/hotel/pera',title:'Pera Palace – Booking.com',view:view('https://www.booking.com/hotel/pera',{text:'Pera Palace Hotel. Price for 2 nights: €240. Free cancellation.',meta:'',selection:''})},
  {id:2,url:'https://github.com/batu/prism',title:'Prism · GitHub',view:view('https://github.com/batu/prism',{text:'A browser.',meta:'',selection:''})},
  {id:3,url:'https://www.paypal.com/myaccount',title:'PayPal',view:view('https://www.paypal.com/myaccount',{text:'Balance 1000',meta:'',selection:''})},
  {id:4,url:'https://secret.example/',title:'Hotel secret',space:'private',view:view('https://secret.example/',{text:'hotel',meta:'',selection:''})}];
 let active=tabs[0];const c=createBeamContext({tabs:()=>tabs,activeTab:()=>active,isPrivate:t=>t.space==='private'});
 for(const t of tabs)await c.capture(t);assert.ok(!c.pages.has(3)&&!c.pages.has(4),'banks and Private are never read');
 const history=[{url:'https://www.airbnb.com/rooms/1',title:'Hotel-like loft in Karaköy',visitedAt:Date.now()-86400000,visits:3},{url:'https://news.example/',title:'Weather'}];
 const r=await c.gather('what was the hotel price?',{history});
 assert.equal(r.sources[0].id,'tab:1');assert.ok(r.sources[0].text.includes('€240'));assert.ok(r.sources[0].current);
 assert.ok(r.sources.some(s=>s.id==='history:https://www.airbnb.com/rooms/1'&&s.visited));assert.ok(!r.sources.some(s=>s.id==='history:https://news.example/'));
 assert.ok(!r.sources.some(s=>s.id==='tab:4'),'no Private tab');assert.ok(!r.sources.some(s=>s.id==='tab:3'&&s.text),'no bank text');
 active=tabs[1];const here=await c.gather('summarize this page',{});assert.equal(here.sources[0].id,'tab:2');assert.equal(here.sources[0].text,'A browser.');
 const small=await c.gather('hotel price?',{history,small:true});assert.ok(small.sources.length<=7);
 const off=createBeamContext({tabs:()=>tabs,activeTab:()=>active,allowed:()=>false});assert.deepEqual((await off.gather('hotel?',{history})).sources,[]);});
