// The first launch's stage (src/welcome-stage.js, src/welcome-stage.cjs): its timeline, where it may look for the
// wallpaper, and how a place on the screen becomes a place in its window.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {TIME,arrive,landing,endYaw,path:arc,startBox}=require('../src/welcome-stage.js');
const {createWelcomeStage,wallpaperAllowed,toStage,validTarget}=require('../src/welcome-stage.cjs');
const live=require('../src/prism-live.js');
const near=(a,b,e=1e-9)=>Math.abs(a-b)<=e;

test('the arrival starts from nothing and ends with the colours fully open',()=>{const a=arrive(0);assert.equal(a.veil,0);assert.equal(a.show,0);assert.equal(a.head,0);assert.equal(a.burst,0);assert.equal(a.flash,0);
 const b=arrive(TIME.ready);assert.equal(b.veil,1);assert.equal(b.show,1);assert.equal(b.head,1);assert.equal(b.cross,1);assert.ok(b.burst>.97);assert.ok(near(b.grow,1,1e-6));
 assert.ok(near(TIME.hit,TIME.beam+TIME.travel));assert.ok(near(TIME.ready,TIME.hit+TIME.hold));assert.ok(TIME.hold>=1.4,'the spectrum gets its moment');});
test('nothing in the arrival goes backwards, and the light never comes before the glass',()=>{let last=arrive(0);for(let t=0;t<=6;t+=1/60){const a=arrive(t);
  for(const k of ['veil','show','grow','head','cross','burst'])assert.ok(a[k]>=last[k]-1e-12&&a[k]>=0&&a[k]<=1,k+' at '+t.toFixed(2));
  if(a.head>0)assert.ok(a.show>.9,'glass before the ray at '+t.toFixed(2));if(a.burst>0)assert.equal(a.head,1);last=a;}
 assert.ok(arrive(TIME.hit+.01).flash>.9&&arrive(TIME.hit+1).flash<.01);});
test('the glass turns into its pose, then keeps turning slowly and never jumps',()=>{assert.ok(near(arrive(TIME.glass).yaw,-.7,1e-9));let last=arrive(0).yaw;for(let t=1/60;t<=12;t+=1/60){const y=arrive(t).yaw;assert.ok(y>=last-1e-9&&y-last<.03,'at '+t.toFixed(2));last=y;}
 const rate=(arrive(11).yaw-arrive(10).yaw);assert.ok(near(rate,TIME.drift,.01),'settles to the slow drift');});
test('the last turn is calm: it starts and stops softly, never goes back and stays under a whole turn',()=>{let last=0,peak=0;for(let k=1;k<=200;k++){const a=landing(k/200).turn;assert.ok(a>=last-1e-12&&a<=1+1e-12);peak=Math.max(peak,(a-last)*200);last=a;}
 assert.ok(landing(.05).turn<.01&&landing(.97).turn>.985,'soft at both ends');assert.ok(peak<2.6,'no rush in the middle, '+peak);
 for(let yaw=0;yaw<7;yaw+=.1){const turn=endYaw(yaw,.25)-yaw;assert.ok(turn>=Math.PI/2-1e-9&&turn<=Math.PI+1e-9,'a quarter to a half turn');}});
test('the landing ends as the small logo: in place, studio glass, small light, no veil',()=>{const a=landing(0),b=landing(1);
 assert.deepEqual([a.move,a.turn,a.veil,a.big,a.clear,a.small],[0,0,1,1,1,0]);assert.deepEqual([b.move,b.veil,b.big,b.clear,b.small],[1,0,0,0,1]);assert.ok(near(b.turn,1,1e-12));
 assert.equal(landing(.7).veil,0,'the veil is gone by 70 %');assert.equal(landing(.42).clear,1,'clear until the window is up');assert.ok(landing(TIME.reveal).veil>.3,'the window fades in under a veil that is still leaving');
 let last=a;for(let s=0;s<=1;s+=.005){const f=landing(s);assert.ok(f.move>=last.move-1e-12&&f.veil<=last.veil+1e-12&&f.clear<=last.clear+1e-12&&f.small>=last.small-1e-12&&f.big<=last.big+1e-12);last=f;}});
test('the spin ends on a quarter turn, at least the asked turns on',()=>{const q=Math.PI/2;for(const yaw of [0,.3,1.1,q,5.9,-.7])for(const turns of [.5,2.5]){const end=endYaw(yaw,turns),k=end/q;
   assert.ok(near(k,Math.round(k),1e-9),'a quarter');assert.ok(end>=yaw+turns*2*Math.PI-1e-9&&end<yaw+turns*2*Math.PI+q+1e-9);}
 assert.ok(near(endYaw(0,2.5),5*Math.PI));
 // …and a quarter turn is the same picture, so ending there is ending at rest.
 const same=p=>p,o=live.outline(0,same),p=live.outline(endYaw(.4,2.5),same);assert.ok(o.every(a=>p.some(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)));});
test('the way to the window starts and ends exactly, bows a little and shrinks evenly',()=>{const from={x:720,y:423,box:600},to={x:720,y:310,box:120};
 assert.deepEqual(arc(from,to,0),from);const end=arc(from,to,1);assert.ok(near(end.x,to.x,1e-9)&&near(end.y,to.y,1e-9)&&near(end.box,to.box,1e-9));
 const mid=arc(from,to,.5);assert.ok(near(mid.box,Math.sqrt(600*120),1e-9),'half way is the geometric mean');assert.ok(Math.abs(mid.x-720)<=.08*113+1e-9&&Math.abs(mid.x-720)>1,'a bow, a small one');});
test('the glass starts in the middle, about two fifths of the screen high, and never huge',()=>{const span=.797-.203; // the pyramid's share of the logo's image box (prism-live.js, FRAMES.large)
 const a=startBox(1440,900,span);assert.equal(a.x,720);assert.ok(near(a.y,423));assert.ok(near(a.box*span,360));assert.ok(near(startBox(3840,2160,span).box*span,440),'capped');assert.ok(near(startBox(900,1400,span).box*span,270),'narrow screens go by width');});

test('the wallpaper is read only from the system’s own places and the Pictures folder',()=>{const home='/Users/sam',ok=f=>wallpaperAllowed(f,home);
 for(const f of ['/System/Library/Desktop Pictures/Sequoia.heic','/System/Library/CoreServices/DefaultDesktop.heic','/Library/Desktop Pictures/Solid Colors/Teal.png',
   '/Users/sam/Library/Application Support/com.apple.mobileAssetDesktop/Sonoma Horizon.mov.jpg','/Library/Application Support/com.apple.idleassetsd/snapshots/asset-4.jpg','/Users/sam/Pictures/walls/hills.JPG'])assert.equal(ok(f),true,f);
 for(const f of ['/Users/sam/Desktop/secret.png','/Users/sam/Documents/scan.jpg','/Users/sam/Downloads/photo.jpg','/Users/sam/Library/Mobile Documents/com~apple~CloudDocs/wall.png','/Volumes/Backup/wall.png',
   '/Users/sam/Pictures/Photos Library.photoslibrary/originals/A/A1.heic','/Users/sam/Pictures/../Documents/scan.jpg','/Users/sam/Pictures/notes.txt','/Users/sam/Pictures/','/Users/sam/Pictures',
   '/Users/other/Pictures/wall.png','/Users/sam/PicturesX/wall.png','/System/Library/../../Users/sam/Desktop/a.png','Pictures/wall.png','/etc/passwd','/Users/sam/Pictures/a.png\0.txt','',null,undefined,42])assert.equal(ok(f),false,String(f));});
test('a place on the screen becomes a place in the stage’s own window',()=>{assert.deepEqual(toStage({x:660,y:250,size:120},{x:0,y:0,width:1440,height:900}),{x:660,y:250,size:120});
 assert.deepEqual(toStage({x:-1260,y:330.5,size:120},{x:-1920,y:-180,width:1920,height:1080}),{x:660,y:510.5,size:120});
 assert.ok(validTarget({x:0,y:-40,size:120}));for(const t of [null,{},{x:1,y:2},{x:1,y:2,size:8},{x:1,y:2,size:4000},{x:NaN,y:2,size:120},{x:'1',y:2,size:120}])assert.equal(validTarget(t),false);});

test('without a stage the setup window is told at once, and nothing throws',async()=>{const calls=[],fake={BrowserWindow:function(){throw new Error('no window');},screen:{getCursorScreenPoint:()=>({x:0,y:0}),getDisplayNearestPoint:()=>({bounds:{x:0,y:0,width:1440,height:900}}),getPrimaryDisplay:()=>({bounds:{x:0,y:0,width:1440,height:900}})},
  nativeTheme:{shouldUseDarkColors:false},ipcMain:{on(){},removeListener(){},off(){}},app:{},settings:()=>({reduceMotion:true})};
 const stage=createWelcomeStage(fake);assert.equal(stage.supported(),false,'Reduce Motion means no stage');
 {const was=process.env.PRISM_TEST_STAGE;process.env.PRISM_TEST_STAGE='1';assert.equal(createWelcomeStage({...fake,settings:()=>({reduceTransparency:true})}).supported(),true,'Reduce Transparency keeps it');if(was===undefined)delete process.env.PRISM_TEST_STAGE;else process.env.PRISM_TEST_STAGE=was;}
assert.equal(await stage.open(),false);assert.equal(stage.active(),false);
 assert.equal(await stage.land({x:1,y:2,size:120},{onReveal:ms=>calls.push(ms)}),false);assert.deepEqual(calls,[0]);stage.close();stage.close();});

test('the stage is built from the logo’s own shader, and its pages keep Prism’s rules',()=>{const src=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
 // The page-side API is only there in a page; the file must still hand the parts out, and the stage must use them.
 const logo=src('prism-live.js'),stage=src('welcome-stage.js');assert.match(logo,/glsl:\{VERT,HEAD,room,CORE,HUE,BEAM,MAIN\}/);assert.match(logo,/const FRAG=HEAD\+room\('room'\)\+CORE\+HUE\+BEAM\+MAIN;/);
 for(const part of ['S.HEAD','S.CORE','S.HUE','S.BEAM',"S.room('studio')"])assert.ok(stage.includes(part),part);
 const html=src('welcome-stage.html');assert.match(html,/default-src 'self'; script-src 'self'; style-src 'self'/);assert.doesNotMatch(html,/<script(?![^>]*\bsrc=)/);assert.doesNotMatch(html,/\sstyle=/);
 const main=src('welcome-stage.cjs');assert.doesNotMatch(main,/desktopCapturer|getDisplayMedia|screen-recording/i,'never the screen itself');assert.match(main,/sandbox:true/);assert.match(main,/contextIsolation:true/);});
