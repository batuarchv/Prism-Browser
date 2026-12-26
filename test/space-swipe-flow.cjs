// 0.69: the sidebar's space swipe in the running app, with the trackpad phases glass.node reports on a Mac
// (PRISM_TEST_FLOW=space-swipe-flow.cjs). Also the window-button strip, the foot of the sidebar and the Settings menu.
const http=require('node:http');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,makeTab,action,snapshot})=>{const checks=[];let failed=false;const js=c=>win.webContents.executeJavaScript(c),wc=win.webContents;
 const ok=(name,cond,info)=>{checks.push(name);console.log((cond?'ok - ':'not ok - ')+name+(cond?'':' '+JSON.stringify(info)));if(!cond)failed=true;};
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>Site '+q.url+'</title>');});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const phase=code=>wc.send('scroll-phase',code),wheel=(deltaX,deltaY=0)=>wc.debugger.sendCommand('Input.dispatchMouseEvent',{type:'mouseWheel',x:120,y:420,deltaX,deltaY});
 const drag=async(list,gap=12)=>{phase(1);for(const d of list){await wheel(d);await wait(gap);}};
 const look=()=>js(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const p=document.querySelector('.space-pages'),s=document.querySelector('.sidebar-scroll').getBoundingClientRect();r({space:state.space,x:p?Math.round(new DOMMatrix(getComputedStyle(p).transform).e):null,
  seen:p?[...p.querySelectorAll('.space-page')].filter(e=>{const b=e.getBoundingClientRect();return b.right>s.left+1&&b.left<s.right-1;}).map(e=>e.textContent):null,real:getComputedStyle(document.getElementById('tabs')).visibility,names:Math.round(new DOMMatrix(getComputedStyle(document.querySelector('.space-row')).transform).e),list:[...document.querySelectorAll('#tabs .tab-title')].map(e=>e.textContent)});})))`);
 const until=async(f,ms=4000)=>{const end=Date.now()+ms;for(;;){const v=await f();if(v||Date.now()>end)return v;await wait(30);}},rest=()=>until(async()=>{const l=await look();return l.x===null&&l;});
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}
 win.setSize(1280,800);wc.debugger.attach('1.3');
 try{
  await action('space-update',{id:'work',color:'#ff7a1a'});await action('space-add',{name:'Play',icon:'star',color:'#2f9e44'});const ids=snapshot().settings.spaces.map(s=>s.id);
  await action('space','private');makeTab(base+'/secret');await wait(500);
  await action('space',ids[2]);makeTab(base+'/play');await wait(300);await action('space','work');makeTab(base+'/w1');makeTab(base+'/w2');await wait(300);await action('space','personal');makeTab(base+'/home');await wait(1600);
  await drag(Array(10).fill(9));const half=await look();
  ok('the next space’s tabs move in beside this one, exactly with the fingers',half.space==='personal'&&half.x===-90&&half.seen.length===2&&/home/.test(half.seen[0])&&/w1/.test(half.seen[1])&&/w2/.test(half.seen[1])&&half.real==='hidden'&&half.names<0,half);
  const fit=await js(`(()=>{const f=(a,b)=>[...a.querySelectorAll('.tab')].map((e,i)=>{const x=e.getBoundingClientRect(),y=b[i].getBoundingClientRect();return [x.top-y.top,x.left-y.left+90,x.width-y.width,x.height-y.height].map(Math.round);});return f(document.querySelectorAll('.space-page')[0],document.querySelectorAll('#tabs .tab'));})()`);ok('the sliding rows sit exactly over the real ones',fit.length>0&&fit.flat().every(v=>v===0),fit);
  await wait(500);const still=await look();ok('fingers resting on the trackpad hold it there',still.x===-90&&still.space==='personal',still);
  for(let i=0;i<9;i++){await wheel(-8);await wait(12);}await wait(120);phase(2);const back=await rest();ok('moving back and letting go stays in this space',back.space==='personal'&&back.real==='visible'&&back.names===0,back);
  // The space arrives late (a busy Prism): the page glides over and waits there; nothing jumps back.
  await js(`(()=>{const p=window.act;window.__act=p;window.act=(n,v)=>n==='space'?new Promise(r=>setTimeout(r,600)).then(()=>p(n,v)):p(n,v);})()`);
  await drag([8,20,30,30,24]);phase(2);phase(4);const seen=[];for(let i=0;i<9;i++){seen.push(await look());await wait(40);}for(let v=22;v>1;v*=.8)await wheel(v);phase(5);
  const late=await rest();ok('a slow switch never springs back halfway',seen.every((s,i)=>!i||s.x===null||s.x<=seen[i-1].x+1)&&seen.every(s=>s.names<0||s.space==='work')&&late.space==='work'&&/w1/.test(late.list.join()),{seen:seen.map(s=>[s.space,s.x,s.names]),late});
  await js('window.act=window.__act;0');await wait(500);
  // Two quick swipes, the second one while the first is still gliding, go two spaces.
  await action('space','personal');await wait(1200);for(let i=0;i<2;i++){await drag([10,26,34,28],8);phase(2);phase(4);await wheel(20);await wait(60);}phase(5);
  const two=await rest();await wait(400);const at=await look();ok('two quick swipes go two spaces',two.space===ids[2]&&at.space===ids[2]&&/play/.test(at.list.join()),{two,at});
  await drag(Array(12).fill(9));const priv=await look();ok('Private shows only its name while it slides in',!/secret/i.test(await js(`document.querySelector('.space-pages').innerHTML`))&&priv.seen.length===2,priv);phase(3);const stay=await rest();ok('a cancelled swipe stays',stay.space===ids[2],stay);
  await action('space','personal');await wait(900);await drag(Array(10).fill(-12));const edge=await look();ok('before the first space the page only gives a little',edge.x>30&&edge.x<90,edge);phase(2);await rest();
  await drag([1,1,1,0,1],12);for(let i=0;i<6;i++){await wheel(1,10);}const v=await look();phase(2);ok('scrolling up and down never starts a swipe',v.x===null,v);
  // Strip, foot, menu.
  await js(`document.documentElement.setAttribute('data-prizma-force','');0`);await wait(100);
  const strip=await js(`(()=>{const n=document.querySelector('.dock-nav').getBoundingClientRect(),d=document.querySelector('.window-drag').getBoundingClientRect();return {h:d.height,x:n.left,mid:n.top+n.height/2,right:n.right,side:document.getElementById('sidebar').getBoundingClientRect().right};})()`);
  ok('the navigation buttons share the window buttons’ line, clear of them, and end where the boxes below end',strip.h===52&&strip.x>=83&&strip.mid===26&&strip.right===strip.side-12,strip);
  const hover=async sel=>{const r=await js(`(()=>{const b=document.querySelector('${sel}').getBoundingClientRect();return [Math.round(b.left+b.width/2),Math.round(b.top+b.height/2)];})()`);await wc.debugger.sendCommand('Input.dispatchMouseEvent',{type:'mouseMoved',x:r[0],y:r[1]});await wait(450);return js(`(()=>{const c=getComputedStyle(document.querySelector('${sel}'));return [c.backgroundColor,c.boxShadow,c.color,c.borderTopLeftRadius];})()`);};
  const top=await hover('#reload'),foot=await hover('#settings'),foot2=await hover('#downloads');ok('Settings and Downloads hover exactly like the buttons at the top',JSON.stringify(top)===JSON.stringify(foot)&&JSON.stringify(top)===JSON.stringify(foot2),{top,foot,foot2});
  const menu=await js(`(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),m=document.getElementById('tools-menu'),g=document.getElementById('settings');g.click();await w(500);const rows=[...m.querySelectorAll('.dock-tools>button')].filter(b=>b.getClientRects().length),r=m.getBoundingClientRect(),res={open:!m.hidden,names:rows.map(b=>b.dataset.name),end:document.getElementById('bookmark-current').dataset.end,inside:rows.every(b=>b.scrollWidth<=b.clientWidth),fits:r.left>=0&&r.right<=document.getElementById('sidebar').getBoundingClientRect().right};
   m.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await w(250);res.closed=m.hidden;g.click();await w(30);g.click();await w(20);g.click();await w(300);res.again=!m.hidden;g.click();await w(250);res.shut=m.hidden;return res;})()`);
  ok('the Settings menu names every tool, opens and closes cleanly',menu.open&&menu.names.length>=6&&menu.names.every(Boolean)&&menu.end==='⌘D'&&menu.fits&&menu.closed&&menu.again&&menu.shut,menu);
 }catch(e){ok('flow ran',false,e.stack);}
 console.log(JSON.stringify({passed:!failed,checks:checks.length}));server.close();app.exit(failed?1:0);};
