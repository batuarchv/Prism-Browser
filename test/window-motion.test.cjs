const {test}=require('node:test'),assert=require('node:assert/strict');
const {spring,leave,origin,glide,settle,gliding}=require('../src/window-motion.cjs');
const fake=()=>{let at=[0,0],o=0;return {isDestroyed:()=>false,getPosition:()=>at,setPosition:(x,y)=>{at=[x,y];},getOpacity:()=>o,setOpacity:v=>{o=v;}};};
test('the spring starts at rest, ends in place and barely passes it',()=>{assert.equal(spring(0),0);assert.equal(spring(1),1);assert.ok(Math.abs(spring(.999)-1)<.006);let top=0;for(let t=0;t<1;t+=.01)top=Math.max(top,spring(t));assert.ok(top>1&&top<1.02);assert.equal(leave(1),1);});
test('a window opens from the side of the click, never far away',()=>{const b={x:100,y:100,width:400,height:300};const from=origin(b,{x:0,y:250});assert.ok(from.x<100&&from.x>=70);assert.equal(from.y,100);assert.deepEqual(origin(b,null),{x:100,y:115});assert.deepEqual(origin(b,{x:300,y:250}),{x:100,y:100});});
test('a glide ends exactly in place, and one that is caught goes on from where it is',async()=>{const w=fake();const first=glide(w,{to:{x:100,y:0},ms:400});await new Promise(r=>setTimeout(r,60));assert.ok(gliding(w));const [x]=w.getPosition();assert.ok(x>0&&x<100);
 const second=glide(w,{to:{x:0,y:0},opacity:0,ms:60});assert.equal(await first,false);assert.equal(await second,true);assert.deepEqual(w.getPosition(),[0,0]);assert.equal(w.getOpacity(),0);assert.equal(gliding(w),false);
 const third=glide(w,{to:{x:50,y:0},ms:200});settle(w);assert.equal(await third,false);});
