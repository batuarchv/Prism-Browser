const {test}=require('node:test'),assert=require('node:assert/strict');const {render}=require('../src/release-notes.cjs');const strings=require('../src/polish-locales.js');
const markdown='## 0.70.0 — Prism 0.1 Beta\n\n### New\n- **Boards.** Keep `pictures`.\n\n### Install\n- Open the file\n\n## 0.69.0 — Before\n\n- Old\n';
test('the installed version goes by its public name, older ones by their number',()=>{const html=render({markdown,version:'0.70.0',shown:'0.1 Beta'});assert.match(html,/You have Prism 0\.1 Beta\./);assert.match(html,/<span class="version">0\.1 Beta<\/span>/);assert.match(html,/<span class="version">0\.69\.0<\/span>/);assert.doesNotMatch(html,/Open the file/);assert.match(html,/<strong>Boards\.<\/strong> Keep <code>pictures<\/code>/);});
test('the new strings exist in every language',()=>{for(const [key,value] of Object.entries(strings))assert.deepEqual(Object.keys(value).sort(),['es','fr','pt','tr','uk'],key);});

// Buttons on Prism's own pages (0.1 Beta): a prism-notes://do/<command> link runs when the page follows it in its tab.
const notes=require('../src/release-notes.cjs');
test('a button is a link one of Prism’s own pages follows',()=>{
 assert.equal(notes.command('prism-notes://do/tour','prism-notes://discover'),'tour');assert.equal(notes.command('prism-notes://do/import-arc','prism-notes://arc'),'import-arc');
 for(const [url,from] of [['prism-notes://do/tour','https://example.com/'],['prism-notes://do/tour',''],['prism-notes://do/tour','about:blank'],['prism-notes://do/tour','prism-notes://do/tour'],['prism-notes://do/nothing','prism-notes://discover'],['prism-notes://release','prism-notes://discover'],['https://example.com/do/tour','prism-notes://discover'],['prism-notes://do/tour/extra','prism-notes://discover']])assert.equal(notes.command(url,from),'',url+' from '+from);});
test('a button runs from the tab’s own page and the page stays put; asking for the address runs nothing',async()=>{
 const ran=[],handlers={};notes.register({protocol:{handle:(scheme,fn)=>{handlers[scheme]=fn;}}},{root:__dirname,version:'0.70.0',run:cmd=>ran.push(cmd)});
 const tick=()=>new Promise(r=>setImmediate(r)),main={},tab=url=>({getURL:()=>url,mainFrame:main}),nav=(extra={})=>({prevented:false,preventDefault(){this.prevented=true;},isMainFrame:true,initiator:main,...extra});
 let event=nav();assert.equal(notes.button(tab('prism-notes://discover'),event,'prism-notes://do/privacy-report'),true);assert.equal(event.prevented,true);await tick();assert.deepEqual(ran,['privacy-report']);
 // Not a button, another page's link, a frame's link, or a link some other frame set off: nothing runs and the tab is left alone.
 for(const [page,url,extra] of [['prism-notes://discover','prism-notes://release',{}],['https://example.com/','prism-notes://do/tour',{}],['prism-notes://discover','prism-notes://do/tour',{isMainFrame:false}],['prism-notes://discover','prism-notes://do/tour',{initiator:{}}],['prism-notes://discover','prism-notes://do/format-disk',{}]]){
  event=nav(extra);assert.equal(notes.button(tab(page),event,url),false,url);assert.equal(event.prevented,false);}
 // The address itself, however it is asked for (a picture, a frame, a link on a web page), answers with nothing.
 const answer=await handlers['prism-notes']({url:'prism-notes://do/tour',headers:new Headers()});assert.equal(answer.status,204);await tick();assert.deepEqual(ran,['privacy-report']);});
test('Prism’s own pages are never shown inside another page',async()=>{
 const handlers={};notes.register({protocol:{handle:(scheme,fn)=>{handlers[scheme]=fn;}}},{root:require('node:path').join(__dirname,'..'),version:'0.70.0'});
 for(const url of ['prism-notes://release','prism-notes://discover','prism-notes://arc']){const answer=await handlers['prism-notes']({url,headers:new Headers()});assert.match(answer.headers.get('content-security-policy'),/frame-ancestors 'none'/,url);assert.equal(answer.headers.get('x-frame-options'),'DENY');assert.match(answer.headers.get('content-type'),/text\/html/);}});
