// Look + speed check (0.51): every Settings pane in light and dark, the search field empty/typed, and how long
// Settings takes to open cold and warm. Screenshots go to PRISM_SHOTS. Nothing in the profile is changed but theme.
const fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,toolWindows})=>{
 try{
  const dir=process.env.PRISM_SHOTS||path.resolve(__dirname,'../reports/settings-look');fs.mkdirSync(dir,{recursive:true});
  const shot=async(wc,name)=>fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).toPNG());
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  await wait(1500);
  // Time from open to the pane being drawn (the page answers once a frame with the pane has painted).
  const timeOpen=async section=>{const t0=Date.now();await action('open-tool',{section});const wc=toolWindows.get().webContents;
   for(let i=0;i<400;i++){try{const ok=await wc.executeJavaScript(`!!document.querySelector('[data-pane="${section}"]')&&getComputedStyle(document.querySelector('[data-pane="${section}"]')).display!=='none'&&document.body.dataset.panelReady!=='false'`);if(ok)break;}catch{}await wait(5);}
   return Date.now()-t0;};
  const cold=await timeOpen('appearance');await action('close-tools');await wait(500);const warm=await timeOpen('appearance');await action('close-tools');await wait(500);
  console.log('SETTINGS OPEN ms',JSON.stringify({cold,warm}));
  const panes=(process.env.PANES||'appearance,workspace,passwords,blocking,performance,updates').split(',');
  if(process.env.LANGUAGE_CODE)await action('set-setting',{key:'language',value:process.env.LANGUAGE_CODE});
  for(const theme of (process.env.THEMES||'light,dark').split(',')){
   await action('set-setting',{key:'theme',value:theme});await wait(400);
   for(const p of panes){await action('open-tool',{section:p});await wait(650);if(process.env.SCROLL)await toolWindows.get().webContents.executeJavaScript(`document.querySelector('#prefs-content').scrollTop=${Number(process.env.SCROLL)}`),await wait(200);await shot(toolWindows.get().webContents,`${p}-${theme}`);}
   const wc=toolWindows.get().webContents;
   await wc.executeJavaScript(`(()=>{const s=document.querySelector('#prefs-search');s.focus();s.value='tab';s.dispatchEvent(new Event('input'));})()`);await wait(500);await shot(wc,'search-'+theme);
   await wc.executeJavaScript(`(()=>{const s=document.querySelector('#prefs-search');s.value='';s.dispatchEvent(new Event('input'));})()`);
   await action('close-tools');await wait(400);}
  console.log('SETTINGS LOOK OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}};
