// 0.59 (PRISM_TEST_FLOW=bookmark-icons-flow.cjs, smoke profile only): bookmark icons. Classic icons follow the setting,
// a bookmark's own choice wins, Edit Bookmark keeps the icon, the picker sets one, the Settings list shows every bookmark.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=8000){const deadline=Date.now()+ms;let last;while(!(last=await check())){if(Date.now()>deadline)throw Error(message+' · '+JSON.stringify(last));await delay(100);}return last;}
exports.run=async({app,win,action,snapshot,library})=>{
 const js=c=>win.webContents.executeJavaScript(c);const icons=require('../src/bookmark-icons.js');
 const solo=process.env.PRISM_TEST_FLOW?.includes('bookmark-icons');
 const shots=path.resolve(__dirname,'../reports/'+require('../package.json').version);fs.mkdirSync(shots,{recursive:true});
 const shot=async name=>fs.writeFileSync(path.join(shots,name),(await win.webContents.capturePage()).toPNG());
 const ids={x:'bi-test-x',yt:'bi-test-yt',ex:'bi-test-ex'};const classic=snapshot().settings.classicIcons;
 const iconOf=id=>js(`(()=>{const el=document.querySelector('#sidebar [data-favorite-id="${id}"] .bookmark-icon');if(!el)return null;const img=el.querySelector('img');return img?{src:img.getAttribute('src').slice(0,60),chosen:img.classList.contains('chosen-icon')}:el.querySelector('svg.site-symbol')?{symbol:true}:{text:el.textContent};})()`);
 const bird=icons.svgURL('bird').slice(0,60),tv=icons.svgURL('youtube-2013').slice(0,60),tile=icons.svgURL('rainbow-apple').slice(0,60);
 const log=[];
 try{
  try{await js("if(typeof onboardingOpen!=='undefined'&&onboardingOpen)document.getElementById('setup-skip').click()");}catch{}
  await action('set-setting',{key:'classicIcons',value:false});
  await action('save-bookmark',{id:ids.x,title:'X',url:'https://x.com/',favorite:true});
  await action('save-bookmark',{id:ids.yt,title:'YouTube',url:'https://www.youtube.com/',favorite:false});
  await action('save-bookmark',{id:ids.ex,title:'Example',url:'https://example.com/',favorite:false});
  await eventually(async()=>(await iconOf(ids.x))&&!(await iconOf(ids.x)).chosen,'x.com shows its own icon or letter while Classic icons is off');log.push('off: site icon');
  await action('set-setting',{key:'classicIcons',value:true});
  await eventually(async()=>(await iconOf(ids.x))?.src===bird,'x.com gets the bird');
  await eventually(async()=>(await iconOf(ids.yt))?.src===tv,'YouTube gets the retro TV');
  assert.ok(!(await iconOf(ids.ex))?.chosen,'example.com has no classic icon');log.push('on: bird + retro TV');
  await action('bookmark-icon',{id:ids.yt,icon:'site'});
  await eventually(async()=>!(await iconOf(ids.yt))?.chosen,'YouTube set to its site icon');
  await action('bookmark-icon',{id:ids.ex,icon:'sym:rocket'});
  await eventually(async()=>(await iconOf(ids.ex))?.symbol,'example.com wears the rocket symbol');
  await action('bookmark-icon',{id:ids.x,icon:'alt:rainbow-apple'});
  await eventually(async()=>(await iconOf(ids.x))?.src===tile,'x.com wears the rainbow apple');
  assert.ok((await action('bookmark-icon',{id:ids.x,icon:'javascript:alert(1)'}))?.error,'bad icons are refused');
  // Edit Bookmark (rename) keeps the chosen icon.
  await action('save-bookmark',{id:ids.x,title:'X renamed',url:'https://x.com/',folder:'',favorite:true});
  assert.equal(library().bookmarks.find(b=>b.id===ids.x).icon,'alt:rainbow-apple','rename keeps the icon');log.push('own choices win; rename keeps the icon');
  // The picker, opened as right-click → Change Icon… does.
  win.webContents.send('edit-bookmark',{kind:'bookmark-icon',id:ids.x});
  const picker=await eventually(()=>js(`(()=>{const p=document.querySelector('.bookmark-icon-picker');if(!p)return null;const r=p.getBoundingClientRect();return {options:p.querySelectorAll('.bip-grid button').length,selected:p.querySelector('[aria-selected=true]')?.getAttribute('aria-label'),focused:document.activeElement?.getAttribute('aria-label'),w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),inside:r.right<=innerWidth&&r.bottom<=innerHeight+1}})()`),'picker opens');
  assert.ok(picker.options>=15+3,'picker lists site, classic and symbols');assert.equal(picker.selected,'Rainbow apple');assert.ok(picker.inside,'picker inside the window');
  await delay(300);await shot('bookmark-icon-picker.png');
  await js(`document.querySelector('.bookmark-icon-picker [aria-label="Retro camera"]').click()`);
  await eventually(()=>library().bookmarks.find(b=>b.id===ids.x).icon==='alt:retro-camera','picking from the picker saves it');
  assert.equal(await js(`!!document.querySelector('.bookmark-icon-picker')`),false,'picker closes after a pick');log.push(`picker: ${picker.options} options, ${picker.w}×${picker.h}`);
  // Edit Bookmark's Icon row.
  win.webContents.send('edit-bookmark',library().bookmarks.find(b=>b.id===ids.x));
  await eventually(()=>js(`document.getElementById('bookmark-dialog').open&&!document.getElementById('icon-label').hidden&&!!document.querySelector('#bookmark-icon-preview img')`),'Edit Bookmark shows the icon');
  await js(`document.getElementById('bookmark-icon-button').click()`);
  await eventually(()=>js(`!!document.querySelector('#bookmark-dialog .bookmark-icon-picker.inline')`),'picker opens inside Edit Bookmark');
  await delay(300);await shot('bookmark-icon-dialog.png');
  await js(`document.querySelector('#bookmark-dialog .bookmark-icon-picker [aria-label="Classic bird"]').click()`);
  await eventually(()=>library().bookmarks.find(b=>b.id===ids.x).icon==='alt:bird','dialog picker saves');
  await js(`document.getElementById('bookmark-dialog').close()`);await action('overlay',false);log.push('Edit Bookmark icon row');
  // Settings → Appearance → Bookmark icons lists them.
  const rows=await eventually(()=>js(`(()=>{window.prismRenderBookmarkIcons?.();return [...document.querySelectorAll('[data-bookmark-icons] .bip-row')].map(r=>r.dataset.bookmarkIcon)})()`).then(r=>r.includes(ids.x)&&r.includes(ids.ex)&&r),'Settings lists the bookmarks');
  assert.ok(rows.indexOf(ids.x)<rows.indexOf(ids.ex),'Favorites first');log.push('settings list: '+rows.length+' rows');
  await action('set-setting',{key:'classicIcons',value:false});
  await eventually(async()=>(await iconOf(ids.x))?.src===bird,'own choice stays with Classic icons off');
  await delay(200);await shot('bookmark-icons-sidebar.png');
  if(solo)console.log(JSON.stringify({ok:true,log}));
  return ['bookmark icons: '+log.join('; ')];
 }catch(error){if(solo){console.error(error);await shot('bookmark-icons-fail.png').catch(()=>{});app.exit(1);}throw error;}
 finally{await action('set-setting',{key:'classicIcons',value:!!classic}).catch(()=>{});const lib=library();lib.bookmarks=lib.bookmarks.filter(b=>!Object.values(ids).includes(b.id));await action('overlay',false).catch(()=>{});if(solo)setTimeout(()=>app.exit(0),100);}
};
