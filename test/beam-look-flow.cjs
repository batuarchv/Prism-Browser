// Beam's look (PRISM_TEST_FLOW=beam-look-flow.cjs, with PRISM_TEST_FAKE_AI=slow): pictures of Beam in light and dark
// with results, while the assistant thinks and once the answer has streamed in. Off the Mac there is no Liquid Glass,
// so the picture stands a blurred copy of the window behind Beam in for it (a stand-in, not a Mac capture).
// PRISM_TEST_BEAM_PAGE=<file url> is the page behind Beam; pictures go to PRISM_TEST_BEAM_DIR.
const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,commandBar,makeTab,selectTab,settings,win})=>{const {BrowserWindow,nativeTheme}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const dir=process.env.PRISM_TEST_BEAM_DIR||'/tmp';
 if(process.env.PRISM_TEST_BEAM_PAGE){const t=makeTab(process.env.PRISM_TEST_BEAM_PAGE,true);selectTab?.(t.id);}
 await wait(2500);
 const page=()=>BrowserWindow.getAllWindows().find(x=>!x.isDestroyed()&&x.webContents.getURL().includes('command-bar'));
 async function shoot(name,theme,setup){settings.theme=theme;nativeTheme.themeSource=theme;await wait(500);commandBar().hide();await wait(200);await commandBar().open();const w=page();assert.ok(w);
  // What is on screen under Beam, taken with Beam closed (X screenshot; the tab's page is its own view).
  const b=w.getBounds();commandBar().hide();await wait(250);
  const png=require('node:child_process').execFileSync('import',['-window','root','-crop',`${b.width}x600+${b.x}+${b.y}`,'png:-'],{maxBuffer:64e6});
  await commandBar().open();const back='data:image/png;base64,'+png.toString('base64');
  await w.webContents.insertCSS(`html{background:url("${back}") 0 0/100% auto!important}html::before{content:'';position:fixed;inset:0;backdrop-filter:blur(28px) saturate(1.6);z-index:-2;border-radius:28px}body{background:transparent!important}`);
  await w.webContents.executeJavaScript(`document.documentElement.dataset.glass='';1`);
  await setup(w);const img=await w.webContents.capturePage();fs.writeFileSync(path.join(dir,name+'.png'),img.toPNG());}
 const type=(w,v)=>w.webContents.executeJavaScript(`(()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input'));return 1})()`).then(()=>wait(700));
 const askIt=w=>w.webContents.executeJavaScript(`(()=>{const row=[...document.querySelectorAll('.command-row')].find(r=>r.classList.contains('ai'));row?.click();return !!row})()`);
 for(const theme of ['light','dark']){
  await shoot('beam-'+theme+'-results',theme,w=>type(w,'git'));
  await shoot('beam-'+theme+'-ask-row',theme,async w=>{await type(w,'why is istanbul on two continents?');});
  await shoot('beam-'+theme+'-thinking',theme,async w=>{await type(w,'why is istanbul on two continents?');assert.ok(await askIt(w),'assistant row');await wait(1200);});
  await shoot('beam-'+theme+'-answer',theme,async w=>{await type(w,'why is istanbul on two continents?');await askIt(w);
   let text='';for(let k=0;k<60;k++){await wait(200);text=await w.webContents.executeJavaScript(`(()=>{const a=document.getElementById('command-answer');return a.classList.contains('thinking')||document.body.classList.contains('thinking')?'':a.textContent})()`);if(text.length>60)break;}
   assert.ok(text.includes('Bosphorus'),'streamed answer: '+text);await wait(1200);});
  await shoot('beam-'+theme+'-empty',theme,async w=>{await wait(300);});
 }
 // The streamed answer arrives in pieces: the page shows the first words before the whole answer is there.
 nativeTheme.themeSource='light';commandBar().hide();await wait(200);await commandBar().open();const w=page();await type(w,'why is istanbul on two continents?');await askIt(w);
 const seen=await w.webContents.executeJavaScript(`new Promise(r=>{const a=document.getElementById('command-answer'),t0=performance.now(),out=[];const o=new MutationObserver(()=>{const s=a.querySelector('.command-answer-text')?.textContent||'';if(!a.classList.contains('thinking')&&s&&out[out.length-1]!==s.length)out.push(s.length);});o.observe(a,{subtree:true,childList:true,characterData:true});setTimeout(()=>{o.disconnect();r(out)},8000);})`);
 assert.ok(seen.length>=3&&seen[0]<seen[seen.length-1],'answer grows in pieces: '+JSON.stringify(seen));
 console.log('BEAM_LOOK ok pieces='+seen.length);
 if(process.env.PRISM_TEST_FLOW?.includes('beam-look'))app.exit(0);};
