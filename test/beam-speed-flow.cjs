// Beam speed (PRISM_TEST_FLOW=beam-speed-flow.cjs): how long ⌘T takes to show Beam, cold (no prewarmed page) and warm,
// and how long each keystroke takes to show its results, with 3,000 history pages so ranking has real work to do.
// Times are wall clock from the main process call to the frame after the page drew (Date.now is shared by processes).
// Prints one JSON line BEAM_SPEED {...}; PRISM_TEST_BEAM_SHOT=<file> also saves a picture of Beam with results.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
exports.run=async({app,commandBar,library,win})=>{const {BrowserWindow}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const lib=library(),now=Date.now(),words=['github','pull','review','youtube','music','docs','google','wiki','turkey','istanbul','recipe','design','figma','apple','news','weather','map','mail','notion','spotify'];
 for(let i=0;i<3000;i++){const a=words[i%words.length],b=words[(i*7)%words.length];lib.history.push({url:`https://${a}.example.com/${b}/${i}`,title:`${a[0].toUpperCase()+a.slice(1)} ${b} page ${i}`,visitedAt:now-i*60000,visits:1+(i%9)});}
 await wait(800);
 const page=()=>BrowserWindow.getAllWindows().find(x=>!x.isDestroyed()&&x.webContents.getURL().includes('command-bar'));
 const painted=w=>w.webContents.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(Date.now()))))');
 // Cold: no Beam page loaded yet.
 const cold=[];for(let i=0;i<3;i++){commandBar().destroy();await wait(400);const t0=Date.now();await commandBar().open();const w=page();cold.push((await painted(w))-t0);commandBar().hide();await wait(300);}
 // Warm: the page is loaded (prewarm or a recent close); the page notes the frame after it handled "open".
 const warm=[];for(let i=0;i<5;i++){const w=page();assert.ok(w,'Beam page kept warm');
  await w.webContents.executeJavaScript(`window.__beamSeen=0;window.__beamHook||(window.__beamHook=1,surface.on(s=>{if(s.type==='open')requestAnimationFrame(()=>requestAnimationFrame(()=>window.__beamSeen=Date.now()))}));1`);
  const t0=Date.now();await commandBar().open();let seen=0;for(let k=0;k<100&&!seen;k++){await wait(5);seen=await w.webContents.executeJavaScript('window.__beamSeen');}warm.push(seen-t0);
  if(i<4){commandBar().hide();await wait(300);}}
 // Typing: one keystroke at a time, input event to the frame after the list changed.
 const w=page();const typed=['g','gi','git','gith','githu','github',' ','github p','github pu','github pul','github pull','y','yo','you','yout','youtube m','youtube mu','is','ist','istanbul'];
 const typeAll=()=>w.webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input'),list=document.getElementById('command-list'),out=[];
  for(const v of ${JSON.stringify(typed)}){const t=performance.now();const changed=new Promise(r=>{const o=new MutationObserver(()=>{o.disconnect();r();});o.observe(list,{childList:true,subtree:true});setTimeout(()=>{o.disconnect();r();},1000);});
   i.value=v;i.dispatchEvent(new Event('input'));await changed;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));out.push(Math.round(performance.now()-t));await new Promise(r=>setTimeout(r,40));}
  return out;})()`);
 // The first pass also fills Beam's caches (folded titles, icons); the second is everyday typing.
 const firstPass=await typeAll(),keys=await typeAll();
 const rows=await w.webContents.executeJavaScript(`[...document.querySelectorAll('.command-row strong')].map(x=>x.textContent).slice(0,4)`);
 if(process.env.PRISM_TEST_BEAM_SHOT){await w.webContents.executeJavaScript(`(()=>{const i=document.getElementById('command-input');i.value='git';i.dispatchEvent(new Event('input'));return 1})()`);await wait(600);
  const img=await w.webContents.capturePage();require('node:fs').writeFileSync(process.env.PRISM_TEST_BEAM_SHOT,img.toPNG());}
 const report={coldMs:cold,warmMs:warm,firstPassMs:firstPass,keystrokeMs:keys,median:{cold:median(cold),warm:median(warm),firstPass:median(firstPass),keystroke:median(keys),keystrokeMax:Math.max(...keys)},rows};
 console.log('BEAM_SPEED '+JSON.stringify(report));
 if(process.env.PRISM_TEST_FLOW?.includes('beam-speed'))app.exit(0);};
