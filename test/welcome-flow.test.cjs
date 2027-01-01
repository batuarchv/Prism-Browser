// The first launch's window work (src/welcome-flow.cjs): the small centred setup window, the hand-over from the stage and
// the growth into the browser, with a stand-in stage and window.
const test=require('node:test'),assert=require('node:assert/strict');
const {createWelcome,pickLanguage,compactFrame,grownFrame,validRect,SIZE}=require('../src/welcome-flow.cjs');
const area={x:0,y:25,width:1440,height:875};const tick=()=>new Promise(r=>setImmediate(r));
function fakeWindow(bounds){const calls=[];let b={...bounds},opacity=1,resizable=true;
 return {calls,isDestroyed:()=>false,show(){calls.push('show');},focus(){calls.push('focus');},setOpacity(v){opacity=v;},getOpacity:()=>opacity,setResizable(v){resizable=v;},isResizable:()=>resizable,setMaximizable(){},setFullScreenable(){},
  getContentBounds:()=>({...b}),getBounds:()=>({...b}),setBounds(next,animate){b={...next};calls.push(['bounds',next,animate]);}};}
function fakeStage({supported=true,land=true}={}){const seen=[];return {seen,supported:()=>supported,open:async()=>{seen.push('open');return true;},display:()=>({workArea:area}),active:()=>true,
 land:async(rect,{onReveal})=>{seen.push(['land',rect]);onReveal(0);return land;},close(){seen.push('close');},hurry(){seen.push('hurry');}};}
const screen={getCursorScreenPoint:()=>({x:10,y:10}),getDisplayNearestPoint:()=>({workArea:area}),getPrimaryDisplay:()=>({workArea:area}),getDisplayMatching:()=>({workArea:area})};
const make=(stage,first=true,landed=()=>{})=>createWelcome({screen,settings:()=>({}),accent:()=>'#4f7cff',dark:()=>false,first:()=>first,landed,stageFactory:()=>stage});

test('the setup window is small, centred and never larger than the screen',()=>{
 const f=compactFrame(area);assert.deepEqual({width:f.width,height:f.height},SIZE);assert.equal(f.x,(1440-880)/2);assert.ok(f.y>25&&f.y+f.height<900);assert.ok(f.y-25<900-(f.y+f.height),'a little above the middle');
 assert.deepEqual(compactFrame({x:0,y:0,width:800,height:500}),{x:0,y:0,width:800,height:500});});
test('the grown window keeps a saved place that fits and is centred otherwise',()=>{
 assert.deepEqual(grownFrame({x:100,y:60,width:1200,height:800},area),{x:100,y:60,width:1200,height:800});
 assert.deepEqual(grownFrame({width:1200,height:800},area),{x:120,y:63,width:1200,height:800});
 const big=grownFrame({x:-50,y:0,width:3000,height:2000},area);assert.deepEqual(big,{x:0,y:25,width:1440,height:875});});
test('a first launch speaks the first of the computer’s languages that Prism has',()=>{const has=['en','tr','es','pt','fr','uk'];
 assert.equal(pickLanguage(['tr-TR','en-US'],has),'tr');assert.equal(pickLanguage(['de-DE','pt-BR','en'],has),'pt');assert.equal(pickLanguage(['uk_UA'],has),'uk');assert.equal(pickLanguage(['ja-JP'],has),'en');assert.equal(pickLanguage(undefined,has),'en');});
test('only a sane logo box is accepted from the page',()=>{
 assert.equal(validRect({x:380,y:120,size:120}),true);for(const bad of [null,{},{x:1,y:1,size:4},{x:1,y:1,size:5000},{x:NaN,y:1,size:100},{x:-500,y:1,size:100},{x:'1',y:1,size:100}])assert.equal(validRect(bad),false,JSON.stringify(bad));});
test('after setup has been done once nothing changes: the usual frame and a plain show',()=>{
 const stage=fakeStage(),flow=make(stage,false),win=fakeWindow({x:0,y:25,width:1200,height:800});assert.equal(flow.start(),false);assert.equal(flow.frame(),null);flow.attach(win);flow.show(win);
 assert.equal(win.isResizable(),true);assert.equal(win.getOpacity(),1);assert.deepEqual(flow.state(),{compact:false,stage:'none'});assert.deepEqual(stage.seen,[]);assert.equal(flow.finish({width:1,height:1}),false);});
test('the page is told how much of the growth goes to the left and to the top',()=>{let usual={x:180,y:140,width:1240,height:700};const flow=createWelcome({screen,settings:()=>({}),accent:()=>'#4f7cff',dark:()=>false,first:()=>true,landed(){},usual:()=>usual,stageFactory:()=>fakeStage({supported:false})});
 assert.equal(flow.growth(),null,'not before there is a window');flow.start();const frame=flow.frame();flow.attach(fakeWindow(frame));const g=flow.growth();
 assert.ok(Math.abs(frame.x-g.left*(1240-frame.width)-180)<1e-6&&Math.abs(frame.y-g.top*(700-frame.height)-140)<1e-6,JSON.stringify(g));
 usual={...frame};assert.deepEqual(flow.growth(),{left:.5,top:.5},'a window that does not grow has no side');flow.finish({width:1200,height:800});assert.equal(flow.growth(),null,'and nothing is left to say once it has grown');});
test('a first launch waits clear for the stage, lands the logo where the page says, then grows',async()=>{
 const stage=fakeStage();let landed=0;const flow=make(stage,true,()=>landed++);assert.equal(flow.start(),true);await tick();assert.deepEqual(stage.seen,['open']);
 const frame=flow.frame();assert.deepEqual(frame,compactFrame(area));const win=fakeWindow(frame);assert.equal(flow.holding(),true,'the app stays open while only the stage shows');flow.attach(win);assert.equal(win.isResizable(),false);
 flow.show(win);assert.equal(win.getOpacity(),0);assert.deepEqual(flow.state(),{compact:true,stage:'pending'});
 assert.deepEqual(await flow.ready({x:380,y:120,size:120}),{stage:'landed'});assert.deepEqual(stage.seen[1],['land',{x:frame.x+380,y:frame.y+120,size:120,dark:false}]);
 assert.equal(win.getOpacity(),1);assert.equal(landed,1);assert.ok(win.calls.includes('focus'));assert.ok(!stage.seen.includes('close'),'a landed stage closes itself');
 assert.deepEqual(await flow.ready({x:1,y:1,size:100}),{stage:'landed'});assert.equal(stage.seen.filter(x=>x[0]==='land').length,1,'one landing only');
 assert.equal(flow.finish({x:100,y:60,width:1200,height:800}),true);assert.equal(win.isResizable(),true);assert.deepEqual(win.calls.at(-1),['bounds',{x:100,y:60,width:1200,height:800},false]);assert.equal(flow.state().compact,false);assert.equal(flow.finish({}),false);});
test('the page leads the growth: the window is never further than it was asked to be',t=>{t.mock.timers.enable({apis:['setTimeout']});const usual={x:100,y:60,width:1200,height:800};
 const grown=()=>{const flow=make(fakeStage({supported:false}));flow.start();const from=flow.frame(),win=fakeWindow(from);flow.attach(win);const size=()=>win.calls.filter(c=>c[0]==='bounds');assert.equal(flow.grow(.5),false,'not before setup is over');flow.finish(usual,{held:true});return {flow,from,win,size};};
 {const {flow,from,win,size}=grown();assert.equal(size().length,0,'nothing moves by itself');t.mock.timers.tick(2900);assert.equal(size().length,0);
  let last=from;for(let p=.05;p<1;p+=.05){assert.equal(flow.grow(p),true);const b=win.getBounds();assert.ok(b.width>=last.width&&b.height>=last.height&&b.x<=last.x);last=b;
   // What stands still on the screen stays within half a point of where it was.
   const left=(from.x-usual.x)/(usual.width-from.width);assert.ok(Math.abs(b.x+(b.width-from.width)*left-from.x)<=.5);assert.equal(win.calls.at(-1)[2],false,'never animated by the system');}
  assert.equal(flow.grow(1),true);assert.deepEqual(win.getBounds(),usual);const n=size().length;assert.equal(flow.grow(.3),false,'and not back');t.mock.timers.tick(9000);assert.equal(size().length,n);}
 {const {win,size}=grown();t.mock.timers.tick(3100);assert.equal(size().length,1);assert.deepEqual(win.getBounds(),usual,'a page that never asks is helped out');}});
test('a bad report or a stage that cannot land still shows the window',async()=>{
 for(const [rect,options] of [[{x:1,y:1,size:2},{}],[{x:380,y:120,size:120},{land:false}]]){const stage=fakeStage(options);let landed=0;const flow=make(stage,true,()=>landed++);flow.start();await tick();const win=fakeWindow(flow.frame());flow.attach(win);flow.show(win);
  await flow.ready(rect);assert.equal(win.getOpacity(),1);assert.equal(flow.state().stage,'landed');assert.equal(landed,1);assert.ok(stage.seen.includes('close'));}});
test('without a stage the small window simply shows',()=>{
 const stage=fakeStage({supported:false}),flow=make(stage),win=fakeWindow(compactFrame(area));assert.equal(flow.start(),true);flow.attach(win);flow.show(win);
 assert.equal(win.getOpacity(),1);assert.deepEqual(flow.state(),{compact:true,stage:'none'});assert.deepEqual(stage.seen,[]);assert.equal(flow.holding(),false);});
test('finishing while the stage still plays shows the window first',async()=>{
 const stage=fakeStage(),flow=make(stage);flow.start();await tick();const win=fakeWindow(flow.frame());flow.attach(win);flow.show(win);flow.skip();assert.ok(stage.seen.includes('hurry'));
 assert.equal(flow.finish({width:1200,height:800}),true);assert.equal(win.getOpacity(),1);assert.equal(flow.state().stage,'landed');});
