// 0.55 flow (PRISM_TEST_FLOW=convert-flow.cjs, PRISM_TEST_RATES=1 for live rates): Beam shows quick conversions
// above the search row, Return copies the answer, and fresh exchange rates replace the bundled ones in place.
// Screenshots go to PRISM_SHOTS (default /tmp).
const fs=require('fs'),path=require('path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,commandBar})=>{
 const ok=(c,m)=>{if(!c)throw Error('FAILED: '+m);console.log('ok -',m);};
 const {BrowserWindow,clipboard}=require('electron'),shots=process.env.PRISM_SHOTS||'/tmp';
 try{
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  await wait(1500);console.log('region',app.getLocaleCountryCode(),app.getSystemLocale(),Intl.DateTimeFormat().resolvedOptions().timeZone);
  const beam=()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));
  const type=async text=>{await beam().webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(text)};i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,500));})()`);
   return beam().webContents.executeJavaScript(`[...document.querySelectorAll('.command-row')].map(r=>({title:r.querySelector('strong').textContent,detail:r.querySelector('small')?.textContent||'',hint:r.querySelector('.command-hint').textContent}))`);};
  await commandBar().open();await wait(1200);ok(beam()?.isVisible(),'Beam open');
  let rows=await type('26,59 kr.');console.log(JSON.stringify(rows.slice(0,5)));
  ok(rows.length>=4&&/Danish/.test(rows[0].detail+rows[1].detail+rows[2].detail),'kr. lists the kroner first');ok(rows.slice(0,3).every(r=>/\$/.test(r.title)),'converted to dollars');
  await wait(1500);rows=await beam().webContents.executeJavaScript(`[...document.querySelectorAll('.command-row strong')].map(r=>r.textContent)`);ok(rows.slice(0,3).every(r=>/\$/.test(r)),'still on top after search suggestions arrive');
  ok(rows.some(r=>/Search/.test(r)),'search row stays');
  fs.writeFileSync(path.join(shots,'beam-kr.png'),(await beam().capturePage()).toPNG());
  if(process.env.PRISM_TEST_RATES==='1'){const file=path.join(app.getPath('userData'),'exchange-rates.json');for(let i=0;i<30&&!fs.existsSync(file);i++)await wait(500);
   ok(fs.existsSync(file),'live rates fetched and cached');const live=JSON.parse(fs.readFileSync(file,'utf8'));console.log('rates',live.date,'TRY',live.rates.TRY,'DKK',live.rates.DKK);
   await wait(800);rows=await beam().webContents.executeJavaScript(`[...document.querySelectorAll('.command-row strong')].map(r=>r.textContent)`);console.log('after refresh',JSON.stringify(rows.slice(0,3)));ok(!rows[0].startsWith('≈'),'rows updated in place with fresh rates');}
  for(const [q,want] of [["5'10",/^178 cm$/],['178 cm',/^5′ 10″$/],['70f',/°C$/],['100 km/h',/mph$/],['time in tokyo',/\d:\d\d/]]){rows=await type(q);console.log(q,'→',JSON.stringify(rows[0]));ok(want.test(rows[0]?.title||''),q);}
  fs.writeFileSync(path.join(shots,'beam-height.png'),(await (async()=>{await type("5'10");return beam().capturePage();})()).toPNG());
  rows=await type('github');ok(!rows.some(r=>r.hint==='Copy'),'ordinary search has no conversion');
  await type("5'10");clipboard.writeText('');beam().webContents.sendInputEvent({type:'keyDown',keyCode:'Return'});beam().webContents.sendInputEvent({type:'char',keyCode:'\r'});beam().webContents.sendInputEvent({type:'keyUp',keyCode:'Return'});await wait(800);
  const copied=await clipboard.readText();ok(copied==='178','Return copies the bare answer ('+copied+')');ok(!beam()?.isVisible(),'Beam closed after copying');
  console.log('CONVERT PASS');
 }catch(e){console.log('CONVERT FAIL',e.stack||e);process.exitCode=1;}
 app.exit(process.exitCode||0);};
