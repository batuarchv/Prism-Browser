const test=require('node:test');const assert=require('node:assert/strict');
const {createFocus,parseAsk,normalize}=require('../src/focus.cjs');
const {createSpectrum}=require('../src/spectrum.cjs');
function clock(start=new Date(2026,11,25,10,0).getTime()){let t=start;const timers=[];return {now:()=>t,advance(ms){t+=ms;for(const x of timers.filter(x=>!x.done&&x.at<=t)){x.done=true;x.fn();}},setTimer:(fn,ms)=>{const x={fn,at:t+ms,done:false};timers.push(x);return x;},clearTimer:x=>{if(x)x.done=true;}};}

test('Beam asks: focus, minutes, hours, Turkish',()=>{
 assert.deepEqual(parseAsk('focus'),{minutes:null});assert.deepEqual(parseAsk('Focus 25'),{minutes:25});assert.deepEqual(parseAsk('odak 50 dk'),{minutes:50});
 assert.deepEqual(parseAsk('focus 1.5 h'),{minutes:90});assert.deepEqual(parseAsk('focus 2'),{minutes:120});assert.deepEqual(parseAsk('odak 1 saat'),{minutes:60});
 assert.deepEqual(parseAsk('focus 1000'),{minutes:240});assert.equal(parseAsk('focused reading'),null);assert.equal(parseAsk('hocus'),null);});

test('a session runs, can be extended, and says how long it lasted when it ends',()=>{const c=clock();let ended=null,changes=0;
 const f=createFocus({now:c.now,setTimer:c.setTimer,clearTimer:c.clearTimer,onEnd:x=>{ended=x;},onChange:()=>changes++});
 f.start(25,{host:'www.figma.com',space:'work'});assert.equal(f.snapshot().left,25*60000);assert.equal(f.snapshot().host,'figma.com');
 c.advance(20*60000);f.extend(10);assert.equal(f.snapshot().left,15*60000);
 c.advance(15*60000);assert.equal(f.active(),false);assert.deepEqual(ended,{minutes:35,host:'figma.com'});assert.ok(changes>=3);});

test('stopping early gives the minutes so far; a saved session survives a restart only while it runs',()=>{const c=clock();let saved=null;
 const f=createFocus({now:c.now,save:x=>{saved=x;},setTimer:c.setTimer,clearTimer:c.clearTimer});f.start(50);c.advance(12*60000);
 const again=createFocus({now:c.now,load:()=>saved,setTimer:c.setTimer,clearTimer:c.clearTimer});assert.equal(again.snapshot().left,38*60000);
 assert.deepEqual(f.stop(),{minutes:12});assert.equal(saved,null);
 assert.equal(normalize({from:1,until:2},10),null);assert.equal(normalize({from:0,until:999999999999},5),null);});

test('making: the starting site always, distractions never, a making space without a timer',()=>{const c=clock();const f=createFocus({now:c.now,setTimer:c.setTimer,clearTimer:c.clearTimer});
 assert.equal(f.making('figma.com'),false);assert.equal(f.making('youtube.com',{spaceMaking:true}),true);
 f.start(50,{host:'youtube.com'});assert.equal(f.making('figma.com'),true);assert.equal(f.making('youtube.com'),true);assert.equal(f.making('x.com'),false);assert.equal(f.distraction('instagram.com'),true);assert.equal(f.making('some-sketch-tool.app'),true);});

test('Spectrum splits making from browsing in the day, its record and the week',()=>{const c=clock();const f=createFocus({now:c.now,setTimer:c.setTimer,clearTimer:c.clearTimer});let saved=null;
 const sp=createSpectrum({now:c.now,save:x=>{saved=x;},making:(host,space)=>f.making(host,{spaceMaking:space==='studio'})});
 sp.presence('https://www.figma.com/file/1','work','Poster');c.advance(10*60000);
 f.start(30,{host:'figma.com',space:'work'});sp.recheck();c.advance(20*60000);
 sp.presence('https://x.com/home','work','X');c.advance(5*60000);
 sp.presence('https://www.figma.com/file/1','work','Poster');c.advance(5*60000);
 c.advance(1000);sp.recheck();// focus ended at 30 min
 sp.presence('https://example.com/','studio','Notes');c.advance(4*60000);
 const v=sp.view({usual:false});
 assert.equal(Math.round(v.glance.making/60000),29);assert.equal(Math.round(v.glance.browsing/60000),15);
 assert.ok(v.segments.some(s=>s.making)&&v.segments.some(s=>!s.making));assert.equal(v.week.at(-1).making,29);
 sp.flush();c.advance(24*3600000);sp.presence('https://figma.com/','work','');const next=sp.view({usual:false});
 assert.equal(next.week.at(-2).making,29);sp.flush();assert.equal(saved.history.at(-1).by[''].making,29);});

test('a space can be a making space; older spaces save unchanged',()=>{const {normalizeSpaces,updateSpace,addSpace}=require('../src/spaces.cjs');
 const list=normalizeSpaces([{id:'personal',name:'Personal',icon:'person',color:''}]);assert.equal('making' in list[0],false);
 const on=updateSpace(list,'personal',{making:true});assert.equal(on[0].making,true);assert.equal('making' in updateSpace(on,'personal',{making:false})[0],false);
 assert.equal(addSpace(list,{name:'Studio',making:true},()=>'abcdefgh').space.making,true);assert.equal(normalizeSpaces([{id:'s-1',name:'A',making:'yes'}])[0].making,undefined);});
