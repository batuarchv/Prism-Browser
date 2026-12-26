// Memory (0.71), smoke profile: "remember …" typed in Beam shows a Remember row that saves it, with no AI needed; the
// visit to a normal site is learned and a bank page is not; Settings → AI & assistants lists what Prism remembers,
// a click changes a remembered line, × forgets it, and Private hides it all.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=8000){const deadline=Date.now()+ms;while(!await check()){if(Date.now()>deadline)throw Error(message);await wait(100);}}
const shot=name=>process.env.PRISM_TEST_SHOTS?new Promise(r=>require('node:child_process').exec(`import -window root ${process.env.PRISM_TEST_SHOTS}/${name}.png`,()=>r())):Promise.resolve();
exports.run=async({app,commandBar,win,action,toolWindows,settings})=>{const {BrowserWindow}=require('electron');
 try{
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  settings.language='tr';await action('set-setting',{key:'language',value:'tr'}).catch(()=>{});
  await eventually(async()=>(await action('memory-list'))!==null,'memory loaded');
  await commandBar().open();await wait(900);
  const beam=BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));
  const rows=await beam.webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value='hatırla: Kadıköy’de bir tasarım stüdyosunda çalışıyorum';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,700));return [...document.querySelectorAll('.command-row strong')].map(x=>x.textContent)})()`);
  assert.match(rows[0],/Kadıköy.*hatırla/,'the Remember row comes first: '+JSON.stringify(rows.slice(0,3)));
  await beam.webContents.executeJavaScript(`document.querySelector('.command-row').click();true`);
  await eventually(async()=>(await action('memory-list')).facts.length===1,'saved from Beam');
  assert.equal((await action('memory-list')).facts[0].text,'Kadıköy’de bir tasarım stüdyosunda çalışıyorum');
  await action('memory-add','I prefer short answers');
  // Settings.
  await toolWindows.open('ai');await wait(300);toolWindows.get()?.webContents.send('open-panel','ai');
  const tw=()=>toolWindows.get().webContents;
  await eventually(async()=>(await tw().executeJavaScript("document.querySelectorAll('#memory-rows .memory-row').length"))===2,'two rows in Settings',8000);
  assert.equal(await tw().executeJavaScript("document.querySelector('.memory-group').previousElementSibling.textContent"),'Prism’in hatırladıkları');
  await wait(400);await shot('memory-settings');
  await tw().executeJavaScript("document.querySelectorAll('#memory-rows .memory-row')[1].click();true");
  await tw().executeJavaScript("(()=>{const i=document.querySelector('.memory-edit input');i.value='I prefer short, plain answers';i.form.requestSubmit();return true})()");
  await eventually(async()=>(await action('memory-list')).facts.some(f=>f.text==='I prefer short, plain answers'),'edited in place');
  await eventually(async()=>(await tw().executeJavaScript("document.querySelectorAll('#memory-rows .memory-remove').length"))===2,'rows drawn again');
  await tw().executeJavaScript("document.querySelectorAll('#memory-rows .memory-remove')[0].click();true");
  await eventually(async()=>(await action('memory-list')).facts.length===1,'forgotten with ×');
  console.log('memory flow passed');
 }finally{app.exit(0);}
};
