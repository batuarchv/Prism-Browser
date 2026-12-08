// 0.56.1 (PRISM_TEST_FLOW=beam-hi-flow.cjs): typing "hi" in Beam shows the surprised cat above the results, the search
// row stays first so Return still searches, and longer words that start with "hi" don't show it.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,commandBar,win})=>{const {BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 await wait(800);await commandBar().open();await wait(1000);
 const w=BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));assert.ok(w?.isVisible(),'Beam is open');
 const type=text=>w.webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(text)};i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,700));const e=document.getElementById('command-egg'),img=e.querySelector('img');return {shown:!e.hidden,loaded:img.complete&&img.naturalWidth>0,width:img.getBoundingClientRect().width,first:document.querySelector('.command-row[aria-selected=true] strong')?.textContent||'',rows:document.querySelectorAll('.command-row').length}})()`);
 let r=await type('hi');console.log(JSON.stringify(r));assert.ok(r.shown,'hi shows the cat');assert.ok(r.loaded,'the picture loads');assert.equal(Math.round(r.width),132);assert.ok(/hi/i.test(r.first),'the search row stays selected: '+r.first);console.log('ok - hi shows the cat and keeps the search row selected');
 const dir=process.env.PRISM_SHOTS;if(dir){await wait(400);fs.writeFileSync(path.join(dir,'beam-hi.png'),(await w.webContents.capturePage()).toPNG());}
 r=await type('hilton');assert.ok(!r.shown,'hilton does not');console.log('ok - a longer word does not');
 r=await type('Hi! ');assert.ok(r.shown,'Hi! does');console.log('ok - Hi! with capitals and punctuation does');
 r=await type('merhaba');assert.ok(r.shown,'merhaba does');console.log('ok - merhaba does');
 r=await type('');assert.ok(!r.shown,'empty hides it');console.log('ok - clearing hides it');
 console.log('FLOW BEAM-HI OK');if(process.env.PRISM_TEST_FLOW?.includes('beam-hi'))app.exit(0);};
