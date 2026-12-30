// Menus and Settings look check (dev): PRISM_TEST_FLOW=menus-look-flow.cjs PRISM_TEST_SHOTS=<dir> captures every
// Settings category and each small popover/menu in light and dark, so their buttons, rows and keys can be compared.
const fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,toolWindows,makeTab,selectTab})=>{
 const dir=process.env.PRISM_TEST_SHOTS||'/tmp/shots';fs.mkdirSync(dir,{recursive:true});
 const shot=async(wc,name)=>{try{fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).toPNG());}catch(e){console.error('shot',name,e.message);}};
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const tab=makeTab('https://example.com/');selectTab(tab.id);await wait(2500);
 for(const theme of (process.env.PRISM_TEST_THEMES||'light,dark').split(',')){
  await action('set-setting',{key:'theme',value:theme});await wait(600);
  await action('open-tool',{section:'general'});await wait(1200);const wc=toolWindows.get().webContents,js=c=>wc.executeJavaScript(c);
  const cats=await js(`[...document.querySelectorAll('.prefs-cat')].map(b=>b.dataset.cat)`);
  for(const c of ['profile',...cats]){await js(`document.querySelector('.prefs-cats [data-cat=${c}]').click()`);await wait(650);
   const tabs=await js(`[...document.querySelectorAll('.prefs-tabs:not([hidden]) button')].map(b=>b.dataset.target)`);
   if(!tabs.length){await shot(wc,`${theme}-set-${c}`);continue;}
   for(const t of tabs){await js(`document.querySelector('.prefs-tabs [data-target=${t}]').click()`);await wait(650);
    const h=await js(`document.querySelector('#prefs-content').scrollHeight`);await shot(wc,`${theme}-set-${c}-${t}`);
    if(h>900){await js(`document.querySelector('#prefs-content').scrollTop=520`);await wait(500);await shot(wc,`${theme}-set-${c}-${t}-2`);await js(`document.querySelector('#prefs-content').scrollTop=0`);}}}
  await win.webContents.executeJavaScript('closePanel()');await wait(300);
  for(const s of ['quick-downloads','quick-site','quick-spaces','quick-extensions','quick-spectrum','quick-note']){
   try{await win.webContents.executeJavaScript(`openPanel(${JSON.stringify(s)})`);await wait(900);if(toolWindows.visible())await shot(toolWindows.get().webContents,`${theme}-pop-${s}`);await win.webContents.executeJavaScript('closePanel()');await wait(300);}catch(e){console.error(s,e.message);}}
  // The Settings menu in the sidebar (address bar in the sidebar mode).
  try{await win.webContents.executeJavaScript(`document.querySelector('#settings').click()`);await wait(500);await shot(win.webContents,`${theme}-main-tools-menu`);await win.webContents.executeJavaScript(`document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);}catch(e){console.error(e.message);}
  await shot(win.webContents,`${theme}-main`);
 }
 console.log('MENUS_LOOK_DONE');app.exit(0);};
