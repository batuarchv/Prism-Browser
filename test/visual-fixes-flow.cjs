// The visual fixes of January 2027, checked in the real app (PRISM_TEST_FLOW=visual-fixes-flow.cjs):
//  1. the Downloads and Extensions popovers show their list and never scroll on into Settings' own headings and cards;
//  2. in the smallest window the Settings list stays clear of the version line, and scrolls to the place you open;
//  3. the site popover's Tint label is whole in every language, on the same line as its swatches;
//  4. Prism's own pages show "Prism" and the pyramid in the address field and on the tab, never prism-notes://…;
//  5. no menu bar item, Keyboard command, Imports line, Passwords card or Privacy Report line is left in English.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,selectTab,toolWindows,settings})=>{const {session,webContents,Menu}=require('electron');let failed=0;
 const check=async(name,fn)=>{try{await fn();console.log('ok',name);}catch(e){failed++;console.log('FAIL',name,e.message);}};
 const js=code=>win.webContents.executeJavaScript(code);
 const tool=()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&/[?&]tool=panel/.test(w.getURL()));
 const tjs=code=>tool().executeJavaScript(code);
 const open=async(section,anchor)=>{toolWindows.closeAll();await wait(300);await action('open-tool',anchor?{section,anchor}:{section});await wait(1500);};
 for(const p of ['persist:smoke','persist:prism'])try{session.fromPartition(p).protocol.handle('https',()=>new Response('<!doctype html><title>Page</title><body style="height:3000px">Page</body>',{headers:{'content-type':'text/html'}}));}catch{}
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}
 win.setBounds({x:60,y:40,width:1240,height:828});win.show();await action('set-setting',{key:'language',value:'en'});
 const site=makeTab('https://example.com/',true);await wait(1500);

 // 1. Popovers. Settings builds headings, cards and notes into the same panes; a popover must not show or scroll to them.
 for(const [section,pane] of [['quick-downloads','downloads'],['quick-extensions','extensions']])await check(section+' shows its list and nothing of Settings',async()=>{
  await open(section,{x:240,y:700,left:12});
  // Stand-ins for what Settings features add to the pane (Experimental under Downloads, Agents under Extensions).
  const r=JSON.parse(await tjs(`(()=>{const pane=document.querySelector('[data-pane=${pane}]'),c=document.getElementById('prefs-content');
   for(const [tag,cls] of [['h3',''],['div','settings-group'],['p','section-description']]){const e=document.createElement(tag);e.className=cls;e.dataset.standIn='';e.textContent='Settings only';e.style.minHeight='60px';pane.append(e);}
   const shown=[...pane.children].filter(e=>e.matches('h3,.settings-group,.section-description')&&e.getBoundingClientRect().height>0).map(e=>e.tagName+'.'+e.className+' '+e.textContent.trim().slice(0,30));
   const out={mode:document.getElementById('preferences').dataset.mode,shown,scroll:c.scrollHeight-c.clientHeight};pane.querySelectorAll('[data-stand-in]').forEach(e=>e.remove());return JSON.stringify(out);})()`));
  assert.notEqual(r.mode,'settings');assert.deepEqual(r.shown,[]);assert.ok(r.scroll<=1,'the popover scrolls by '+r.scroll+'px');});

 // 2. Settings in the smallest window: the list ends above the version line and brings the open place into view.
 win.setBounds({x:60,y:40,width:760,height:560});await wait(500);
 const nav=`(()=>{const R=e=>{const b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom};};const nav=document.querySelector('#prefs-nav'),list=nav.querySelector('.prefs-cats'),cur=list.querySelector('[aria-current=page]'),foot=document.querySelector('.prefs-footer #prism-version')||document.querySelector('.prefs-footer');
  return JSON.stringify({navOver:nav.scrollHeight-nav.clientHeight,list:R(list),hidden:list.scrollHeight-list.clientHeight,above:list.hasAttribute('data-above'),below:list.hasAttribute('data-below'),cur:cur&&R(cur),foot:R(foot),search:R(nav.querySelector('.prefs-search'))});})()`;
 await check('the Settings list stays above the version line',async()=>{await open('general');const r=JSON.parse(await tjs(nav));
  assert.ok(r.navOver<=1,'the sidebar itself overflows by '+r.navOver);assert.ok(r.list.bottom<=r.foot.top+1,'the list runs under the version line');assert.ok(r.list.top>=r.search.bottom-3,'the list runs under the search field');
  if(r.hidden>1)assert.ok(r.below&&!r.above,'the hidden end of the list is not faded');});
 await check('the Settings list scrolls to the place you open',async()=>{await open('performance');const r=JSON.parse(await tjs(nav));
  assert.ok(r.cur,'no current place');assert.ok(r.cur.top>=r.list.top-1&&r.cur.bottom<=r.list.bottom+1,'the current place is cut off');assert.ok(r.cur.bottom<=r.foot.top+1,'the current place is under the version line');});
 toolWindows.closeAll();win.setBounds({x:60,y:40,width:1240,height:828});await wait(500);

 // 3. The Tint row of the site popover, in every language.
 selectTab(site.id);await wait(500);
 for(const language of ['en','tr','es','pt','fr','uk'])await check('the Tint label is whole in '+language,async()=>{await action('set-setting',{key:'language',value:language});await wait(400);await open('quick-site',{x:300,y:760,left:120});
  const r=JSON.parse(await tjs(`(()=>{const row=document.querySelector('.site-tint-row'),name=row.querySelector('.site-name'),sw=row.querySelector('.site-swatches'),B=e=>e.getBoundingClientRect(),other=[...document.querySelectorAll('[data-pane=site] .site-row')].find(e=>e!==row&&B(e).height>0),c=document.getElementById('prefs-content');
   return JSON.stringify({label:name.textContent,cut:name.scrollWidth-name.clientWidth,row:B(row).height,other:B(other).height,sameLine:B(sw).top<B(name).bottom&&B(sw).bottom>B(name).top,inside:B(sw).right<=B(row).right+1&&B(name).right<=B(sw).left+1,scroll:c.scrollHeight-c.clientHeight});})()`));
  assert.ok(r.label.trim(),'no label');assert.ok(r.cut<=0,`“${r.label}” is cut by ${r.cut}px`);assert.ok(r.sameLine,'the swatches wrapped under the label');assert.ok(r.inside,'the label and swatches overlap or leave the row');assert.equal(r.row,r.other,'the Tint row is taller than its neighbours');assert.ok(r.scroll<=1,'the popover scrolls');});
 toolWindows.closeAll();

 // 5. Nothing left in English. The menu bar first: every visible item is a catalog translation or a macOS item named in menu-roles.
 const {catalog}=require('../src/locales.js'),roles=require('../src/menu-roles.cjs');
 const english=()=>{const m=Menu.getApplicationMenu(),walk=items=>items.flatMap(i=>i.type==='separator'||i.visible===false?[]:[i.label,...(i.submenu?.items?walk(i.submenu.items):[])]);return walk(m.items);};
 for(const language of ['tr','es','pt','fr','uk'])await check('the menu bar is all in '+language,async()=>{await action('set-setting',{key:'language',value:language});await wait(500);
  const known=new Set([...Object.values(catalog).map(v=>v[language]),...Object.values(roles.NAMES).map(v=>v[roles.LANGUAGES.indexOf(language)]),'Prism',...settings.spaces.map(s=>s.name)]);
  const left=english().filter(label=>label&&!known.has(label));assert.deepEqual(left,[]);});
 // Then the Settings panes that had English text.
 await action('set-setting',{key:'language',value:'tr'});await wait(500);
 const texts=`(()=>{const pane=[...document.querySelectorAll('#prefs-content section[data-pane]')].find(s=>!s.hidden),w=document.createTreeWalker(pane,NodeFilter.SHOW_TEXT),out=[];let n;while(n=w.nextNode()){const p=n.parentElement;if(n.nodeValue.trim()&&p&&!p.closest('script,style')&&p.getBoundingClientRect().height>0)out.push(n.nodeValue.trim());}return JSON.stringify(out);})()`;
 for(const [pane,gone] of [['keyboard',['Inspect Page','Pick Color','Inspect Fonts','All Images on This Page…','Mockup Overlay','Device Preview','Colors & Fonts…','Clear view','Clear View']],['imports',['No other browsers were found on this Mac.']],['passwords',['Import from Apple Passwords…']],['blocking',['Browse for a while with Shield on and your report fills in here.']]])
  await check('Settings → '+pane+' has no English left in Turkish',async()=>{await open(pane);const seen=JSON.parse(await tjs(texts));assert.ok(seen.length>3,'the pane is empty');
   assert.deepEqual(seen.filter(s=>gone.includes(s)||/^Prism keeps its own encrypted copy/.test(s)),[]);if(pane==='blocking')assert.deepEqual(seen.filter(s=>/\bShield\b/.test(s)),[],'Shield is called Kalkan in Turkish');});
 toolWindows.closeAll();await action('set-setting',{key:'language',value:'en'});await wait(400);

 // 4. Prism's own pages, in each address bar style.
 const field=`(()=>{const a=document.getElementById('address'),p=document.getElementById('protocol'),tab=document.querySelector('.tab.selected'),img=tab?.querySelector('img.site-icon');
  return JSON.stringify({value:a.value,tip:a.title,mark:!!p.querySelector('img[src*="prism-glass"]'),disabled:p.disabled,opacity:getComputedStyle(p).opacity,tab:img?.getAttribute('src')||tab?.querySelector('.monogram')?.textContent||'',filter:img?getComputedStyle(img).filter:''});})()`;
 for(const style of ['top','sidebar','expanding'])for(const page of ['discover','release','arc'])await check(`prism-notes://${page} reads “Prism” (${style} address bar)`,async()=>{await action('set-setting',{key:'addressBar',value:style});
  const t=makeTab('prism-notes://'+page);selectTab(t.id);await wait(1300);const r=JSON.parse(await js(field));
  assert.equal(r.value,'Prism');assert.equal(r.tip,'');assert.ok(r.mark,'the site button has no pyramid');assert.ok(r.disabled);assert.equal(r.opacity,'1');assert.match(r.tab,/prism-glass/,'the tab shows “'+r.tab+'”');assert.equal(r.filter,'none','the pyramid is recoloured');});
 await check('a site still shows its own address',async()=>{await action('set-setting',{key:'addressBar',value:'top'});selectTab(site.id);await wait(900);const r=JSON.parse(await js(field));assert.match(r.value,/example\.com/);assert.equal(r.tip,'https://example.com/');assert.ok(!r.mark);assert.ok(!r.disabled);});
 await check('clicking into the field on an own page empties it, and leaving puts the name back',async()=>{const t=makeTab('prism-notes://discover');selectTab(t.id);await wait(1200);win.focus();win.webContents.focus();await wait(300);
  await js(`document.getElementById('address').focus()`);await wait(400);assert.equal(await js(`document.getElementById('address').value`),'');
  await js(`document.activeElement.blur()`);await wait(400);assert.equal(await js(`document.getElementById('address').value`),'Prism');});
 // A page opened from a menu while the field was the last thing clicked: the keyboard is in the page, so the field is
 // not being typed in, and it reads "Prism" too.
 await check('an own page opened while the field is still the chosen element reads “Prism”',async()=>{selectTab(site.id);await wait(700);win.focus();win.webContents.focus();await wait(300);await js(`document.getElementById('address').focus()`);await wait(300);
  const t=makeTab('prism-notes://discover');await wait(1200);webContents.getAllWebContents().find(w=>!w.isDestroyed()&&/^prism-notes:\/\/discover/.test(w.getURL())).focus();await wait(400);selectTab(site.id);await wait(500);selectTab(t.id);await wait(1200);
  const r=JSON.parse(await js(`JSON.stringify({value:document.getElementById('address').value,chosen:document.activeElement?.id||'',keyboard:document.hasFocus()})`));
  assert.equal(r.keyboard,false,'the window still has the keyboard');assert.equal(r.value,'Prism');});
 console.log(failed?'VISUAL FIXES FLOW FAILED':'VISUAL FIXES FLOW PASSED');app.exit(failed?1:0);};
