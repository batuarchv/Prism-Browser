// Beam shortcuts from habits (PRISM_TEST_FLOW=beam-shortcuts-flow.cjs): picking the same page twice after typing "hbr"
// lists it in Settings → AI & assistants (memory-list), Beam then opens it first for "hbr", and × forgets it.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,library,action,commandBar})=>{const {BrowserWindow}=require('electron'),cb=require('../src/command-bar.cjs');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 await wait(1500);const lib=library(),now=Date.now();lib.history.unshift({url:'https://news.example.com/',title:'Daily News',visitedAt:now-9e8,visits:1});
 lib.beamPicks=cb.remember(cb.remember(lib.beamPicks,'hbr','news.example.com',now-2000),'hbr','news.example.com',now-1000);
 let list=await action('memory-list');for(let k=0;k<20&&!list;k++){await wait(250);list=await action('memory-list');}
 console.log('SHORTCUTS',JSON.stringify(list?.shortcuts));assert.ok(list.shortcuts.some(x=>x.typed==='hbr'&&x.title==='Daily News'),'listed');
 await commandBar().open();await wait(400);const w=BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));
 const first=()=>w.webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value='hbr';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,500));return document.querySelector('.command-row strong')?.textContent})()`);
 assert.equal(await first(),'Daily News');list=await action('memory-forget','shortcut:hbr');assert.ok(!list.shortcuts.some(x=>x.typed==='hbr'),'forgotten');assert.notEqual(await first(),'Daily News');
 console.log('BEAM_SHORTCUTS ok');if(process.env.PRISM_TEST_FLOW?.includes('beam-shortcuts'))app.exit(0);};
