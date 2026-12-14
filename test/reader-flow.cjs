// Reader (0.45; in Lens as a book since 0.63.1), smoke profile, local pages: the address bar offers Reader on an article
// and not on a short page; Reader opens in Lens laid out like Apple Books (pages, page numbers, arrow keys turn the page)
// without navigation, sidebars or comments; Apple Intelligence's tidy-up hides the blocks it names and shows its
// summary, with a way back to the original; appearance choices apply and are remembered; Esc closes the Lens; Open as
// tab opens the article as a normal tab; a link opens in the tab and closes Reader.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=8000){const deadline=Date.now()+ms;while(!await check()){if(Date.now()>deadline)throw Error(message);await delay(100);}}
const para=i=>`<p>Paragraph ${i} of the story, where the glassmaker explains how light bends through a prism, why the colours separate, and what that means for the people who build browsers, windows and lenses for a living, and why every one of them keeps a small prism on the desk.</p>`;
const ARTICLE=`<!doctype html><html lang="en"><head><title>How light bends | The Glass Gazette</title><meta property="og:site_name" content="The Glass Gazette"><meta name="author" content="Ada Lovelace"><meta property="article:published_time" content="2026-10-29T10:00:00Z"></head><body>
<header class="site-header"><nav><a href="/">Home</a> <a href="/news">News</a> <a href="/sport">Sport</a> MENU-TEXT</nav></header>
<div class="layout"><aside class="sidebar"><h3>Trending</h3><ul><li><a href="/a">SIDEBAR-LINK one</a></li><li><a href="/b">SIDEBAR-LINK two</a></li></ul></aside>
<article class="post"><h1>How light bends</h1><p class="byline">By Ada Lovelace</p>${[1,2,3].map(para).join('')}<figure><img src="/photo.png" width="600" alt="A prism"><figcaption>A prism on a desk.</figcaption></figure>
<h2>The colours</h2>${[4,5,6,7,8,9,10].map(para).join('')}<p>NEWSLETTER-TEXT Get the Glass Gazette in your inbox every morning, with the day's best stories, picked by our editors.</p><blockquote>Light is a wave and a particle, and a very good teacher.</blockquote><ul><li>Red bends least</li><li>Violet bends most</li></ul><pre><code>n = c / v</code></pre>
<p>Read <a href="/next">the next story</a> for more about lenses and their long, careful history in optics.</p>${[11,12,13,14,15,16,17,18,19,20,21,22].map(para).join('')}</article>
<section class="comments"><h3>Comments</h3><p>COMMENT-TEXT great article, I loved every word of it and would like to share it with my friends, family and neighbours.</p></section></div>
<footer>FOOTER-TEXT © The Glass Gazette</footer><script>document.title+=''</script></body></html>`;
exports.run=async({app,win,makeTab,selectTab,action,snapshot,settings,reader,peek,ai,tabs})=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const server=http.createServer((q,r)=>{if(q.url==='/photo.png'){r.writeHead(200,{'Content-Type':'image/png'});r.end(png);return;}r.writeHead(200,{'Content-Type':'text/html'});
  r.end(q.url==='/story'?ARTICLE:q.url==='/next'?'<title>Next story</title><p>Next</p>':'<title>Short</title><p>Just a short page.</p>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const reports=path.resolve(__dirname,'../reports');fs.mkdirSync(reports,{recursive:true});
 // Apple Intelligence stand-in: names the newsletter block and writes a summary, after a moment like the real model.
 let asked=null;ai.readerTidy=async input=>{asked=input;await delay(600);const i=input.blocks.find(b=>/NEWSLETTER-TEXT/.test(b.text))?.i;return {remove:[i,0,999],summary:'A glassmaker explains how a prism bends light and splits it into colours.'};};
 try{await win.webContents.executeJavaScript('finishSetup()').catch(()=>{});
  const t=makeTab(base+'/short');selectTab(t.id);const active=()=>snapshot().tabs.find(x=>x.id===t.id);
  await eventually(()=>t.view&&!t.view.webContents.isLoading()&&t.view.webContents.getTitle()==='Short','short page');await delay(1500);
  assert.equal(!!active().readerable,false,'no Reader on a short page');
  assert.match(String((await action('reader-toggle'))?.error||''),/isn’t available/,'asking anyway explains');
  await t.view.webContents.loadURL(base+'/story');await eventually(()=>active().readerable===true,'Reader offered on the article',6000);
  assert.equal(await win.webContents.executeJavaScript("!document.getElementById('reader').hidden"),true,'the address bar shows the Reader button');
  const t0=Date.now();await action('reader-toggle');console.log('reader opened in '+(Date.now()-t0)+' ms');
  // It opens in Lens.
  assert.equal(peek().isOpen(),true,'Reader opens in Lens');const lens=peek().lens();assert.ok(lens.content,'the Lens holds Reader');
  const rv=()=>reader().view().webContents;assert.equal(lens.view.webContents,rv());
  await eventually(async()=>(await rv().executeJavaScript("document.getElementById('reader-title').textContent"))==='How light bends','Reader shows the title');
  assert.equal(active().reader,true);
  await eventually(async()=>await lens.win.webContents.executeJavaScript("document.body.classList.contains('reader')&&document.getElementById('peek-address').value"),'the Lens bar shows the title');
  const bar=await lens.win.webContents.executeJavaScript("({title:document.getElementById('peek-address').value,readOnly:document.getElementById('peek-address').readOnly,nav:getComputedStyle(document.querySelector('.peek-nav')).display,tab:!document.getElementById('peek-tab').hidden})");
  assert.deepEqual(bar,{title:'How light bends',readOnly:true,nav:'none',tab:true},'Lens bar: title, no back/forward, Open as tab');
  const page=await rv().executeJavaScript(`({body:document.getElementById('reader-body').innerText,meta:document.getElementById('reader-meta').textContent,site:document.getElementById('reader-site').textContent,imgs:[...document.querySelectorAll('#reader-body img')].map(i=>i.getAttribute('src')),quote:!!document.querySelector('#reader-body blockquote'),code:!!document.querySelector('#reader-body pre code'),h2:document.querySelector('#reader-body h2')?.textContent,links:[...document.querySelectorAll('#reader-body a')].map(a=>a.href)})`);
  for(const n of [1,4,22])assert.match(page.body,new RegExp('Paragraph '+n+' of the story'),'paragraph '+n);
  for(const junk of ['MENU-TEXT','SIDEBAR-LINK','COMMENT-TEXT','FOOTER-TEXT'])assert.ok(!page.body.includes(junk),junk+' left out');
  assert.equal(page.site,'The Glass Gazette');assert.match(page.meta,/Ada Lovelace/);assert.match(page.meta,/min read/);assert.equal(page.h2,'The colours');assert.ok(page.quote&&page.code,'quote and code kept');
  assert.deepEqual(page.imgs,[base+'/photo.png'],'images become absolute');assert.deepEqual(page.links,[base+'/next']);
  assert.ok(!page.body.includes('How light bends'),'the title is not repeated in the body');assert.ok(!/By Ada/.test(page.body),'the byline is not repeated');
  // Apple Intelligence: asked with numbered blocks, the newsletter block hides, the summary opens the chapter.
  await eventually(async()=>(await rv().executeJavaScript("PrismBook.state().tidy"))!==null,'the tidy-up arrives');
  assert.ok(asked&&asked.blocks.length>10&&asked.title==='How light bends','the model saw the article as blocks');
  const tidied=await rv().executeJavaScript(`({gone:[...document.querySelectorAll('#reader-body .gone')].map(e=>e.textContent.slice(0,15)),summary:document.getElementById('reader-summary-text').textContent,shown:!document.getElementById('reader-summary').hidden,chip:document.getElementById('reader-ai-label').textContent,remove:PrismBook.state().tidy.remove})`);
  assert.deepEqual(tidied.gone,['NEWSLETTER-TEXT'],'only the newsletter block hides (never the first blocks, never out of range)');assert.ok(tidied.shown);assert.match(tidied.summary,/glassmaker/);assert.match(tidied.chip,/Apple Intelligence/);
  await rv().executeJavaScript("document.getElementById('reader-ai').click();true");
  assert.equal(await rv().executeJavaScript("document.querySelectorAll('#reader-body .gone').length+(document.getElementById('reader-summary').hidden?0:1)"),0,'Show original brings everything back');
  await rv().executeJavaScript("document.getElementById('reader-ai').click();true");
  // The book: pages, page numbers, arrow keys turn a page.
  await delay(500);let book=await rv().executeJavaScript('PrismBook.state()');console.log('book',JSON.stringify({page:book.page,pages:book.pages,cols:book.cols,view:book.view}));
  assert.equal(book.layout,'pages');assert.ok(book.pages>=2,'the article takes more than one view');
  assert.equal(await rv().executeJavaScript("document.getElementById('reader-page-a').textContent"),'1');
  fs.writeFileSync(path.join(reports,'reader-book-light.png'),(await rv().capturePage()).toPNG());
  rv().focus();rv().sendInputEvent({type:'keyDown',keyCode:'Right'});rv().sendInputEvent({type:'keyUp',keyCode:'Right'});
  await eventually(async()=>(await rv().executeJavaScript('PrismBook.state().page'))===1,'→ turns the page');await delay(600);
  assert.equal(await rv().executeJavaScript("Math.round(document.getElementById('reader-scroll').scrollLeft)"),book.view,'the next view starts exactly one width on');
  assert.equal(await rv().executeJavaScript("document.getElementById('reader-page-a').textContent"),String(1+book.cols),'page numbers follow');
  fs.writeFileSync(path.join(reports,'reader-book-page2.png'),(await rv().capturePage()).toPNG());
  rv().sendInputEvent({type:'keyDown',keyCode:'Left'});await eventually(async()=>(await rv().executeJavaScript('PrismBook.state().page'))===0,'← turns back');await delay(700);
  // Appearance: choices apply at once and are remembered; the place is kept.
  await rv().executeJavaScript("document.getElementById('reader-style').click();true");await delay(300);fs.writeFileSync(path.join(reports,'reader-book-menu.png'),(await rv().capturePage()).toPNG());
  await rv().executeJavaScript("document.querySelector('.theme.sepia').click();document.querySelector('.font[data-value=charter]').click();document.getElementById('reader-larger').click();true");
  await eventually(()=>settings.reader.theme==='sepia'&&settings.reader.font==='charter'&&settings.reader.size===20,'appearance saved: '+JSON.stringify(settings.reader));
  assert.equal(await rv().executeJavaScript('document.documentElement.dataset.reader'),'sepia');
  await rv().executeJavaScript("document.body.click();true");await delay(600);fs.writeFileSync(path.join(reports,'reader-book-calm.png'),(await rv().capturePage()).toPNG());
  await rv().executeJavaScript("document.getElementById('reader-style').click();document.querySelector('.seg[data-value=scroll]').click();true");
  await eventually(()=>settings.reader.layout==='scroll','scrolling view saved');assert.equal(await rv().executeJavaScript("getComputedStyle(document.getElementById('reader-scroll')).overflowY"),'auto');
  await rv().executeJavaScript("document.querySelector('.seg[data-value=pages]').click();document.querySelector('.theme.auto').click();document.body.click();true");await eventually(()=>settings.reader.layout==='pages'&&settings.reader.theme==='auto','back to pages');
  if(process.env.PRISM_READER_HOLD)await delay(+process.env.PRISM_READER_HOLD);
  // Esc closes the Lens and Reader.
  rv().sendInputEvent({type:'keyDown',keyCode:'Escape'});await eventually(()=>active().reader===false&&!peek().isOpen(),'Esc closes Reader');
  // Open as tab: the article's page as a normal tab.
  await action('reader-toggle');await eventually(()=>active().reader===true&&peek().isOpen(),'Reader again');
  const before=tabs.length;await peek().lens().win.webContents.executeJavaScript("document.getElementById('peek-tab').click();true");
  await eventually(()=>tabs.length===before+1&&!peek().isOpen()&&active().reader===false,'Open as tab opens a tab and closes Reader');
  const opened=tabs[tabs.length-1];await eventually(()=>opened.view&&opened.view.webContents.getURL()===base+'/story','the new tab shows the article page');
  selectTab(t.id);await delay(300);
  // A link opens in the tab and closes Reader.
  await action('reader-toggle');await eventually(()=>active().reader===true,'Reader once more');
  await eventually(async()=>(await rv().executeJavaScript("document.querySelectorAll('#reader-body a').length"))>0,'links drawn');
  await rv().executeJavaScript("document.querySelector('#reader-body a').click();true");
  await eventually(()=>t.view.webContents.getURL()===base+'/next'&&active().reader===false&&!peek().isOpen(),'link opens in the tab and Reader ends');
  // With the tidy-up switched off, the model is not asked.
  settings.reader={...settings.reader,ai:false};asked=null;await t.view.webContents.loadURL(base+'/story');await eventually(()=>active().readerable===true,'article again',6000);
  await action('reader-toggle');await eventually(()=>active().reader===true,'Reader without AI');await delay(900);assert.equal(asked,null,'no tidy-up when it is off');
  settings.reader={...settings.reader,ai:true};
  console.log('reader flow passed');
 }finally{server.close();app.exit(0);}
};
