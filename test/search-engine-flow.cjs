// 0.70 flow (PRISM_TEST_FLOW=search-engine-flow.cjs): Settings → General → Search engine changes where typed searches
// go from Beam and the address bar, and Beam's search row stays a search for every engine. Screenshot in PRISM_SHOTS.
const fs=require('fs'),path=require('path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,toolWindows,settings,tabs,commandBar})=>{
 const ok=(c,m)=>{if(!c)throw Error('FAILED: '+m);console.log('ok -',m);};const shots=process.env.PRISM_SHOTS||'/tmp';
 const {BrowserWindow}=require('electron');
 try{
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  await action('open-tool',{section:'general'});await wait(1200);const wc=toolWindows.get().webContents,js=code=>wc.executeJavaScript(code);
  const row=await js(`(()=>{const s=document.querySelector('[data-setting=searchEngine]');const r=s?.closest('.setting-row');return s&&{value:s.value,visible:!!r.offsetParent,group:r.closest('.settings-group')?.previousElementSibling?.textContent,first:r.parentElement.firstElementChild===r,options:[...s.options].map(o=>o.textContent)}})()`);
  console.log(JSON.stringify(row));ok(row&&row.visible&&row.value==='google','Search engine row shows Google by default');ok(row.first&&/search/i.test(row.group||''),'first row of Address bar & search');
  fs.writeFileSync(path.join(shots,'search-engine-setting.png'),(await wc.capturePage()).toPNG());
  await js(`(()=>{const s=document.querySelector('[data-setting=searchEngine]');s.value='duckduckgo';s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  for(let i=0;i<20&&settings.searchEngine!=='duckduckgo';i++)await wait(100);ok(settings.searchEngine==='duckduckgo','picking DuckDuckGo saves the setting');
  const beam=()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));
  await commandBar().open();await wait(1200);
  const rows=await beam().webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value='prism browser';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,600));return [...document.querySelectorAll('.command-row strong')].map(r=>r.textContent);})()`);
  ok(rows.some(r=>/Search for/.test(r)),'Beam still offers a search row: '+rows.slice(0,3).join(' | '));
  const before=tabs.length;await beam().webContents.executeJavaScript(`document.getElementById('command-input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
  for(let i=0;i<30&&tabs.length===before;i++)await wait(100);const t=tabs[tabs.length-1];console.log('opened',t?.url);
  ok(/^https:\/\/duckduckgo\.com\/\?q=prism%20browser/.test(t?.url||''),'Beam search opens DuckDuckGo');
  const r=await action('navigate','kedi maması');await wait(300);const a=tabs.find(x=>x.url&&/duckduckgo\.com\/\?q=kedi/.test(x.url));ok(a,'address bar search uses DuckDuckGo too');
  console.log('SEARCH_ENGINE_FLOW_OK');app.exit(0);
 }catch(e){console.error(e.stack||e);app.exit(1);}
};
