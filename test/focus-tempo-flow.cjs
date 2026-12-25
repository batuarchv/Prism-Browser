// Focus mode and tempo/key (0.70), PRISM_TEST_FLOW=focus-tempo-flow.cjs: a page plays a made-up song (126 BPM in
// A minor, test/tempo-fixture.cjs) and Prism listens to the tab through tab audio capture; the sidebar card must show
// 126 BPM · A minor · 8A. Then a focus session runs over a made-up half hour (figma → x.com → figma), the band lights
// up, the Spectrum panel shows Focus · time left and making against browsing, +10 min and End work, and a making
// space counts without a timer. Screenshots go to PRISM_SHOTS or reports/focus-tempo.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,spectrum,makeTab,snapshot,toolWindows})=>{const {session,webContents}=require('electron');
 const dir=process.env.PRISM_SHOTS||path.resolve(__dirname,'../reports/focus-tempo');fs.mkdirSync(dir,{recursive:true});
 const js=code=>win.webContents.executeJavaScript(code);const log=(...a)=>console.log('[focus-tempo]',...a);let failed=false;const check=(name,fn)=>{try{fn();log('ok',name);}catch(e){failed=true;log('FAIL',name,e.message);}};
 // The song as a 16-bit WAV, served with a page that plays it.
 const {song,A_MINOR}=require('./tempo-fixture.cjs');const rate=44100,samples=song({bpm:126,chords:A_MINOR,rate,seconds:30});
 const wav=Buffer.alloc(44+samples.length*2);wav.write('RIFF',0);wav.writeUInt32LE(36+samples.length*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples.length*2,40);
 for(let i=0;i<samples.length;i++)wav.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(samples[i]*32767))),44+i*2);
 const page=host=>'<!doctype html><title>'+host+'</title><body style="font:40px -apple-system;padding:60px;background:linear-gradient(120deg,#ffe7d6,#e6e4ff 60%,#d8f3ff)">'+host+(host==='music.test'?'<audio src="/song.wav" loop></audio>':'')+'</body>';
 session.fromPartition('persist:smoke').protocol.handle('https',req=>{const u=new URL(req.url);return u.pathname==='/song.wav'?new Response(wav,{headers:{'content-type':'audio/wav'}}):new Response(page(u.hostname),{headers:{'content-type':'text/html'}});});
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}await wait(800);win.setSize(1280,860);win.center();
 const set=async(key,value)=>{try{await action('set-setting',{key,value});}catch(e){log('setting',key,e.message);}};await set('theme','light');
 const shot=async(name,wc=win.webContents)=>{await wait(700);fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).toPNG());log('wrote',name);};

 // ── Tempo and key ──
 const music=makeTab('https://music.test/',true);await wait(2500);
 await music.view.webContents.executeJavaScript('document.querySelector("audio").play().then(()=>true)',true);await wait(1500);
 const listening=action('tempo',{tabId:music.id});await wait(2500);
 const during=await js(`(()=>{const c=document.getElementById('tempo-card');return {hidden:c.hidden,phase:c.dataset.phase,text:c.querySelector('strong').textContent}})()`);
 check('card shows Listening',()=>{assert.equal(during.hidden,false);assert.equal(during.phase,'listening');});await shot('tempo-listening');
 const result=await listening;log('tempo result',JSON.stringify(result));await wait(1200);
 check('tempo 126 BPM, A minor (8A)',()=>{assert.equal(result.phase,'done');assert.ok(Math.abs(result.tempo.bpm-126)<=1,String(result.tempo.bpm));assert.equal(result.key.name+' '+result.key.mode,'A minor');assert.equal(result.key.camelot,'8A');});
 const card=await js(`(()=>{const c=document.getElementById('tempo-card');return {phase:c.dataset.phase,strong:c.querySelector('strong').textContent,small:c.querySelector('small').textContent,beat:c.style.getPropertyValue('--beat')}})()`);log('card',JSON.stringify(card));
 check('card shows the answer',()=>{assert.equal(card.phase,'done');assert.match(card.strong,/^126 BPM · A minor$/);assert.match(card.small,/^8A · /);assert.ok(Number.parseFloat(card.beat)>.45&&Number.parseFloat(card.beat)<.5);});
 check('the song keeps playing',()=>assert.equal(music.view.webContents.isCurrentlyAudible(),true));
 await shot('tempo-light');await set('theme','dark');await wait(900);await shot('tempo-dark');await set('theme','light');
 // The page's right-click menu offers it while the page plays.
 {const {pageMenu}=require('../src/page-menu.cjs');const items=pageMenu({wc:music.view.webContents,params:{editFlags:{},selectionText:'',x:1,y:1},clipboard:{writeText(){}},tempo:()=>{},openTab(){}});check('right-click item',()=>assert.ok(items.some(i=>i.label==='Find Tempo and Key')));}
 await action('tempo-dismiss');await music.view.webContents.executeJavaScript('document.querySelector("audio").pause()',true);
 {const quiet=await action('tempo',{});check('nothing playing says so',()=>assert.ok(quiet.phase==='none'||quiet.phase==='failed'));await action('tempo-dismiss');}

 // ── Focus ──
 // The clock only ever moves ahead of the real one (the window's state updates are paced by it).
 const realNow=Date.now.bind(Date),base=realNow();let clock=base;Date.now=()=>clock;
 makeTab('https://figma.com/',true);await wait(1200);
 spectrum.focus(true,'https://figma.com/','personal','Poster');
 const started=await action('focus-start',{minutes:50});check('focus starts',()=>{assert.ok(started&&started.until-started.from===50*60000);assert.equal(started.host,'figma.com');});
 clock=base+20*60000;spectrum.presence('https://x.com/','personal','Home');clock=base+25*60000;spectrum.presence('https://figma.com/','personal','Poster');
 clock=base+30*60000;const offset=clock-realNow();Date.now=()=>realNow()+offset;spectrum.presence('https://figma.com/','personal','Poster');
 const v=spectrum.view({space:'personal',usual:false});log('making',Math.round(v.glance.making/60000),'browsing',Math.round(v.glance.browsing/60000));
 check('making and browsing apart',()=>{assert.ok(Math.abs(v.glance.making/60000-25)<=1.5);assert.ok(Math.abs(v.glance.browsing/60000-5)<=1.5);});
 check('state carries focus',()=>{const f=snapshot().focus;assert.ok(f&&Math.round(f.left/60000)===20);});
 await wait(1200);const band=await js(`(()=>{const r=document.getElementById('spectrum');return {focusing:r.classList.contains('focusing'),hidden:r.hidden,progress:document.querySelector('.sp-strip').style.getPropertyValue('--focus')}})()`);log('band',JSON.stringify(band));
 check('band lights up',()=>{assert.equal(band.focusing,true);assert.equal(band.hidden,false);assert.ok(Math.abs(Number(band.progress)-.6)<.05);});
 await shot('focus-band');
 const panelWc=()=>webContents.getAllWebContents().find(wc=>/tool=/.test(wc.getURL()));
 const openBand=()=>js(`(()=>{const b=document.querySelector('.sp-strip'),r=b.getBoundingClientRect();b.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width*.9,clientY:r.top+r.height/2}));return true})()`);
 const box=()=>panelWc()?.executeJavaScript(`(()=>{const b=document.querySelector('.sp-focusbox');return {on:b.classList.contains('on'),title:b.querySelector('strong').textContent,sub:b.querySelector('small').textContent,buttons:[...b.querySelectorAll('.sp-focus-actions button')].map(x=>x.textContent),make:!b.querySelector('.sp-make').hidden,legend:b.querySelector('.sp-make-legend').textContent}})()`);
 for(const theme of ['light','dark']){await set('theme',theme);await wait(900);await openBand();await wait(2200);const b=await box();log('panel',theme,JSON.stringify(b));
  check('panel focus row '+theme,()=>{assert.ok(b.on);assert.match(b.title,/^Focus · 20 min left$/);assert.deepEqual(b.buttons,['+10 min','End']);assert.ok(b.make);assert.match(b.legend,/Making25 min/);});
  await shot('focus-panel-'+theme,panelWc());await openBand();await wait(600);}
 await set('theme','light');
 const longer=await action('focus-extend',10);check('+10 min',()=>assert.equal(Math.round(longer.left/60000),30));
 const ended=await action('focus-stop');check('End gives minutes',()=>assert.ok(ended&&ended.minutes>=29));await wait(400);
 const chip=await js(`(()=>{const c=document.querySelector('.feedback-chip');return c&&!c.hidden?c.textContent:''})()`);check('done chip',()=>assert.match(chip,/^Focus done · \d+ min of making$/));
 await wait(800);check('band calm again',async()=>{});const calm=await js(`document.getElementById('spectrum').classList.contains('focusing')`);check('band no longer focusing',()=>assert.equal(calm,false));
 await openBand();await wait(2000);{const b=await box();log('panel idle',JSON.stringify(b));check('idle row offers 25/50/90',()=>assert.deepEqual(b.buttons,['25 min','50 min','90 min']));await shot('focus-idle-panel',panelWc());}await openBand();await wait(500);
 // A making space: time there counts with no timer.
 await action('space-update',{id:'personal',making:true});spectrum.presence('https://x.com/','personal','Home');check('making space flag kept',()=>assert.equal(snapshot().settings.spaces.find(s=>s.id==='personal').making,true));
 await action('space-update',{id:'personal',making:false});
 // The switch lives in the space editor, after Profile and before the footer.
 await action('space-customize',{});await wait(2200);{const wc=panelWc();const ed=wc?await wc.executeJavaScript(`(()=>{const sw=document.getElementById('space-making');const sec=sw?.closest('.space-section');return {found:!!sw,title:sec?.querySelector('h3')?.textContent,next:sec?.nextElementSibling?.className||'',checked:sw?.checked}})()`):{};log('editor',JSON.stringify(ed));
  check('making switch in the space editor',()=>{assert.ok(ed.found);assert.equal(ed.title,'Focus');assert.match(ed.next,/space-editor-foot/);});if(wc)await shot('space-editor',wc);}
 Date.now=realNow;log('done');console.log(failed?'FOCUS TEMPO FLOW FAILED':'FOCUS TEMPO FLOW PASSED');app.exit(failed?1:0);};
