// The sidebar at every width: one left and one right edge for its boxes, the navigation buttons on the right edge, the
// + always there, favorites that glide, a drag that ends when the button does, and no line between sidebar and page frame.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,selectTab,snapshot,library,settings})=>{const wc=win.webContents,js=c=>wc.executeJavaScript(c);let failed=0,checks=0;
 const ok=(name,pass,detail)=>{checks++;if(!pass)failed++;console.log(pass?'ok':'FAIL',name,pass?'':JSON.stringify(detail));};
 const server=require('node:http').createServer((q,r)=>{const c=new URL(q.url,'http://x').searchParams.get('c');r.setHeader('content-type','text/html');r.end(`<title>${c}</title><meta name="theme-color" content="#${c}"><body style="background:#${c}">`);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}
  win.setSize(1180,860);const at='http://127.0.0.1:'+server.address().port+'/?c=',colors=['101010','e60023','fffc00','1d9bf0'],ids={};
  for(let i=0;i<11;i++)library().bookmarks.push({id:'edge-'+i,title:'Site '+i,url:`https://site${i}.example/`,favorite:true,folder:''});
  for(const c of colors){await makeTab(at+c);await wait(500);ids[c]=snapshot().activeId;}
  await action('set-setting',{key:'sidebarWidth',value:300});await wait(500);
  // The glass look, without the system's glass behind it.
  await js(`(()=>{const r=document.documentElement;delete r.dataset.material;r.dataset.prizmaForce='';r.style.background='#77808c';})()`);
  const boxes=()=>js(`(()=>{const w=document.getElementById('sidebar').getBoundingClientRect().right,o={w};for(const [k,s] of Object.entries({nav:'.dock-nav',space:'.space-frame',address:'#address-form',tab:'#tabs .tab.selected',lens:'.selection-lens',favorites:'#favorites',plus:'#section-new-tab',logo:'.space-logo',icon:'#tabs .tab .tab-icon'})){const n=document.querySelector('#sidebar '+s),r=n.getBoundingClientRect();o[k]=[r.left,w-r.right,r.left+r.width/2].map(v=>Math.round(v*10)/10);}
   o.plusShown=+getComputedStyle(document.getElementById('section-new-tab')).opacity;return o;})()`);
  for(const width of [220,264,333,420]){await action('set-setting',{key:'sidebarWidth',value:width});await wait(600);const b=await boxes();
   ok(`${width} px: the boxes share both edges`,['space','address','tab','lens'].every(k=>Math.abs(b[k][0]-12)<=.5&&Math.abs(b[k][1]-12)<=.5)&&Math.abs(b.favorites[0]-12)<=.5&&Math.abs(b.favorites[1]-12)<=.5,b);
   ok(`${width} px: the navigation buttons end where the boxes end, clear of the window buttons`,Math.abs(b.nav[1]-12)<=.5&&b.nav[0]>=83,b.nav);
   ok(`${width} px: the logo stands over the tab icons`,Math.abs(b.logo[2]-b.icon[2])<=1,[b.logo,b.icon]);
   ok(`${width} px: + shows without hover`,b.plusShown>=.7,b.plusShown);}
  // Real mouse input on the edge.
  await action('set-setting',{key:'sidebarWidth',value:300});await wait(500);wc.debugger.attach('1.3');
  const mouse=(type,x,buttons=1)=>wc.debugger.sendCommand('Input.dispatchMouseEvent',{type,x,y:430,button:type==='mouseMoved'&&!buttons?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});
  const look=()=>js(`({w:document.getElementById('sidebar').offsetWidth,on:document.body.classList.contains('resizing'),picture:!document.getElementById('resize-preview').hidden,focus:document.activeElement?.id==='sidebar-resize',line:getComputedStyle(document.getElementById('sidebar-resize')).backgroundImage!=='none',cursor:getComputedStyle(document.body).cursor})`);
  await mouse('mouseMoved',300,0);await mouse('mousePressed',300);await mouse('mouseReleased',300,0);await wait(150);const click=await look();ok('a click on the edge changes nothing',click.w===300&&!click.on&&!click.picture,click);
  await mouse('mousePressed',300);for(const x of [310,330,350,360])await mouse('mouseMoved',x);await wait(300);const during=await look();ok('the edge follows the pointer',during.on&&during.w===360,during);
  const view=()=>{const t=wc.getOwnerBrowserWindow().contentView.children.find(v=>/\?c=1d9bf0/.test(v.webContents?.getURL?.()||''));return {shown:t.getVisible(),x:t.getBounds().x};},cover=view();
  const sharp=await js(`(()=>{const i=document.querySelector('#resize-preview img'),b=i?.getBoundingClientRect();return i&&{w:b.width,left:b.left,ratio:i.naturalWidth/b.width,dpr:devicePixelRatio,strip:document.getElementById('resize-preview').style.backgroundColor};})()`);
  ok('the page is replaced by a sharp picture of its real size, on the edge',!cover.shown&&during.picture&&sharp&&Math.abs(sharp.ratio-sharp.dpr)<.02&&sharp.left===360&&sharp.w===win.getContentSize()[0]-300-6&&/29, 15\d, 240/.test(sharp.strip),{cover,sharp});
  await mouse('mouseReleased',360,0);const after=await look();for(const x of [380,410])await mouse('mouseMoved',x,0);await wait(400);const rest=await look();
  ok('letting go ends the drag at once',!after.on&&rest.w===360&&!rest.on&&!rest.picture&&settings.sidebarWidth===360&&view().shown&&view().x===360,{after,rest,saved:settings.sidebarWidth,view:view()});
  ok('no line or focus ring stays behind',!after.line&&!rest.line&&!rest.focus&&!after.focus,{after,rest});
  // The release is lost (over a page or outside the window): the next move without a button ends the drag.
  await mouse('mousePressed',360);await mouse('mouseMoved',330);await mouse('mouseMoved',320);await wait(120);await mouse('mouseMoved',410,0);await mouse('mouseMoved',415,0);await wait(400);const lost=await look();
  ok('a lost release never leaves the edge stuck to the pointer',lost.w===320&&!lost.on&&!lost.picture&&settings.sidebarWidth===320,{lost,saved:settings.sidebarWidth});await mouse('mouseReleased',415,0);
  // A quick flick, over before the picture of the page is ready.
  await Promise.all([mouse('mousePressed',320),mouse('mouseMoved',300),mouse('mouseReleased',300,0)]);await wait(600);const flick=await look();ok('a quick flick ends too, with the page back',!flick.on&&!flick.picture&&flick.w===300,flick);
  // In a split both pages stay and move along.
  await action('split-start',{id:ids['e60023'],mode:'vertical'});await wait(600);const panes=()=>win.contentView.children.filter(v=>/\?c=/.test(v.webContents?.getURL?.()||'')&&v.getVisible()).map(v=>v.getBounds().x).sort((a,b)=>a-b);
  await mouse('mouseMoved',300,0);await mouse('mousePressed',300);await mouse('mouseMoved',320);await mouse('mouseMoved',340);await wait(350);const pair=panes();await mouse('mouseReleased',340,0);await wait(300);ok('a split stays live while the edge moves',pair.length===2&&pair[0]===340,pair);
  await action('split-end');await action('set-setting',{key:'sidebarWidth',value:300});await wait(400);
  await mouse('mouseMoved',100,0);
  // Favorites glide one after the other.
  const glide=await js(`(async()=>{const g=document.getElementById('favorites'),t=[...g.children],r=()=>t.map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top)];}),raf=()=>new Promise(q=>requestAnimationFrame(()=>requestAnimationFrame(q))),tabs=document.getElementById('tabs');
   document.documentElement.style.setProperty('--sidebar-width','290px');await raf();const a=r(),n=getComputedStyle(g).gridTemplateColumns.split(' ').length,ty=tabs.getBoundingClientRect().top;document.documentElement.style.setProperty('--sidebar-width','232px');await raf();const b=r(),m=getComputedStyle(g).gridTemplateColumns.split(' ').length,delays=t.map(e=>e.getAnimations().find(x=>x.effect.getKeyframes()[0].translate)?.effect.getTiming().delay??null),ty2=tabs.getBoundingClientRect().top;
   await new Promise(q=>setTimeout(q,900));return {n,m,count:t.length,jump:Math.max(...a.map((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1]))),delays,tabs:ty2-ty,end:r(),tabsEnd:tabs.getBoundingClientRect().top-ty,left:document.getAnimations().filter(x=>g.contains(x.effect?.target)).length};})()`);
  const waits=glide.delays.filter(d=>d!==null);
  ok('favorites start from where they were, leave one after the other, and the list below goes with them',glide.n!==glide.m&&glide.jump<=25&&waits.length>=3&&new Set(waits).size===waits.length&&Math.min(...waits)===glide.delays[glide.n-1]&&Math.abs(glide.tabs)<=14&&glide.left===0,glide);
  await js(`document.documentElement.style.setProperty('--sidebar-width',state.settings.sidebarWidth+'px')`);await wait(700);
  // No line where the sidebar meets the frame round the page, whatever the site's colour.
  for(const theme of ['dark','light']){await action('set-setting',{key:'theme',value:theme});await wait(300);await js(`delete document.documentElement.dataset.material;0`);
   for(const c of colors){await selectTab(ids[c]);await wait(700);await js(`delete document.documentElement.dataset.material;0`);await wait(450);const im=await wc.capturePage(),s=im.getSize(),k=s.width/win.getContentSize()[0],px=im.toBitmap(),h=win.getContentSize()[1],e=settings.sidebarWidth;
    const pick=(x,y)=>{const i=(Math.round(y*k)*s.width+Math.round(x*k))*4;return [px[i+2],px[i+1],px[i]];},gap=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i]))),y=[2,h-3];
    const step=Math.max(...y.flatMap(v=>[gap(pick(e-3,v),pick(e+3,v)),gap(pick(e-1,v),pick(e+1,v))]));
    ok(`${theme}, #${c}: no line between the sidebar and the page frame`,step<=3,{step,top:[e-3,e-1,e+1,e+3,e+60,e+300].map(x=>pick(x,2)),bottom:[e-3,e+3,e+60].map(x=>pick(x,h-3)),light:await js(`document.documentElement.style.getPropertyValue('--page-light')`)});
    if(process.env.SHOT)require('node:fs').writeFileSync(`${process.env.SHOT}-${theme}-${c}.png`,im.toPNG());}}
 }catch(e){ok('flow ran',false,e.stack);}
 console.log(JSON.stringify({passed:!failed,checks}));server.close();app.exit(failed?1:0);};
