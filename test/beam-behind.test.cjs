// What lies behind Beam (src/beam-behind.cjs) and what Beam does with it (src/command-bar.cjs): the page where Beam
// will lie is reduced to its darkest and lightest part, small things do not count, a page seen before opens with its
// wash at once (and is only looked at again after Beam has drawn), a new page is waited for only a moment, and Beam
// looks again while it is open.
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const B=require('../src/beam-behind.cjs'),G=require('../src/beam-glass.cjs');
const {createCommandBar,FIELD}=require('../src/command-bar.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// A picture of one colour, with boxes of other colours on it: [x,y,w,h,[r,g,b,a]] in pixels.
function picture(width,height,base,boxes=[]){const b=Buffer.alloc(width*height*4);const put=(x,y,[r,g,bl,a=255])=>{const i=(y*width+x)*4;b[i]=bl;b[i+1]=g;b[i+2]=r;b[i+3]=a;};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)put(x,y,base);for(const [bx,by,bw,bh,c] of boxes)for(let y=by;y<by+bh;y++)for(let x=bx;x<bx+bw;x++)put(x,y,c);return b;}
const AREA={x:300,y:200,width:640,height:446};
function seen(bitmap,width,height,part=AREA,grid=null){grid=grid||new Float32Array(B.COLS*B.ROWS).fill(NaN);B.paint(grid,AREA,part,bitmap,width,height);return {grid,out:B.extremes(grid)};}
test('a grey is as bright as its colour: white 255, black 0, and green brighter than red brighter than blue',()=>{
 assert.equal(Math.round(B.grey(255,255,255)),255);assert.equal(Math.round(B.grey(0,0,0)),0);assert.equal(Math.round(B.grey(128,128,128)),128);
 const r=B.grey(255,0,0),g=B.grey(0,255,0),b=B.grey(0,0,255);assert.ok(g>r&&r>b,`${g} ${r} ${b}`);});
test('a plain page is one grey, at one pixel a point and at two',()=>{
 for(const scale of [1,2]){const w=640*scale,h=446*scale;assert.deepEqual(seen(picture(w,h,[255,255,255]),w,h).out,{lo:255,hi:255,known:1});
  const dark=seen(picture(w,h,[15,15,15]),w,h).out;assert.equal(dark.lo,15);assert.equal(dark.hi,15);}});
test('a small light thing on a dark page does not count, a large one does',()=>{const w=640,h=446;
 const logo=seen(picture(w,h,[15,15,15],[[300,200,24,24,[255,255,255]]]),w,h).out;assert.ok(logo.hi<50,'a 24 point logo: '+logo.hi);
 const photo=seen(picture(w,h,[15,15,15],[[200,120,240,200,[250,250,250]]]),w,h).out;assert.ok(photo.hi>240,'a large photo: '+photo.hi);assert.equal(photo.lo,15);
 // So dark glass over the first gets no wash and over the second as much as over a white page.
 assert.equal(G.wash('dark','regular',logo),0);assert.ok(G.wash('dark','regular',photo)>0);assert.equal(G.wash('dark','regular',photo),G.wash('dark','regular',{lo:255,hi:255}));});
test('colours are read by how bright they are: the channels are blue, green, red',()=>{const w=64,h=44;
 const red=seen(picture(w,h,[255,0,0]),w,h).out.hi,blue=seen(picture(w,h,[0,0,255]),w,h).out.hi;assert.ok(red>blue+40,`${red} ${blue}`);});
test('a view that covers part of Beam paints only its part, over what lay under it',()=>{
 // The window's own page: white where it is painted (the right half), see-through on the left (the sidebar's glass).
 const base=picture(640,446,[255,255,255],[[0,0,320,446,[0,0,0,0]]]);let {grid,out}=seen(base,640,446);assert.equal(out.known,.5);assert.equal(out.lo,255);
 // A dark page view over the right three quarters.
 const part={x:AREA.x+160,y:AREA.y,width:480,height:446};out=seen(picture(480,446,[20,20,20]),480,446,part,grid).out;assert.equal(out.known,.75);assert.equal(out.hi,20);assert.equal(out.lo,20);});
test('too little seen is nothing seen',()=>{const part={x:AREA.x,y:AREA.y,width:120,height:446};assert.equal(seen(picture(120,446,[200,200,200]),120,446,part).out,null);
 assert.equal(B.extremes(new Float32Array(B.COLS*B.ROWS).fill(NaN)),null);});
test('cross: the shared part of two rectangles',()=>{assert.deepEqual(B.cross({x:0,y:0,width:100,height:100},{x:50,y:60,width:100,height:100}),{x:50,y:60,width:50,height:40});assert.equal(B.cross({x:0,y:0,width:10,height:10},{x:10,y:0,width:10,height:10}),null);});
test('pixels: the size of a capture is found on a Retina screen too',()=>{const bitmap=picture(1280,892,[1,2,3]);
 const image={isEmpty:()=>false,getSize:()=>({width:640,height:446}),getScaleFactors:()=>[2],toBitmap:()=>bitmap};const p=B.pixels(image);assert.equal(p.width,1280);assert.equal(p.height,892);
 assert.equal(B.pixels({isEmpty:()=>true}),null);assert.equal(B.pixels(null),null);});

// ---- The window: a Prism window with page views, as beam-behind asks Electron for them.
function fakeWindow({views=[],base=[0,0,0,0],delay=0}){const shots=[];
 const image=(rect,colour)=>({isEmpty:()=>false,getSize:()=>({width:rect.width,height:rect.height}),getScaleFactors:()=>[1],toBitmap:()=>picture(rect.width,rect.height,colour)});
 const contents=(id,colour)=>({id,isDestroyed:()=>false,capturePage:async rect=>{shots.push({id,rect});if(delay)await wait(delay);const c=typeof colour==='function'?colour():colour;if(c===null)throw Error('no surface');return image(rect,c);}});
 const win={isDestroyed:()=>false,getContentBounds:()=>({x:100,y:50,width:1240,height:820}),webContents:contents('window',base),
  contentView:{children:views.map((v,i)=>({webContents:contents(i+1,v.colour),getBounds:()=>v.bounds,getVisible:()=>v.visible!==false}))}};
 return {win,shots};}
const PAGE={x:260,y:50,width:970,height:760},BEAM={x:400,y:240,width:640,height:446};
test('the page under Beam is photographed only where Beam lies, and remembered for the next opening',async()=>{
 const {win,shots}=fakeWindow({views:[{bounds:PAGE,colour:[255,255,255]},{bounds:PAGE,colour:[0,0,0],visible:false}]}),behind=B.createBehind({window:()=>win});
 let s=behind.see(BEAM);assert.equal(s.now,null);assert.equal(shots.length,0,'nothing is photographed until it is asked for');assert.deepEqual(await s.look(),{lo:255,hi:255,known:1});assert.equal(s.look(),s.look(),'one look, however often it is asked');
 assert.equal(shots.length,1,'one view covers Beam: no picture of the window itself, none of the hidden view');assert.deepEqual(shots[0].rect,{x:300-260,y:190-50,width:640,height:446});
 s=behind.see(BEAM);assert.deepEqual(s.now,{lo:255,hi:255,known:1});assert.equal(shots.length,1);});
test('the start page: no view under Beam, so the window\'s own page is read',async()=>{const {win,shots}=fakeWindow({base:[246,246,248,255]}),behind=B.createBehind({window:()=>win});
 const out=await behind.see(BEAM).look();assert.equal(shots[0].id,'window');assert.ok(out.lo>240);});
test('a split: each page is read where Beam covers it',async()=>{const left={x:260,y:50,width:480,height:760},right={x:746,y:50,width:484,height:760};
 const {win,shots}=fakeWindow({views:[{bounds:left,colour:[10,10,10]},{bounds:right,colour:[250,250,250]}]}),behind=B.createBehind({window:()=>win});
 const out=await behind.see(BEAM).look();assert.equal(out.lo,10);assert.equal(out.hi,250);assert.ok(shots.length>=2);});
test('a page that cannot be photographed is nothing seen, and nothing is remembered',async()=>{const {win}=fakeWindow({views:[{bounds:PAGE,colour:null}]}),behind=B.createBehind({window:()=>win});
 assert.equal(await behind.see(BEAM).look(),null);assert.equal(behind.see(BEAM).now,null);
 assert.deepEqual(B.createBehind({window:()=>null}).see(BEAM).now,null);});

// ---- Beam itself.
function beam({behind,glass='Native Liquid Glass'}){const made=[],sent=[];let registered=null;
 class FakeWindow extends EventEmitter{constructor(o){super();this.b={x:o.x,y:o.y,width:o.width,height:o.height};this.webContents=new EventEmitter();this.webContents.isDestroyed=()=>false;this.webContents.focus=()=>{};made.push(this);}
  loadFile(){return Promise.resolve();}isDestroyed(){return false;}setBounds(b){this.b={...b};}getBounds(){return {...this.b};}show(){this.shown=Date.now();}focus(){}hide(){}isFocused(){return true;}destroy(){}}
 const parent=new EventEmitter();parent.isDestroyed=()=>false;parent.getContentBounds=()=>({x:100,y:50,width:1200,height:900});
 const bar=createCommandBar({BrowserWindow:FakeWindow,parent:()=>parent,surfaces:{preload:'',page:x=>x,register:(wc,h)=>{registered=h;},send:(wc,m)=>sent.push(m)},entries:()=>[],run:()=>{},look:()=>({dark:true}),glass:()=>glass,behind});
 return {bar,made,sent,parent};}
test('the page light travels with the wash: what is behind Beam may answer {wash, light}',async()=>{let value={wash:.2,light:.5};
 const {bar,sent}=beam({behind:()=>({now:value,look:()=>Promise.resolve(value)})});await bar.open();const first=sent.find(m=>m.type==='open');assert.equal(first.wash,.2);assert.equal(first.light,.5);
 value={wash:.2,light:.1};await wait(220);const told=sent.filter(m=>m.type==='wash').at(-1);assert.deepEqual({wash:told.wash,light:told.light},{wash:.2,light:.1},'less room for the page light is told, with the wash as it was');bar.hide();});
test('Beam opens with the wash of what is behind it, asked for where Beam lies at its fullest',async()=>{const asked=[];let looks=0;
 const {bar,sent}=beam({behind:rect=>{asked.push(rect);return {now:.12,look:()=>{looks++;return Promise.resolve(.12);}};}});await bar.open();
 assert.deepEqual(asked[0],{x:100+(1200-640)/2,y:50+Math.round((900-(FIELD+390))/2),width:640,height:FIELD+390});
 const open=sent.find(m=>m.type==='open');assert.equal(open.wash,.12);assert.equal(open.glass,true);assert.equal(looks,0,'a page seen before is not looked at while Beam opens');
 await wait(220);assert.equal(looks,1,'but once Beam has drawn');assert.equal(sent.filter(m=>m.type==='wash').length,0,'nothing changed: nothing more is sent');bar.hide();});
test('a page not seen before: Beam waits a moment for it, and opens with the full wash if that takes longer',async()=>{
 let {bar,sent}=beam({behind:()=>({now:null,look:()=>wait(5).then(()=>0)})});await bar.open();assert.equal(sent.find(m=>m.type==='open').wash,0,'came in time');bar.hide();
 ({bar,sent}=beam({behind:()=>{const slow=wait(120).then(()=>.3);return {now:null,look:()=>slow};}}));const t=Date.now();await bar.open();assert.ok(Date.now()-t<90,'Beam did not wait for a slow page');
 assert.equal(sent.find(m=>m.type==='open').wash,null);await wait(160);assert.deepEqual(sent.filter(m=>m.type==='wash'),[{type:'wash',wash:.3,light:null}]);bar.hide();});
test('Beam looks again while it is open and after the window moved, and stops when it closes',async()=>{let n=0,value=0;
 const {bar,sent,parent}=beam({behind:()=>{n++;return {now:value,look:()=>Promise.resolve(value)};}});await bar.open();assert.equal(n,1);
 value=.4;parent.emit('move');await wait(260);assert.ok(n>=2,'looked again after the move');assert.deepEqual(sent.filter(m=>m.type==='wash').at(-1),{type:'wash',wash:.4,light:null});
 bar.hide();const after=n;await wait(1100);assert.equal(n,after,'closed Beam does not look');});
test('without glass, or with nothing to ask, Beam asks nothing and says nothing about a wash',async()=>{let n=0;
 let {bar,sent}=beam({glass:'none',behind:()=>{n++;return {now:0,look:()=>Promise.resolve(0)};}});await bar.open();assert.equal(n,0);assert.equal(sent.find(m=>m.type==='open').wash,null);bar.hide();
 ({bar,sent}=beam({behind:()=>null}));await bar.open();assert.equal(sent.find(m=>m.type==='open').wash,null);bar.hide();});
