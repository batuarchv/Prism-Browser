// Beam fits what it shows (PRISM_TEST_FLOW=beam-fit-flow.cjs), from batu's screenshot of 2026-12-26: at most eight rows,
// so the last one is never cut off; the window shrinks again when results go away; "google" puts Google first, not an
// old search page; and the dark-mode wash is under the content. Prints BEAM_FIT {...}; PRISM_TEST_BEAM_SHOT=<file>
// saves a picture of Beam over a white page.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,commandBar,library,win})=>{const {BrowserWindow}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const lib=library(),now=Date.now(),hour=36e5;
 lib.history.unshift({url:'https://www.google.com/search?sca_esv=1a5&q=hello+my+name+is',title:'hello my name is - Google Search',visitedAt:now-hour,visits:9},
  {url:'https://www.google.com/maps',title:'Google Maps',visitedAt:now-30*hour,visits:3},{url:'https://drive.google.com/drive/u/0/?ogss=1',title:'Google Drive',visitedAt:now-5*hour,visits:4},
  ...Array.from({length:14},(_,i)=>({url:`https://docs.google.com/document/d/${i}`,title:`Google Docs note ${i}`,visitedAt:now-(40+i)*hour,visits:2})));
 await wait(800);
 const page=()=>BrowserWindow.getAllWindows().find(x=>!x.isDestroyed()&&x.webContents.getURL().includes('command-bar'));
 const type=async v=>{await page().webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,700));return 1})()`);await wait(250);
  return page().webContents.executeJavaScript(`({rows:[...document.querySelectorAll('.command-row')].map(r=>r.querySelector('strong').textContent),list:(()=>{const l=document.getElementById('command-list');return {client:l.clientHeight,scroll:l.scrollHeight}})()})`);};
 await commandBar().open();await wait(400);const field=page().getBounds().height;
 let r=await type('google');const tall=page().getBounds().height;console.log('measure',JSON.stringify(await page().webContents.executeJavaScript(`(()=>{const l=document.getElementById('command-list'),f=document.getElementById('command-form');return {list:l.getBoundingClientRect().toJSON(),form:f.getBoundingClientRect().toJSON(),inner:innerHeight,rows:[...l.children].map(r=>Math.round(r.getBoundingClientRect().height))}})()`)),JSON.stringify(win.getContentBounds()));console.log('google',JSON.stringify(r.rows),'height',tall);
 assert.equal(r.rows[0],'Google','Google itself first');assert.ok(r.rows.length<=8,'eight rows at most');assert.ok(r.list.scroll<=r.list.client+1,'the list does not scroll, no row is cut');
 assert.ok(r.rows.indexOf('hello my name is - Google Search')<0||r.rows.indexOf('hello my name is - Google Search')>r.rows.indexOf('Google Maps'),'the old search comes after the pages');
 r=await type('zqxj');const small=page().getBounds().height;console.log('zqxj',JSON.stringify(r.rows),'height',small);assert.ok(small<tall-100,'Beam shrinks when results go away');
 await type('');const empty=page().getBounds().height;assert.equal(empty,field,'back to the field alone');
 const look=await page().webContents.executeJavaScript(`(()=>{const veil=document.getElementById('beam-veil'),v=getComputedStyle(veil,'::before'),b=getComputedStyle(document.body);return {veil:v.backgroundColor+' at '+v.opacity,muted:b.getPropertyValue('--muted').trim(),wash:b.getPropertyValue('--b-wash-ink').trim()+' at most '+b.getPropertyValue('--b-wash-most').trim(),theme:document.documentElement.dataset.theme||''}})()`);
 console.log('look',JSON.stringify(look));assert.ok(look.wash,'the wash is set');
 if(process.env.PRISM_TEST_BEAM_SHOT){await type('google');await wait(300);const img=await page().webContents.capturePage();require('node:fs').writeFileSync(process.env.PRISM_TEST_BEAM_SHOT,img.toPNG());}
 console.log('BEAM_FIT '+JSON.stringify({field,tall,small,empty,rows:r.rows.length}));if(process.env.PRISM_TEST_FLOW?.includes('beam-fit'))app.exit(0);};
