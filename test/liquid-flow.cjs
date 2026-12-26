// Prism 0.67 "Sıvı" (src/liquid.js): selection lens, space strip, page light, spectral rim, press-to-select tabs.
// PRISM_TEST_FLOW=liquid-flow.cjs; PRISM_SHOT=name also saves reports/0.67/<name>.png.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
// A 32 x 32 green PNG for the favicon check, made here so the test needs no fixture file.
function greenPng(){const zlib=require('node:zlib'),crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}let x=0xffffffff;for(const v of b)x=t[(x^v)&255]^(x>>>8);return (x^0xffffffff)>>>0;};
 const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([len,td,c]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(32,0);ihdr.writeUInt32BE(32,4);ihdr[8]=8;ihdr[9]=2;const row=Buffer.concat([Buffer.from([0]),Buffer.from(Array(32).fill([0x16,0xa3,0x4a]).flat())]);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(Buffer.concat(Array(32).fill(row)))),chunk('IEND',Buffer.alloc(0))]);}
exports.run=async(ctx)=>{const {app,win,makeTab,action}=ctx;const checks=[];let failed=false;
 const ok=(name,cond,info)=>{checks.push(name);console.log((cond?'ok - ':'not ok - ')+name+(cond?'':' '+JSON.stringify(info)));if(!cond)failed=true;};
 const js=code=>win.webContents.executeJavaScript(code);
 const colors={'/red':'#c0392b','/blue':'#2463eb'};
 const favicon='<link rel="icon" href="/icon.png">';
 const server=http.createServer((q,res)=>{if(q.url==='/icon.png'){res.setHeader('Content-Type','image/png');return res.end(greenPng());}res.setHeader('Content-Type','text/html');const c=colors[q.url];
  res.end(`<title>Site ${q.url}</title>${c?`<meta name="theme-color" content="${c}">`:''}${q.url==='/fav'?favicon:''}<body style="font:16px sans-serif;padding:40px"><h1>Page ${q.url}</h1>`);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}
 win.setSize(1280,800);for(const p of ['/plain','/red','/blue'])makeTab(base+p);await wait(2500);
 try{
  // Lens sits on the selected tab.
  const lensOn=await js(`(()=>{const l=document.querySelector('.selection-lens'),r=document.querySelector('#tabs .tab.selected');if(!l||!r)return {missing:!l,row:!r};const a=l.getBoundingClientRect(),b=r.getBoundingClientRect();return {on:l.classList.contains('on'),dy:Math.round(a.top-b.top),dh:Math.round(a.height-b.height),attr:document.documentElement.hasAttribute('data-lens')};})()`);
  ok('selection lens covers the selected tab',lensOn.on&&lensOn.attr&&Math.abs(lensOn.dy)<=1&&Math.abs(lensOn.dh)<=1,lensOn);
  // Page light from the active tab's theme colour (blue was opened last).
  await wait(900);
  const light=await js(`({on:document.documentElement.hasAttribute('data-page-light'),c:getComputedStyle(document.documentElement).getPropertyValue('--page-light').trim()})`);
  ok('page light follows the page theme colour',light.on&&light.c==='#2463eb',light);
  // Press (pointerdown) on the plain tab selects it; the lens springs there and the light goes away.
  const t0=Date.now();
  await js(`(()=>{const b=[...document.querySelectorAll('#tabs .tab-main')].find(x=>x.textContent.includes('/plain'));b.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true,pointerType:'mouse'}));})()`);
  await wait(120);
  const moving=await js(`document.querySelector('.selection-lens').getAnimations().length`);
  await wait(700);
  const moved=await js(`(()=>{const l=document.querySelector('.selection-lens').getBoundingClientRect(),r=document.querySelector('#tabs .tab.selected');return {title:r.textContent,dy:Math.round(l.top-r.getBoundingClientRect().top),anims:document.querySelector('.selection-lens').getAnimations().length,light:document.documentElement.hasAttribute('data-page-light')};})()`);
  ok('pressing a tab selects it and the lens springs over, then rests',moved.title.includes('/plain')&&Math.abs(moved.dy)<=1&&moving>=1&&moved.anims===0,{moving,...moved});
  ok('page light clears on a page without a theme colour',!moved.light,moved);
  // Space header: names in one box beside the logo, lit from the left in the current colour; Private comes last.
  await action('space-add',{name:'Work',icon:'briefcase',color:'#2f9e44'});await action('space-add',{name:'Play',icon:'star',color:''});await action('space-update',{id:'work',color:'#2f9e44'});await wait(1600);
  const head=()=>js(`(()=>{const f=document.querySelector('.space-frame'),r=f.getBoundingClientRect(),n=document.querySelector('.space-switcher').getBoundingClientRect(),names=document.querySelector('.space-names').getBoundingClientRect(),row=document.querySelector('.space-row').getBoundingClientRect(),lamps=[...f.querySelector(':scope>.frame-ring').children].map(b=>({c:b.style.getPropertyValue('--c'),x:Math.round(new DOMMatrix(getComputedStyle(b).transform).e/r.width*100)/100,o:+(+getComputedStyle(b).opacity).toFixed(2)}));
   return {at:state.space,lamps,layers:[...f.querySelectorAll('.frame-ring,.frame-fill')].map(x=>x.children.length),moving:f.getAnimations({subtree:true}).length,ghosts:document.querySelectorAll('.space-ghost').length,fit:[r.left-n.left,r.top-n.top,r.width-n.width,r.height-n.height].map(Math.round),wide:Math.round(r.width),row:Math.round(row.left-names.left),name:document.querySelector('.space-name').textContent,next:[...document.querySelectorAll('.space-row>button.space-peek')].map(p=>p.textContent.trim()),line:!!document.querySelector('.space-ray,.space-strip')};})()`);
  const rests=h=>h.moving===0&&!h.ghosts&&h.layers.every(n=>n===1)&&h.lamps[0].x===0&&h.lamps[0].o===1&&h.fit.every(v=>Math.abs(v)<=1)&&h.row===0,list=await js(`state.settings.spaces.map(x=>x.id)`);
  const h1=await head();
  ok('space header: one lit box holds the current name and the next ones, no line below',rests(h1)&&h1.next[0]==='Private'&&h1.name==='Play'&&h1.wide>150&&!h1.line,h1);
  const turned=await js(`(async()=>{PrismLive.shared.soft=true;PrismLive.shared.failed=false;const count=()=>document.querySelectorAll('.space-switcher .prism-live').length,before=count();act('space',${JSON.stringify(list[0])});let live=0;for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,25));live=Math.max(live,count());}return {before,live,gl:!PrismLive.shared.failed};})()`);await wait(2200);
  const h2=await head();ok('switching space moves the names, and one light rests on the left',h2.at===list[0]&&rests(h2),h2);
  const rest=await js(`({canvas:document.querySelectorAll('.space-switcher .prism-live').length,moving:window.prismSpaceLogo?.moving})`);
  ok('the logo turns with the space and rests as a still picture',(turned.live>=1||!turned.gl)&&rest.canvas===0&&!rest.moving,{turned,rest});
  const drag=await js(`prismSpaceStrip.track(-.54);new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`).then(head);await js(`prismSpaceStrip.release()`);await wait(900);const h3=await head();
  ok('a sidebar swipe slides the names and brings the next colour in from the right, and lets go',drag.row<-20&&drag.lamps.length===2&&drag.lamps[1].c==='#2f9e44'&&drag.lamps[1].x>.2&&drag.lamps[1].x<1.9&&drag.lamps[0].x<0&&rests(h3),{drag,back:h3});
  // A switch forward: the new light starts past the right end and runs to the left; the old one leaves. A switch back mirrors it.
  const arrive=await js(`(async()=>{const ring=document.querySelector('.space-frame>.frame-ring');document.querySelector('.space-row>button.space-peek').dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));for(let i=0;i<200&&ring.children.length<2;i++)await new Promise(r=>setTimeout(r,5));const b=ring.lastElementChild;return {ghost:document.querySelector('.space-ghost .space-name')?.textContent,k:b.getAnimations()[0]?.effect.getKeyframes().map(k=>k.transform),c:b.style.getPropertyValue('--c')};})()`);await wait(1100);const h4=await head();
  ok('pressing the next name switches, and its light comes in from the right and settles left',h4.at===list[1]&&rests(h4)&&h4.lamps[0].c==='#2f9e44'&&arrive.c==='#2f9e44'&&arrive.ghost==='Personal'&&arrive.k?.[0]==='translateX(103%)'&&arrive.k?.at(-1)==='translateX(0%)',{arrive,h4});
  await js(`(async()=>{for(const id of ${JSON.stringify([2,0,1,0])}.map(i=>state.settings.spaces[i].id)){act('space',id);await new Promise(r=>setTimeout(r,90));}})()`);await wait(1300);const h5=await head();
  ok('quick switches in a row leave exactly one light on the last space',h5.at===list[0]&&rests(h5),h5);
  // Spectral rim on address focus, gone afterwards (focus events need the window focused).
  win.focus();win.webContents.focus();await wait(200);
  const rim=await js(`(async()=>{const f=document.getElementById('address-form'),a=document.getElementById('address');a.blur();await new Promise(r=>setTimeout(r,50));a.focus();const on=f.classList.contains('rim-sweep');await new Promise(r=>setTimeout(r,1000));return {on,off:!f.classList.contains('rim-sweep')};})()`);
  ok('address focus plays one rim sweep',rim.on&&rim.off,rim);
  const loops=await js(`document.getAnimations().filter(a=>a.effect?.getTiming?.().iterations===Infinity).map(a=>a.animationName||a.id||'?')`);
  ok('no endless animations in the window',loops.length===0,loops);
  // Prizma skin: on over real window glass (forced here: the test window has none), off for Solid; a raised light lens.
  const skin=await js(`(async()=>{const r=document.documentElement,w=()=>new Promise(x=>setTimeout(x,60));const before=r.hasAttribute('data-prizma');r.setAttribute('data-prizma-force','');await w();
   const on=r.hasAttribute('data-prizma'),lens=getComputedStyle(document.querySelector('.selection-lens')),cap=getComputedStyle(document.querySelector('#sidebar .dock-nav'));
   const res={before,on,lensBg:lens.backgroundColor,lensShadow:lens.boxShadow!=='none',capRadius:cap.borderTopLeftRadius,capPos:cap.position,chrome:getComputedStyle(r).getPropertyValue('--chrome').trim()};
   r.removeAttribute('data-prizma-force');await w();res.off=!r.hasAttribute('data-prizma');return res;})()`);
  ok('Prizma look turns on only over real glass, with a raised light lens and glass capsules',skin.on&&skin.off&&/rgba\(255, 255, 255/.test(skin.lensBg)&&skin.lensShadow&&skin.capRadius==='999px'&&skin.capPos==='absolute',skin);
  // A page without a theme colour lends its icon's colour to the page light.
  makeTab(base+'/fav');let fav={};for(let i=0;i<40;i++){await wait(300);fav=await js(`({on:document.documentElement.hasAttribute('data-page-light'),c:getComputedStyle(document.documentElement).getPropertyValue('--page-light').trim(),img:!!document.querySelector('#tabs .tab.selected .tab-icon img'),t:document.querySelector('#tabs .tab.selected')?.textContent})`);if(fav.on)break;}
  ok('page light falls back to the site icon colour',fav.on&&/^#1[0-9a-f]a[0-9a-f]4[0-9a-f]$/i.test(fav.c),fav);
 }catch(e){ok('flow ran',false,e.message);}
 if(process.env.PRISM_SHOT){await js(`document.activeElement?.blur()`);await action('space','default').catch(()=>{});await wait(600);const dir=path.join(__dirname,'..','reports','0.67');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,process.env.PRISM_SHOT+'.png'),(await win.webContents.capturePage()).toPNG());}
 console.log(JSON.stringify({passed:!failed,checks}));server.close();app.exit(failed?1:0);};
