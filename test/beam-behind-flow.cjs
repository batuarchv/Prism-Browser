// Beam wears only as much wash as the page behind it asks for (PRISM_TEST_FLOW=beam-behind-flow.cjs, with
// PRISM_TEST_BEAM_GLASS=1 where there is no Liquid Glass): the real window, real pages, the real pictures of them.
// A white page, a black one, one that is half and half, a dark page with a small logo and the start page, each in dark
// and in light mode; then the same page again (it is remembered), a page that turns white while Beam is open, and how
// long the look takes. Prints BEAM_BEHIND {...}.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,commandBar,makeTab,selectTab,settings})=>{const {nativeTheme}=require('electron'),G=require('../src/beam-glass.cjs');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 // Pages of one colour, served from this Mac (tabs do not open file: addresses).
 const bodies={white:'background:#fff">',black:'background:#000">',halves:'background:linear-gradient(90deg,#000 50%,#fff 50%)">',
  logo:'background:#0f0f0f"><div style="position:fixed;left:50%;top:45%;width:22px;height:22px;background:#fff"></div>',
  turns:'background:#000"><script>window.turn=()=>{document.body.style.background="#fff"}</script>'};
 const server=require('node:http').createServer((q,r)=>{const name=q.url.slice(1);r.writeHead(bodies[name]?200:404,{'content-type':'text/html; charset=utf-8'});r.end(bodies[name]?'<!doctype html><title>'+name+'</title><body style="margin:0;height:100vh;overflow:hidden;'+bodies[name]:'');});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));const pages=Object.fromEntries(Object.keys(bodies).map(name=>[name,'http://127.0.0.1:'+server.address().port+'/'+name]));
 const tabs={};for(const [name,url] of Object.entries(pages)){tabs[name]=makeTab(url,true);await wait(700);}
 const beam=()=>commandBar().window?.();
 const read=()=>beam().webContents.executeJavaScript(`(()=>{const root=document.documentElement,veil=document.getElementById('beam-veil');return {glass:'glass' in root.dataset,theme:root.dataset.theme,set:root.style.getPropertyValue('--b-wash-a'),shown:Number(getComputedStyle(veil,'::before').opacity),most:Number(getComputedStyle(document.body).getPropertyValue('--b-wash-most'))}})()`);
 const out={platform:process.platform,glass:null,looks:{},ms:[]};
 async function theme(name){if(settings.theme===name&&nativeTheme.themeSource===name)return;settings.theme=name;nativeTheme.themeSource=name;await wait(600);}
 async function over(tab,mode,settle=350){if(commandBar().visible())commandBar().hide();await theme(mode);if(tab)selectTab(tab.id);await wait(500);const t=Date.now();await commandBar().open();out.ms.push(Date.now()-t);await wait(settle);const r=await read();return r;}
 const near=(a,b,slack=.035)=>Math.abs(a-b)<=slack;
 try{
  let r=await over(tabs.white,'dark');out.glass=r.glass;assert.equal(r.glass,true,'Beam is on glass (PRISM_TEST_BEAM_GLASS=1 off the Mac)');
  const expect={dark:{white:G.wash('dark','regular',{lo:255,hi:255}),black:0,halves:G.wash('dark','regular',{lo:0,hi:255}),logo:0},light:{white:0,black:G.wash('light','regular',{lo:0,hi:0}),halves:G.wash('light','regular',{lo:0,hi:255}),logo:G.wash('light','regular',{lo:15,hi:15})}};
  for(const mode of ['dark','light'])for(const name of ['white','black','halves','logo']){r=await over(tabs[name],mode);out.looks[mode+' '+name]=r.shown;
   assert.equal(r.theme,mode);assert.ok(near(r.shown,expect[mode][name],name==='logo'?.09:.035),`${mode} mode over the ${name} page: wash ${r.shown}, expected about ${expect[mode][name]}`);}
  // A page seen before opens with its wash at once: the very first reading after open already has it.
  await over(tabs.black,'dark');commandBar().hide();await wait(150);selectTab(tabs.white.id);await wait(500);await commandBar().open();await wait(120);commandBar().hide();await wait(150);
  selectTab(tabs.black.id);await wait(500);await commandBar().open();r=await read();out.looks['dark black again, at once']=r.shown;assert.ok(r.shown<=.05,'the black page is remembered: '+r.shown);commandBar().hide();
  // A page that turns white while Beam is open over it: Beam looks again and the wash follows.
  r=await over(tabs.turns,'dark');assert.ok(r.shown<=.05,'black at first: '+r.shown);
  const wc=win.contentView.children.map(v=>v.webContents).find(w=>w&&!w.isDestroyed()&&w.getURL().endsWith('/turns'));assert.ok(wc,'the page that turns');await wc.executeJavaScript('window.turn()');
  await wait(1700);r=await read();out.looks['dark, page turned white while open']=r.shown;assert.ok(near(r.shown,expect.dark.white),'the wash followed the page: '+r.shown);commandBar().hide();
  // The start page follows the window's own tone, so Beam over it needs little or none in either mode.
  const start=makeTab('',true);await wait(900);for(const mode of ['dark','light']){r=await over(start,mode);out.looks[mode+' start page']=r.shown;assert.ok(r.shown<=r.most,'start page '+mode);}
  out.ms.sort((a,b)=>a-b);out.open={median:out.ms[Math.floor(out.ms.length/2)],slowest:out.ms.at(-1)};delete out.ms;
  console.log('BEAM_BEHIND '+JSON.stringify(out));app.exit(0);
 }catch(error){console.log('BEAM_BEHIND_FAILED '+JSON.stringify(out));console.error(error);app.exit(1);}
 finally{try{server.close();}catch{}}};
