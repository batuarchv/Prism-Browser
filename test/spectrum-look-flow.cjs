// Screenshots of Spectrum with a made-up week (Prizma skin forced), PRISM_TEST_FLOW=spectrum-look-flow.cjs.
const fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,spectrum,makeTab,toolWindows})=>{const {session}=require('electron');
 const dir=process.env.PRISM_SHOTS||'/tmp/shots';fs.mkdirSync(dir,{recursive:true});
 const js=code=>win.webContents.executeJavaScript(code);const log=(...a)=>console.log('[spectrum-look]',...a);
 session.fromPartition('persist:smoke').protocol.handle('https',req=>new Response('<!doctype html><title>'+new URL(req.url).hostname+'</title><body style="font:40px -apple-system;padding:60px;background:linear-gradient(120deg,#ffe7d6,#e6e4ff 60%,#d8f1ff)">'+new URL(req.url).hostname+'</body>',{headers:{'content-type':'text/html'}}));
 win.webContents.on('console-message',(...a)=>{const e=a[0];const msg=e?.message??a[2];if(/error|Error/.test(String(msg)))log('console',msg);});
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}await wait(800);win.setSize(1280,860);win.center();
 const set=async(key,value)=>{try{await action('set-setting',{key,value});}catch(e){log('setting',key,e.message);}};await set('theme','light');
 const realNow=Date.now.bind(Date),today=new Date();today.setHours(16,20,0,0);const at=(daysAgo,h,m)=>{const d=new Date(today);d.setDate(d.getDate()-daysAgo);d.setHours(h,m,0,0);return d.getTime();};
 const plan=[[9,0,10,10,'github.com','Pull requests'],[10,12,10,40,'mail.google.com','Inbox'],[10,41,11,30,'docs.google.com','Plan'],[13,0,13,40,'youtube.com','Talk'],[14,0,15,10,'figma.com','Design'],[15,12,15,40,'x.com','Home']];
 const record=(daysAgo,rows)=>{for(const [h1,m1,h2,m2,host,title] of rows){Date.now=()=>at(daysAgo,h1,m1);spectrum.focus(true,'https://'+host+'/','personal',title);spectrum.moment([{url:'https://'+host+'/',title,space:'personal'},{url:'https://mail.google.com/',title:'Inbox',space:'personal'}]);Date.now=()=>at(daysAgo,h2,m2);spectrum.focus(false,'','personal');}};
 for(let d=6;d>=1;d--)record(d,plan.filter((_,i)=>(i+d)%5!==0));
 record(0,[[8,30,10,25,'github.com','Review'],[10,26,10,50,'stackoverflow.com','Answer'],[10,51,11,20,'github.com','Merge'],[12,30,13,30,'youtube.com','Video'],[13,31,14,10,'youtube.com','More'],[14,30,15,20,'figma.com','Design'],[15,21,16,15,'x.com','Feed']]);
 if(today.getTime()<realNow())today.setTime(realNow());const offset=today.getTime()-realNow();Date.now=()=>realNow()+offset;
 makeTab('https://github.com/',true);makeTab('https://figma.com/',false);await wait(2500);
 await js(`document.documentElement.setAttribute('data-prizma-force','')`);
 const crop=async(name,full)=>{await wait(700);const r=full?null:await js(`(()=>{const s=document.getElementById('sidebar').getBoundingClientRect();return {x:0,y:0,width:Math.round(s.right+40),height:Math.round(innerHeight)}})()`);const img=await win.webContents.capturePage(r||undefined);fs.writeFileSync(path.join(dir,name+'.png'),img.toPNG());log('wrote',name);};
 const root=async name=>{await wait(300);require('node:child_process').execSync(`import -window root ${path.join(dir,name+'.png')}`);log('wrote',name);};
 const band=()=>js(`(()=>{const b=document.querySelector('.sp-strip');if(!b)return false;const r=b.getBoundingClientRect();b.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width*.9,clientY:r.top+r.height/2}));return true})()`);
 const hover=x=>js(`(()=>{const b=document.querySelector('.sp-strip'),r=b.getBoundingClientRect();b.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width*${x},clientY:r.top+4}));})()`);
 for(const theme of ['light','dark']){await set('theme',theme);await wait(1200);await crop('rest-'+theme);await hover(.45);await crop('glance-'+theme);
  await js(`document.querySelector('.sp-strip').dispatchEvent(new PointerEvent('pointerleave',{bubbles:true}))`);await band();await wait(1500);await root('card-'+theme);{const {webContents}=require('electron');const wc=webContents.getAllWebContents().find(w=>/tool=/.test(w.getURL()));if(wc){log('tool',JSON.stringify(await wc.executeJavaScript(`({mode:document.getElementById('preferences').dataset.mode,hidden:document.querySelector('.sp-panel')?.hidden,h:document.querySelector('.sp-panel')?.scrollHeight,op:getComputedStyle(document.getElementById('preferences')).opacity,total:document.querySelector('.sp-total')?.textContent})`)));fs.writeFileSync(path.join(dir,'tool-'+theme+'.png'),(await wc.capturePage()).toPNG());}}
  if(process.env.SPECTRUM_EXTRA)await js(process.env.SPECTRUM_EXTRA).catch(e=>log(e.message));
  toolWindows.closeAll();await wait(600);}
 Date.now=realNow;console.log('SPECTRUM LOOK DONE');app.exit(0);};
