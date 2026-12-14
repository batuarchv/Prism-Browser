// 0.64 (PRISM_TEST_FLOW=beam-privacy-flow.cjs): Shield fills the Privacy Report from a page that loads a tracker, and the
// report card fills in; Beam puts "Ask" first for a question, answers from the open tab's text (the AI is stubbed here,
// so the test checks what Prism sends it) and shows the tab as a source that switches to it when clicked.
const assert=require('node:assert/strict'),http=require('node:http');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,commandBar,makeTab,selectTab,tabs,ai,action,snapshot})=>{const {BrowserWindow}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const page=`<!doctype html><title>Pera Palace hotel</title><main><h1>Pera Palace</h1><p>Price for two nights: 240 euro. Free cancellation until Friday.</p></main><script src="https://www.google-analytics.com/analytics.js"></script><img src="https://googleads.g.doubleclick.net/pagead/ads?x=1">`;
 const server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(page);});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}/hotel`;
 await action('privacy-report-reset');
 const other=makeTab('about:blank',true);await wait(500);
 const t=makeTab(url,true);selectTab(t.id);for(let i=0;i<40&&!(t.view&&!t.view.webContents.isLoading()&&t.title.includes('Pera'));i++)await wait(250);await wait(800);
 // Privacy Report
 const report=await action('privacy-report',{span:7});console.log('REPORT',JSON.stringify({blocked:report.blocked,trackers:report.trackers,sites:report.sites,top:report.topTrackers.map(x=>x.domain)}));
 assert.ok(report.blocked>=1,'trackers stopped');assert.ok(report.topTrackers.some(x=>/google-analytics\.com|doubleclick\.net/.test(x.domain)),'tracker named');assert.equal(report.bySite[0].site,'127.0.0.1');
 assert.equal((await action('privacy-report',{span:30})).days.length,30);
 const card=await win.webContents.executeJavaScript(`(async()=>{const pane=document.querySelector('section[data-pane="blocking"]');pane.hidden=false;await new Promise(r=>setTimeout(r,900));const c=document.getElementById('privacy-report');return c?{text:c.innerText,rows:c.querySelectorAll('.pr-list li').length,bars:c.querySelectorAll('.pr-bar').length}:null})()`);
 console.log('CARD',JSON.stringify(card));assert.ok(card&&card.rows>=1&&card.bars===7,'card renders');assert.ok(/127\.0\.0\.1/.test(card.text));
 await win.webContents.executeJavaScript(`document.querySelector('section[data-pane="blocking"]').hidden=true`);
 // Smarter Beam, with the assistant stubbed: check what goes to it, and how the answer shows.
 let sent=null;ai.beamName=()=>'Claude';ai.beamGrounded=async input=>{sent=input;const tab=input.sources.find(s=>s.text&&s.text.includes('240 euro'));return {run:'',answer:'Two nights at Pera Palace cost 240 euro.',sources:tab?[tab.id]:[]};};
 selectTab(other.id);await wait(400);selectTab(t.id);await wait(600);
 await commandBar().open();await wait(1200);const w=BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));assert.ok(w?.isVisible(),'Beam is open');
 const rows=await w.webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value='what was the hotel price?';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,900));return [...document.querySelectorAll('.command-row strong')].map(x=>x.textContent)})()`);
 console.log('ROWS',JSON.stringify(rows.slice(0,3)));assert.ok(rows[0].startsWith('Ask '),'a question puts Ask first');
 const shown=await w.webContents.executeJavaScript(`(async()=>{document.querySelector('.command-row').click();for(let k=0;k<40;k++){await new Promise(r=>setTimeout(r,250));const el=document.getElementById('command-answer');if(el&&!el.hidden&&!el.classList.contains('thinking'))return {text:el.textContent,chips:[...el.querySelectorAll('.command-source')].map(b=>b.textContent)};}return null})()`);
 console.log('ANSWER',JSON.stringify(shown),'SOURCES',JSON.stringify(sent?.sources?.map(s=>({id:s.id,kind:s.kind,text:!!s.text}))));
 assert.ok(sent&&sent.sources.some(s=>s.id==='tab:'+t.id&&s.text.includes('240 euro')),'the tab text went along');assert.ok(shown?.text.includes('240 euro'));assert.equal(shown.chips.length,1);assert.ok(shown.chips[0].includes('Pera'));
 selectTab(other.id);await wait(300);await w.webContents.executeJavaScript(`document.querySelector('.command-source').click()`);await wait(800);
 assert.equal(snapshot().activeId,t.id,'the source chip switches to the tab');
 // Off switch: nothing is gathered.
 await action('set-setting',{key:'beamReadsTabs',value:false});sent=null;let plain=false;const old=ai.beam;ai.beam=async()=>{plain=true;return {run:'',answer:'plain'};};
 await commandBar().open();await wait(800);const w2=BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));
 await w2.webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value='what was the hotel price?';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,800));document.querySelector('.command-row').click();await new Promise(r=>setTimeout(r,1200));})()`);
 assert.equal(sent,null,'switch off: no sources');assert.ok(plain);ai.beam=old;await action('set-setting',{key:'beamReadsTabs',value:true});
 console.log('BEAM_PRIVACY_FLOW_OK');server.close();if(process.env.PRISM_TEST_FLOW?.includes('beam-privacy-flow'))app.exit(0);};
