// Development (0.63): every chosen Settings pane, top to bottom, one screenshot per screenful (PRISM_SHOTS=dir,
// PANES=a,b, THEMES=light,dark). PRISM_SHOT_JS runs in the panel first (for example to open an info bubble).
const fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,toolWindows})=>{
 try{const dir=process.env.PRISM_SHOTS||'/tmp/settings-scroll';fs.mkdirSync(dir,{recursive:true});
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}await wait(1200);
  for(const theme of (process.env.THEMES||'light').split(',')){await action('set-setting',{key:'theme',value:theme});await wait(300);
   for(const p of (process.env.PANES||'appearance').split(',')){await action('open-tool',{section:p});await wait(900);const wc=toolWindows.get().webContents;
    if(process.env.PRISM_SHOT_JS)console.log('js',p,await wc.executeJavaScript(process.env.PRISM_SHOT_JS).catch(e=>e.message));await wait(300);
    const pages=Math.min(Number(process.env.PAGES||4),await wc.executeJavaScript(`(()=>{const c=document.querySelector('#prefs-content');c.scrollTop=0;return Math.ceil(c.scrollHeight/(c.clientHeight-60));})()`));
    for(let i=0;i<pages;i++){await wc.executeJavaScript(`(()=>{const c=document.querySelector('#prefs-content');c.scrollTop=${i}*(c.clientHeight-60);})()`);await wait(250);
     fs.writeFileSync(path.join(dir,`${p}-${theme}-${i}.png`),(await wc.capturePage()).toPNG());}}
   await action('close-tools');await wait(300);}
  console.log('SCROLL SHOTS OK');app.exit(0);}catch(error){console.error(error);app.exit(1);}};
