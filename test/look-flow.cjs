// Mac look check (0.67): real on-screen captures of the window with native glass, which capturePage cannot show.
// PRISM_TEST_FLOW=look-flow.cjs PRISM_LOOK_DIR=<dir>. Uses the isolated smoke profile; needs Screen Recording for the
// app that runs it (Terminal). Shots: light/dark idle, the tab lens mid-move, the space strip, a page with its own colour.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async(ctx)=>{const {app,win,makeTab,action}=ctx;const dir=process.env.PRISM_LOOK_DIR||path.join(__dirname,'..','reports','look-0.67');fs.mkdirSync(dir,{recursive:true});
 const js=code=>win.webContents.executeJavaScript(code);
 const colors={'/news':'#b3261e','/docs':'#1a73e8'};
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');const c=colors[q.url];
  res.end(`<title>${q.url.slice(1)||'Home'}</title>${c?`<meta name="theme-color" content="${c}">`:''}<body style="margin:0;font:15px -apple-system;background:${c?c+'10':'#fafafa'}"><div style="height:56px;background:${c||'#ddd'}"></div><h1 style="padding:24px 40px">Page ${q.url}</h1><p style="padding:0 40px;max-width:640px;line-height:1.6">${'Prism look check. '.repeat(30)}</p>`);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}
 win.setBounds({x:80,y:80,width:1280,height:800});win.setAlwaysOnTop(true,'floating');win.show();win.focus();
 const shot=async name=>{await wait(350);const b=win.getBounds();try{execFileSync('screencapture',['-x','-o','-R',`${b.x},${b.y},${b.width},${b.height}`,path.join(dir,name+'.png')]);console.log('shot',name);}catch(e){console.log('shot failed',name,e.message);}};
 await action('space-add',{name:'Work',icon:'briefcase',color:'#2f9e44'});await action('space-add',{name:'Play',icon:'star',color:'#d6336c'});await wait(400);
 const first=await js(`state?.settings?.spaces?.[0]?.id`);if(first)await action('space',first);await wait(500);
 for(const p of ['/home','/news','/docs','/notes'])makeTab(base+p);await wait(2500);
 const info=await js(`({glass:document.documentElement.dataset.nativeGlass,material:document.documentElement.dataset.material,beams:document.querySelectorAll('.space-beam').length,lens:document.querySelector('.selection-lens')?.classList.contains('on')})`);console.log('info',JSON.stringify(info),'glass:',JSON.stringify((await js('document.getElementById("glass")?.textContent'))||''));
 for(const theme of ['light','dark']){await action('set-setting',{key:'theme',value:theme});await wait(800);
  await js(`(()=>{const b=[...document.querySelectorAll('#tabs .tab-main')].find(x=>x.textContent.includes('docs'));b?.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));})()`);await wait(1200);
  await shot(theme+'-docs-page-light');
  // Mid-move lens: press /home and capture right away.
  await js(`(()=>{const b=[...document.querySelectorAll('#tabs .tab-main')].find(x=>x.textContent.includes('home'));b?.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));})()`);
  const b=win.getBounds();await wait(60);try{execFileSync('screencapture',['-x','-o','-R',`${b.x},${b.y},300,400`,path.join(dir,theme+'-lens-moving.png')]);}catch{}
  await wait(900);await shot(theme+'-home');}
 await action('set-setting',{key:'theme',value:'system'}).catch(()=>{});
 const perf=await js(`(async()=>{const rows=[...document.querySelectorAll('#tabs .tab-main')];const out=[];for(const r of rows.slice(0,4)){const t=performance.now();r.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));await new Promise(x=>requestAnimationFrame(()=>requestAnimationFrame(x)));out.push(Math.round(performance.now()-t));await new Promise(x=>setTimeout(x,500));}return out;})()`);
 console.log('press-to-second-frame ms',JSON.stringify(perf));
 win.setAlwaysOnTop(false);console.log('LOOK_DONE');server.close();app.exit(0);};
