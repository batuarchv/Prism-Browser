// Settings, second generation (0.68): run with PRISM_TEST_FLOW=prefs-flow.cjs. Nine categories lead to every pane,
// tabs switch panes, pictures and sliders change the real settings, and nothing is lost on the way.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,toolWindows,snapshot})=>{
 const checks=[];let failed=false;const ok=(name,pass,detail)=>{checks.push({name,pass:!!pass,detail:pass?undefined:detail});if(!pass)failed=true;};
 try{
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  await action('open-tool',{section:'appearance'});await wait(900);const wc=toolWindows.get().webContents,js=code=>wc.executeJavaScript(code);
  const press=sel=>js(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return false;el.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));el.click();return true;})()`);
  const where=()=>js(`({pane:[...document.querySelectorAll('#prefs-content>section[data-pane]')].filter(p=>!p.hidden).map(p=>p.dataset.pane).join(),cat:document.querySelector('.prefs-cats [aria-current=page]')?.dataset.cat,tab:document.querySelector('.prefs-tabs [aria-selected=true]')?.dataset.target||'',title:document.querySelector('.prefs-title-text').textContent})`);
  const cats=await js(`[...document.querySelectorAll('.prefs-cat')].map(b=>b.dataset.cat)`);ok('nine categories',cats.length===9,cats);
  // Every pane that had its own place in the list is still one or two presses away.
  const old=await js(`[...document.querySelectorAll('#prefs-nav button[data-section]')].map(b=>b.dataset.section)`),reached=new Set();
  for(const c of ['profile',...cats]){await press(`.prefs-cats [data-cat=${c}]`);await wait(90);const w=await where();reached.add(w.pane);if(w.cat!==c)ok('category '+c+' opens',false,w);
   const tabs=await js(`[...document.querySelectorAll('.prefs-tabs:not([hidden]) button')].map(b=>b.dataset.target)`);for(const t of tabs){await press(`.prefs-tabs [data-target=${t}]`);await wait(70);const x=await where();if(x.pane!==t||x.tab!==t||x.cat!==c)ok('tab '+t+' opens',false,x);reached.add(x.pane);}}
  ok('every pane is reachable',old.every(p=>reached.has(p)),{missing:old.filter(p=>!reached.has(p))});
  const keys=await js(`[...document.querySelectorAll('[data-setting]')].map(e=>e.dataset.setting)`);
  for(const k of ['language','theme','material','liquidGlass','addressBar','simpleAddress','searchSuggestions','compactMode','linksInLens','density','favoriteStyle','classicIcons','textScale','pageZoom','reduceMotion','trackpadGestures','forceClickLens','reduceTransparency','highContrast','hardwareAcceleration','sleepMinutes','archiveAfter','autoPip','pageLight','liveLogo','sidebarWidth'])if(!keys.includes(k))ok('setting '+k+' is still there',false);
  // Two fingers sideways go to the neighbouring tab, give at the ends, and a page that scrolls gets its edge.
  await press('.prefs-cats [data-cat=general]');await wait(400);const swipe=async dx=>{for(let i=0;i<6;i++){await js(`document.querySelector('#prefs-content').dispatchEvent(new WheelEvent('wheel',{deltaX:${dx},deltaY:0,bubbles:true,cancelable:true}))`);}await wait(700);};
  await swipe(30);const s1=await where();ok('a sideways swipe opens the next tab',s1.tab==='keyboard',s1);await swipe(-30);const s2=await where();ok('and back again',s2.tab==='general',s2);
  await swipe(-30);const s3=await where();ok('the first tab only gives',s3.tab==='general'&&await js(`document.querySelector('[data-pane=general]').style.transform===''`),s3);
  // General is short since everything about favorites moved to its own page, so the long page here is Keyboard.
  await press('.prefs-tabs [data-target=keyboard]');await wait(400);
  const edge=async y=>{await js(`document.querySelector('#prefs-content').scrollTop=${y}`);for(let i=0;i<20;i++){await wait(100);if(await js(`document.querySelector('#prefs-content').hasAttribute('data-scrolled')`)===(y>0))return y>0;}return y===0;};
  const down=await edge(300),up=await edge(0);ok('the scroll edge shows only while something is under it',down&&!up,{down,up});
  // Look: pictures, swatches, segments and sliders change the real settings.
  await press('.prefs-cats [data-cat=look]');await wait(150);
  await press('.mode-card[data-mode=dark]');await wait(400);ok('mode card sets the theme',snapshot().settings.theme==='dark'&&await js(`document.querySelector('.mode-card[data-mode=dark]').getAttribute('aria-checked')==='true'`),snapshot().settings.theme);
  await press('.mode-card[data-mode=light]');await wait(300);
  await js(`document.querySelectorAll('#theme-presets .theme-preset')[2].click()`);await wait(300);const matcha=snapshot().designTheme.light.sidebar;ok('theme swatch applies',matcha==='#e6eddd',matcha);
  await js(`document.querySelector('.accent-dots [data-accent="#8e4ec6"]').click()`);await wait(300);
  const accent=await js(`({theme:document.querySelectorAll('#theme-presets .theme-preset')[2].getAttribute('aria-pressed'),dot:document.querySelector('.accent-dots [aria-checked=true]')?.dataset.accent})`);
  ok('accent sits on top of the theme',snapshot().designTheme.light.accent==='#8e4ec6'&&snapshot().designTheme.light.sidebar==='#e6eddd'&&accent.theme==='true'&&accent.dot==='#8e4ec6',{...accent,a:snapshot().designTheme});
  await js(`document.querySelector('.theme-default').click()`);await wait(300);ok('Prism’s own colors come back',snapshot().designTheme.light.accent==='#507fad');
  await press('.segmented [data-value=solid]');await wait(300);ok('material segments',snapshot().settings.material==='solid'&&await js(`document.querySelector('.mode-cards').dataset.solid==='true'`),snapshot().settings.material);await press('.segmented [data-value=regular]');await wait(200);
  await js(`(()=>{const i=document.querySelector('[data-setting=pageLight]');i.value='0.9';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);await wait(300);
  ok('page light reaches the window',Math.abs(snapshot().settings.pageLight-.9)<.001&&(await win.webContents.executeJavaScript(`getComputedStyle(document.documentElement).getPropertyValue('--page-light-level')`)).trim()==='0.9',snapshot().settings.pageLight);
  await js(`document.querySelector('[data-setting=liveLogo]').click()`);await wait(300);ok('live logo can be turned off',snapshot().settings.liveLogo===false&&await win.webContents.executeJavaScript(`document.documentElement.dataset.logo==='still'&&prismSpaceLogo.turn(1)===false`));await js(`document.querySelector('[data-setting=liveLogo]').click()`);
  // Search says where things are and opens the right tab.
  await js(`(()=>{const s=document.querySelector('#prefs-search');s.value='cookie banners';s.dispatchEvent(new Event('input'));})()`);await wait(150);
  const found=await js(`({heads:[...document.querySelectorAll('.settings-search-group>h3')].map(h=>h.textContent),dim:document.querySelectorAll('.prefs-cats .no-hit').length})`);ok('search shows the path and dims the rest',found.heads.some(h=>/Privacy › /.test(h))&&found.dim>0,found);
  await js(`document.querySelector('.settings-search-result').click()`);await wait(250);const w=await where();ok('a result opens its pane',w.cat==='privacy',w);
  // Links from elsewhere still land on their pane.
  await action('open-tool',{section:'updates'});await wait(300);const u=await where();ok('an outside link opens the right tab',u.pane==='updates'&&u.cat==='system'&&u.tab==='updates',u);
  const wide=await js(`(()=>{const c=document.querySelector('#prefs-content');return {sw:c.scrollWidth,cw:c.clientWidth};})()`);ok('nothing runs off the side',wide.sw<=wide.cw+1,wide);
 }catch(e){ok('flow ran',false,e.stack);}
 console.log(JSON.stringify({passed:!failed,checks:checks.map(c=>c.pass?c.name:c)},null,1));app.exit(failed?1:0);};
