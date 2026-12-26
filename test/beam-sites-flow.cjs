// Site shortcuts (PRISM_TEST_FLOW=beam-sites-flow.cjs): "yt" puts YouTube first, "yt lofi" searches YouTube, Return
// opens it in a new tab, and with a YouTube tab already open "yt" switches to it instead of opening another.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,commandBar,win,tabs,makeTab})=>{const {BrowserWindow}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 await wait(800);const page=()=>BrowserWindow.getAllWindows().find(x=>!x.isDestroyed()&&x.webContents.getURL().includes('command-bar'));
 const type=async v=>{commandBar().hide();await wait(150);await commandBar().open();await wait(300);return page().webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,500));return [...document.querySelectorAll('.command-row')].map(r=>r.querySelector('strong').textContent+' | '+r.querySelector('.command-hint').textContent)})()`);};
 const enter=()=>page().webContents.executeJavaScript(`document.getElementById('command-input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));1`).then(()=>wait(500));
 let rows=await type('yt');console.log('yt',JSON.stringify(rows.slice(0,3)));assert.match(rows[0],/^YouTube \| Open/);
 rows=await type('ig');assert.match(rows[0],/^Instagram/);
 rows=await type('yt lofi girl');console.log('yt lofi',JSON.stringify(rows.slice(0,2)));assert.match(rows[0],/YouTube/);assert.match(rows[0],/lofi girl/);
 console.log('before enter',JSON.stringify(await page().webContents.executeJavaScript(`[...document.querySelectorAll('.command-row')].map(r=>r.getAttribute('aria-selected')+' '+r.querySelector('strong').textContent)`)));const before=tabs.length;await enter();const list=tabs;assert.equal(list.length,before+1,'a new tab');assert.match(list.find(t=>/youtube\.com\/results/.test(t.url||t.pendingURL||''))?.url||JSON.stringify(list.map(t=>t.url)),/search_query=lofi%20girl/);
 rows=await type('yt');console.log('yt again',JSON.stringify(rows[0]));assert.match(rows[0],/Switch to tab/);const n=tabs.length;await enter();assert.equal(tabs.length,n,'switched, no new tab');
 rows=await type('youtu');console.log('youtu',JSON.stringify(rows.slice(0,3)));
 console.log('BEAM_SITES ok');if(process.env.PRISM_TEST_FLOW?.includes('beam-sites'))app.exit(0);};
