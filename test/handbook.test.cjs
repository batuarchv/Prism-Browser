// The Prism Handbook's page: what it is made of, what it may load, and how it is wired into Prism.
// (test/handbook-content.test.cjs holds the words; test/handbook-flow.cjs opens the book in the real app.)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const book=require('../src/handbook.cjs'),content=require('../src/handbook-content.js'),doodles=require('../src/handbook-doodles.cjs'),notes=require('../src/release-notes.cjs'),keys=require('../src/shortcut-keys.js'),{normalizeSettings,setting}=require('../src/settings.cjs');
require('../src/handbook-locales.js');const {translate}=require('../src/locales.js');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const page=(o={})=>book.page({root,secret:'s3cret',...o});

test('the book has a page for the cover, every rule, the keys and the end, in order',()=>{
 const html=page(),ids=[...html.matchAll(/<article class="page [^"]*" id="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids.slice(0,5),['cover','contents','title','preface','rule0']);
 assert.deepEqual(ids.slice(5,5+content.RULES.length),content.RULES.map(r=>r.id));
 assert.deepEqual(ids.slice(5+content.RULES.length).filter(id=>id!=='yours'),['keys','end','back-inside','back']);
 assert.equal(ids.length%2,0,'the pages pair up into sheets');
 assert.equal(new Set(ids).size,ids.length,'no id twice');
 for(const c of content.CHAPTERS)assert.match(html,new RegExp(`data-chapter="${c[0]}"`),c[0]);
 assert.match(html,/Rule 0[\s\S]*It’s your browser[\s\S]*Rule 0[\s\S]*It’s your browser/,'the last page says rule 0 again');});

test('every rule has its drawing, and a photo only when this copy of Prism holds it',()=>{
 for(const id of ['cover','title','preface','rule0','keys','end',...content.RULES.map(r=>r.doodle)])assert.match(String(doodles[id]||''),/^<svg/,id);
 const all=book.render(book.data({has:()=>true})),none=book.render(book.data({has:()=>false}));
 assert.equal((all.match(/<a class="photo"/g)||[]).length,content.RULES.length);assert.doesNotMatch(none,/class="photo"/);assert.doesNotMatch(none,/<img/);
 // The photos that are in the repository are the ones the page asks for.
 const dir=path.join(root,'assets','handbook'),have=fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.webp')).map(f=>f.slice(0,-5)):[];
 for(const id of have)assert.ok(content.RULES.some(r=>r.shot===id),'stray photo '+id);
 const html=page();for(const r of content.RULES)assert.equal(html.includes(`/shot/${r.shot}.webp`),have.includes(r.shot),r.shot);});

test('the page shows the person’s own keys and leaves out the ones they cleared',()=>{
 const d=book.data({shortcuts:keys.assign?{beam:'CmdOrCtrl+Shift+B',tidy:''}:{},mac:true}),rule=id=>d.rules.find(r=>r.id===id);
 assert.deepEqual(rule('beam').keys,['⇧⌘B']);assert.deepEqual(rule('tidy').keys,[]);assert.deepEqual(rule('tabs').keys,['⇧⌘T']);
 assert.ok(rule('lens').keys.includes('⇧ click'),'a literal key stays as written');
 assert.ok(!d.book.keys.some(([name])=>name==='Tidy tabs'),'a cleared key is not in the list of keys');
 assert.ok(d.book.keys.some(([name,key])=>name==='Beam'&&key==='⇧⌘B'));
 for(const r of d.rules)assert.equal(new Set(r.keys).size,r.keys.length,r.id+' repeats a key');});

test('the book speaks the person’s language',()=>{
 for(const lang of ['tr','es','pt','fr','uk']){const html=page({lang,t:k=>translate(lang,k)});assert.match(html,new RegExp(`<html lang="${lang}"`));assert.ok(html.includes(`<title>${translate(lang,'Prism Handbook')}</title>`),lang);
  assert.ok(!html.includes('>Try it<')&&!html.includes('Ask the Beam'),lang+' still has English');}
 assert.match(page({lang:'tr',t:k=>translate('tr',k)}),/Işın’a sor/);assert.match(page({lang:'xx'}),/<html lang="en"/);});

test('the page loads only its own script and photos, and carries its fonts',()=>{
 const html=page(),csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
 assert.equal(csp,"default-src 'none'; script-src prism-notes:; style-src 'unsafe-inline'; font-src data:; img-src prism-notes:; base-uri 'none'; form-action 'none'");
 assert.equal((html.match(/<script/g)||[]).length,1);assert.match(html,/<script src="prism-notes:\/\/handbook\/s3cret\/book\.js"><\/script>/);
 assert.doesNotMatch(html,/\son[a-z]+\s*=/i,'no inline handlers');assert.doesNotMatch(html,/javascript:/i);
 assert.equal((html.match(/url\("data:font\/woff2;base64,/g)||[]).length,4,'Prism Sans and three cuts of the handwriting');
 const links=[...html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)].map(m=>m[1]);
 for(const u of links)assert.ok(/^prism-notes:\/\/handbook\/s3cret\/(book\.js|shot\/[a-z0-9-]+\.webp)$/.test(u)||/^prism-notes:\/\/do\/[a-z-]+$/.test(u)||u===content.BOOK.end.link[1],u);
 assert.match(html,new RegExp(`href="${content.BOOK.end.link[1]}" target="_blank" rel="noopener"`),'the one web link opens beside the book');});

test('a Try button only runs a command Prism already lets its own pages run',()=>{
 const html=page(),cmds=[...html.matchAll(/prism-notes:\/\/do\/([a-z-]+)/g)].map(m=>m[1]);assert.ok(cmds.length>=3);
 for(const cmd of cmds){assert.ok(content.TRY.includes(cmd),cmd);assert.equal(notes.command('prism-notes://do/'+cmd,'prism-notes://handbook#beam'),cmd);assert.equal(notes.command('prism-notes://do/'+cmd,'https://example.com/'),'');}
 assert.equal(notes.command('prism-notes://do/import-arc','prism-notes://handbook'),'import-arc','as from any of Prism’s pages');
 assert.equal(notes.command('prism-notes://do/quit','prism-notes://handbook'),'');});

test('only the book’s own files can be asked for',()=>{
 assert.equal(book.asset(root,'book.js').file,path.join(root,'src','handbook-book.js'));assert.match(book.asset(root,'book.js').type,/javascript/);
 assert.deepEqual(book.asset(root,'shot/beam.webp'),{file:path.join(root,'assets','handbook','beam.webp'),type:'image/webp'});
 for(const bad of ['','shot/../../package.json','shot/%2e%2e/x.webp','shot/nope.webp','shot/beam.png','shot/beam.webp/..','../src/main.cjs','fonts/PrismSans-Variable.woff2','handbook-book.js','constructor','__proto__','book.js/','BOOK.JS','shot/Beam.webp'])assert.equal(book.asset(root,bad),null,bad);});

test('Prism serves the book, and its files only under the word the page knows',async()=>{
 let handler=null;notes.register({protocol:{handle:(scheme,fn)=>{assert.equal(scheme,'prism-notes');handler=fn;}}},{root,version:'0.70.0',handbook:()=>({lang:'tr',shortcuts:{},mac:true}),t:k=>translate('tr',k)});
 const get=url=>handler({url});
 const res=await get('prism-notes://handbook'),html=await res.text();assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/text\/html/);assert.match(res.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(html,/<html lang="tr"/);
 const word=html.match(/prism-notes:\/\/handbook\/([0-9a-f]{24})\/book\.js/)?.[1];assert.ok(word,'the page names its script under a made-up word');
 const js=await get(`prism-notes://handbook/${word}/book.js`);assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/javascript/);assert.equal(js.headers.get('x-content-type-options'),'nosniff');assert.equal(await js.text(),read('src/handbook-book.js'));
 for(const url of ['prism-notes://handbook/book.js','prism-notes://handbook/shot/beam.webp',`prism-notes://handbook/${'0'.repeat(24)}/book.js`,`prism-notes://handbook/${word}/`,`prism-notes://handbook/${word}/shot/../../../package.json`,`prism-notes://handbook/${word}/fonts/PrismSans-Variable.woff2`,`prism-notes://handbook/${word}`])assert.equal((await get(url)).status,404,url);
 const shot=html.match(/prism-notes:\/\/handbook\/[0-9a-f]{24}\/shot\/[a-z0-9-]+\.webp/)?.[0];if(shot){const img=await get(shot);assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/webp');}
 // The other pages are as they were.
 assert.match(await (await get('prism-notes://discover')).text(),/Prism/);assert.equal((await get('prism-notes://do/beam')).status,204);});

test('finding the book is one saved yes or no',()=>{
 assert.equal(normalizeSettings({}).handbookFound,false);assert.equal(setting('handbookFound',true),true);assert.equal(setting('handbookFound','yes'),undefined);assert.equal(normalizeSettings({handbookFound:'yes'}).handbookFound,false);});

test('the way in is the pyramid in Settings, and nothing else before it is found',()=>{
 const main=read('src/main.cjs'),html=read('src/index.html'),egg=read('src/handbook-egg.js');
 assert.match(main,/if\(name==='handbook'\)\{/);assert.match(main,/if\(name==='handbook-words'\)return \{label:/);assert.match(main,/require\('\.\/handbook-locales\.js'\)/);
 assert.match(main,/\.\.\.\(settings\.handbookFound\?\[\['handbook','Prism Handbook'/,'the Beam knows the book only once it is found');
 assert.doesNotMatch(main,/label:'Prism Handbook'/,'no menu item gives it away');
 for(const f of ['src/discover.cjs','src/tips.js','src/tour.js','src/onboarding.js'])if(fs.existsSync(path.join(root,f)))assert.doesNotMatch(read(f),/handbook/i,f);
 assert.match(html,/<link rel="stylesheet" href="handbook-egg\.css">/);assert.match(html,/<script src="handbook-egg\.js"><\/script>/);assert.doesNotMatch(html,/handbook-locales\.js/,'the window does not carry the whole book’s words');
 assert.match(html,/<div class="prefs-title"><img class="settings-logo"/);assert.match(html,/<div class="prefs-footer">/);
 assert.match(egg,/set-setting',\{key:'handbookFound',value:true\}/);assert.match(egg,/action\('handbook'\)/);
 for(const word of ['Open the Prism Handbook','Oh. You found me.'])for(const lang of ['tr','es','pt','fr','uk'])assert.notEqual(translate(lang,word),word,lang+' '+word);});

test('the easter egg counts three clicks, then stays found',()=>{
 // A tiny stand-in for the two elements it touches.
 const made=[],el=tag=>{const e={tag,children:[],style:{setProperty(){}},listeners:{},hidden:false,attrs:{},className:'',textContent:'',offsetParent:{},
  setAttribute(k,v){this.attrs[k]=v;},append(...c){this.children.push(...c);},addEventListener(t,f){this.listeners[t]=f;},removeEventListener(t){delete this.listeners[t];},remove(){this.gone=true;},
  getBoundingClientRect:()=>({left:0,top:0,width:20,height:20}),animate:()=>({cancel(){},finished:Promise.resolve()}),getTotalLength:()=>10};made.push(e);return e;};
 const before={document:globalThis.document,matchMedia:globalThis.matchMedia};
 globalThis.document={createElement:el,createElementNS:(ns,tag)=>el(tag)};globalThis.matchMedia=()=>({matches:false});
 try{const {prismHandbookEgg}=require('../src/handbook-egg.js'),logo=el('img'),footer=el('div');let found=0,opened=0;
  const egg=prismHandbookEgg(logo,footer,{onFound:()=>found++,onOpen:()=>opened++,label:'Open',words:'Found'}),button=made.find(e=>e.tag==='button');
  assert.equal(button.hidden,true);assert.equal(button.attrs['aria-label'],'Open');
  logo.listeners.click();logo.listeners.click();assert.equal(found,0);assert.equal(button.hidden,true);
  footer.offsetParent=null;logo.listeners.click();assert.equal(found,0,'nothing happens while the footer is not shown');footer.offsetParent={};
  logo.listeners.click();assert.equal(found,1);assert.equal(button.hidden,false);
  logo.listeners.click();logo.listeners.click();assert.equal(found,1,'found once');
  button.listeners.click();assert.equal(opened,1);egg.remove();assert.equal(logo.listeners.click,undefined);
  const again=el('img');prismHandbookEgg(again,el('div'),{found:true});assert.equal(made.filter(e=>e.tag==='button').at(-1).hidden,false,'a found book is there from the start');}
 finally{globalThis.document=before.document;globalThis.matchMedia=before.matchMedia;}});

test('the handwriting font is credited and the photos ship with the app',()=>{
 assert.match(read('THIRD-PARTY-NOTICES.md'),/Shantell Sans/);assert.ok(fs.existsSync(path.join(root,'src','fonts','ShantellSans-OFL.txt')));
 assert.match(read('scripts/package.cjs'),/'assets'/,'assets/handbook rides with assets');});
