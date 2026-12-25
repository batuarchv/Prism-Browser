// 0.70 design tools: colour maths, palettes and .ase, the kept colours/fonts store, Send Image To helpers, Device
// Preview layout, the page scripts and the main-process wiring with stand-ins for Electron.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const C=require('../src/color-tools.cjs');

test('colours read and write as HEX, RGB and OKLCH',()=>{
 assert.deepEqual(C.formats([255,0,0]),{hex:'#FF0000',rgb:'rgb(255 0 0)',oklch:'oklch(62.8% 0.258 29.2)'});
 assert.equal(C.formats([10,132,255]).oklch,'oklch(62.4% 0.206 255.5)');
 for(const rgb of [[0,0,0],[255,255,255],[12,200,99],[250,10,180]])assert.deepEqual(C.fromOklch(C.oklch(rgb)),rgb);
 assert.deepEqual(C.parseColor('rgb(10, 132, 255)'),[10,132,255,1]);assert.deepEqual(C.parseColor('rgba(0 0 0 / 50%)'),[0,0,0,.5]);
 assert.deepEqual(C.parseColor('#0a84ff'),[10,132,255,1]);assert.deepEqual(C.parseColor('#fff8').slice(0,3),[255,255,255]);
 assert.deepEqual(C.parseColor('color(srgb 1 0.5 0)'),[255,128,0,1]);assert.deepEqual(C.parseColor('hsl(210 100% 50%)'),[0,128,255,1]);
 assert.deepEqual(C.parseColor('oklch(62.8% 0.258 29.2)').slice(0,3),[255,0,0]);assert.equal(C.parseColor('nonsense'),null);
 assert.equal(C.ink([255,255,255]),'#1d1d1f');assert.equal(C.ink([10,20,60]),'#ffffff');});

test('a palette finds the main colours, most used first, from RGBA or BGRA pixels',()=>{
 const w=120,h=80,rgba=new Uint8Array(w*h*4),bgra=new Uint8Array(w*h*4);
 for(let i=0;i<w*h;i++){const x=i%w,c=x<72?[230,40,40]:x<108?[20,60,200]:[250,250,250];rgba.set([...c,255],i*4);bgra.set([c[2],c[1],c[0],255],i*4);}
 const p=C.palette(rgba,w,h,{count:5});assert.deepEqual(p.map(c=>c.hex),['#E62828','#143CC8','#FAFAFA']);assert.ok(Math.abs(p[0].share-.6)<.02);
 assert.deepEqual(C.palette(bgra,w,h,{count:5,bgra:true}).map(c=>c.hex),p.map(c=>c.hex));
 // Nearly identical shades merge; transparent pixels don't count.
 const soft=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++)soft.set(i%2?[200,100,50,255]:[202,101,51,255],i*4);assert.equal(C.palette(soft,w,h).length,1);
 assert.deepEqual(C.palette(new Uint8Array(16),2,2),[]);});

test('page styles merge into ranked colours with their roles',()=>{
 const out=C.styleColors([{color:'rgb(28, 43, 74)',area:900,role:'background'},{color:'rgba(0, 0, 0, 0)',area:1e6,role:'background'},{color:'rgb(28, 43, 75)',area:200,role:'text'},{color:'rgb(255, 204, 0)',area:300,role:'border'}]);
 assert.deepEqual(out.map(c=>c.hex),['#1C2B4A','#FFCC00']);assert.deepEqual(out[0].roles,['background','text']);});

test('.ase files follow Adobe Swatch Exchange 1.0',()=>{
 const b=C.ase(['#FF0000',{hex:'#0A84FF',name:'Accent'}],'Studio');
 assert.equal(b.toString('ascii',0,4),'ASEF');assert.equal(b.readUInt16BE(4),1);assert.equal(b.readUInt32BE(8),4);
 let i=12;const blocks=[];while(i<b.length){const type=b.readUInt16BE(i),len=b.readUInt32BE(i+2);blocks.push({type,body:b.subarray(i+6,i+6+len)});i+=6+len;}
 assert.deepEqual(blocks.map(x=>x.type),[0xC001,0x0001,0x0001,0xC002]);
 const name=body=>{const n=body.readUInt16BE(0);let s='';for(let k=0;k<n-1;k++)s+=String.fromCharCode(body.readUInt16BE(2+k*2));return {s,end:2+n*2};};
 assert.equal(name(blocks[0].body).s,'Studio');const c=blocks[2].body,{s,end}=name(c);assert.equal(s,'Accent');assert.equal(c.toString('ascii',end,end+4),'RGB ');
 assert.ok(Math.abs(c.readFloatBE(end+8)-132/255)<1e-6);assert.equal(c.readUInt16BE(end+16),2);});

test('the design kit keeps colours, palettes and fonts without duplicates and saves them',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kit-')),file=path.join(dir,'design-kit.json');let n=0;
 const {createDesignKit}=require('../src/design-kit.cjs');const kit=createDesignKit({file,now:()=>1000+n++});
 kit.addColor({hex:'#ff0000',source:{url:'https://a.example/',title:'A'}});kit.addColor({hex:'#00FF00'});const again=kit.addColor({hex:'#FF0000'});
 assert.deepEqual(kit.snapshot().colors.map(c=>c.hex),['#FF0000','#00FF00']);assert.equal(again.source.url,'https://a.example/');
 assert.equal(kit.addColor({hex:'red'}),null);assert.equal(kit.addColor({hex:'#12345'}),null);
 kit.addColor({hex:'#000000',source:{url:'javascript:alert(1)',title:'x'}});assert.equal(kit.snapshot().colors[0].source.url,'');
 kit.addPalette({colors:['#111111',{hex:'#222222'},'bad'],from:'image'});assert.deepEqual(kit.snapshot().palettes[0].colors,['#111111','#222222']);
 const f={family:'Inter',weight:600,size:18,lineHeight:28,letterSpacing:-.2,color:'#1d1d1f',sample:'Hello',style:'normal'};kit.addFont(f);kit.addFont({...f,sample:'Again'});kit.addFont({...f,size:24});
 assert.equal(kit.snapshot().fonts.length,2);assert.equal(kit.snapshot().fonts[1].sample,'Again');assert.equal(kit.addFont({family:'  '}),null);
 const id=kit.snapshot().colors[0].id;assert.equal(kit.remove('colors',id),true);assert.equal(kit.remove('colors',id),false);assert.equal(kit.remove('nope','x'),false);
 await kit.flush();const back=createDesignKit({file});assert.deepEqual(back.snapshot().colors.map(c=>c.hex),['#FF0000','#00FF00']);assert.equal(back.snapshot().fonts.length,2);
 fs.rmSync(dir,{recursive:true,force:true});});

// A tiny binary-plist reader: enough to check the "Where from" list.
function readPlist(b){assert.equal(b.toString('ascii',0,8),'bplist00');const t=b.subarray(b.length-32),size=t[6],refSize=t[7],count=Number(t.readBigUInt64BE(8)),top=Number(t.readBigUInt64BE(16)),tableAt=Number(t.readBigUInt64BE(24));
 const offset=i=>b.readUIntBE(tableAt+i*size,size);
 const obj=i=>{let at=offset(i);const m=b[at++],type=m>>4;let n=m&15;if(n===15){const s=1<<(b[at]&15);n=b.readUIntBE(at+1,s);at+=1+s;}
  if(type===5)return b.toString('ascii',at,at+n);if(type===6)return Buffer.from(b.subarray(at,at+n*2)).swap16().toString('utf16le');
  if(type===10){const out=[];for(let k=0;k<n;k++)out.push(obj(b.readUIntBE(at+k*refSize,refSize)));return out;}throw Error('type '+type);};
 assert.ok(count>0);return obj(top);}

test('Send Image To: Where from, file names, installed apps and Blender’s start script',async()=>{
 const S=require('../src/send-to-apps.cjs');const long='https://cdn.example.com/'+'x'.repeat(300)+'.jpg';
 assert.deepEqual(readPlist(S.whereFromsPlist(['https://cdn.example.com/a.jpg','https://example.com/görsel'])),['https://cdn.example.com/a.jpg','https://example.com/görsel']);
 assert.deepEqual(readPlist(S.whereFromsPlist([long,'https://e.com/'])),[long,'https://e.com/']);
 assert.equal(S.fileName({url:'https://pbs.twimg.com/media/ABC.jpg?name=orig',page:'https://x.com/a',type:'jpeg'}),'ABC — x.com.jpg');
 assert.equal(S.fileName({name:'Sunset: over/the sea',url:'https://a.b/c',page:'https://www.unsplash.com/p'},n=>n==='Sunset over the sea — unsplash.com.png'),'Sunset over the sea — unsplash.com 2.png');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apps-')),app=(where,id)=>{fs.mkdirSync(path.join(where,'Contents'),{recursive:true});fs.writeFileSync(path.join(where,'Contents','Info.plist'),`<plist><dict><key>CFBundleIdentifier</key>\n<string>${id}</string></dict></plist>`);};
 app(path.join(dir,'Figma.app'),'com.figma.Desktop');app(path.join(dir,'Adobe Photoshop 2026','Adobe Photoshop 2026.app'),'com.adobe.Photoshop');app(path.join(dir,'Notes.app'),'com.apple.Notes');
 const found=await S.installedBundles({dirs:[dir]});assert.deepEqual([...found].sort(),['com.adobe.Photoshop','com.figma.Desktop']);
 const tools=S.createSendToApps({run:async()=>'',platform:'darwin',dirs:[dir]});await tools.refresh();assert.deepEqual(tools.available().map(a=>a.id),['figma','photoshop','procreate']);
 assert.deepEqual(S.createSendToApps({run:async()=>'',platform:'win32'}).available(),[]);
 const calls=[];const sender=S.createSendToApps({run:async(f,a)=>{calls.push([f,...a]);return '';},platform:'darwin',dirs:[dir],clipboard:{writeImage:img=>calls.push(['clip',img.ok])},nativeImage:{createFromBuffer:()=>({isEmpty:()=>false,ok:true})}});
 const png=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489','hex');
 const r1=await sender.send('photoshop',{bytes:png,type:'png',url:'https://i.example/p.png',page:'https://example.com/post',name:'Poster'},{folder:dir});
 assert.ok(fs.existsSync(r1.file));assert.equal(path.basename(r1.file),'Poster — example.com.png');
 assert.deepEqual(calls[0].slice(0,3),['xattr','-wx','com.apple.metadata:kMDItemWhereFroms']);assert.deepEqual(readPlist(Buffer.from(calls[0][3],'hex')),['https://i.example/p.png','https://example.com/post']);
 assert.deepEqual(calls[1],['open','-b','com.adobe.Photoshop',r1.file]);
 const r2=await sender.send('figma',{bytes:png,type:'png',url:'https://i.example/p.png',page:'https://example.com/post',name:'Poster'},{folder:dir});
 assert.equal(r2.message,'paste-in-figma');assert.ok(calls.some(c=>c[0]==='clip'));assert.deepEqual(calls.at(-1),['open','-b','com.figma.Desktop']);
 await sender.send('blender',{bytes:png,type:'png',url:'',page:'',name:'Ref'},{folder:dir});const b=calls.at(-1);assert.deepEqual(b.slice(0,6),['open','-n','-b','org.blenderfoundation.blender','--args','--python-expr']);
 assert.match(b[6],/bpy\.data\.images\.load\(".*Ref\.png"/);assert.match(S.blenderScript('/a/"b".png','x'),/load\("\/a\/\\"b\\"\.png"/);
 fs.rmSync(dir,{recursive:true,force:true});});

test('Device Preview lays devices side by side at one scale, centred, and turns phones',()=>{
 const D=require('../src/device-preview.cjs'),devices=D.DEVICES.map(d=>({...d}));
 const {scale,frames}=D.layout(devices,1600,1000);assert.ok(scale>0&&scale<=1);assert.deepEqual(frames.map(f=>f.id),['phone','tablet','desktop']);
 for(const f of frames){const d=devices.find(x=>x.id===f.id);assert.ok(Math.abs(f.width-d.width*scale)<=1);assert.ok(f.y>=D.HEADER);}
 for(let i=1;i<frames.length;i++)assert.ok(frames[i].x>=frames[i-1].x+frames[i-1].width);
 const left=frames[0].x,right=1600-(frames.at(-1).x+frames.at(-1).width);assert.ok(Math.abs(left-right)<=2);
 devices[2].hidden=true;devices[0].turned=true;const two=D.layout(devices,1600,1000);assert.deepEqual(two.frames.map(f=>f.id),['phone','tablet']);assert.equal(two.frames[0].cssWidth,874);
 assert.ok(D.layout(D.DEVICES.map(d=>({...d})),4000,3000).scale<=1);});

test('page scripts compile with their helpers, and stop every tool',()=>{
 const S=require('../src/design-scripts.cjs');
 for(const name of ['colorPicker','fontInspector','mediaGrid','mockupOverlay'])assert.doesNotThrow(()=>new Function('return '+S.script(S[name],{a:'b'},{x:1})),name);
 assert.doesNotThrow(()=>new Function('return '+S.script(S.pageStyles)));assert.doesNotThrow(()=>new Function('return '+S.script(S.imageBox,3,4)));
 assert.ok(S.script(S.mediaGrid,{}).includes('function sources(el)'),'the media grid reuses the Save image sources');
 assert.equal(new Set(Object.values(S.WORLD)).size,Object.keys(S.WORLD).length);assert.ok(!Object.values(S.WORLD).includes(require('../src/image-pick.cjs').WORLD));
 for(const k of ['__prismColor','__prismFonts','__prismMedia','__prismMockup'])assert.ok(S.STOP.includes(k));});

test('every design tools string is translated',()=>{
 require('../src/design-locales.js');const {catalog,languages}=require('../src/locales.js');
 const src=['design-tools.cjs','design-panel.js','device-preview.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n');
 const keys=new Set();for(const m of src.matchAll(/(?:\blabel|\bt)\('([^']+)'\)/g))keys.add(m[1]);for(const m of src.matchAll(/label:'([^']+)'/g))keys.add(m[1]);
 for(const m of src.matchAll(/^\s*(?:\.\.\.\(page\?\[)?\['[a-z-]+','([^']+)','/gm))keys.add(m[1]);
 for(const f of ['design-panel.html','device-preview.html'])for(const m of fs.readFileSync(path.join(__dirname,'..','src',f),'utf8').matchAll(/data-i18n="([^"]+)"/g))keys.add(m[1]);
 for(const key of keys)for(const lang of languages.slice(1))assert.equal(typeof catalog[key]?.[lang],'string',key+':'+lang);});

function fakeTools(results){const {createDesignTools}=require('../src/design-tools.cjs');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dt-'));
 const notes=[],clip=[],runs=[];let i=0;
 const shot={isEmpty:()=>false,toPNG:()=>Buffer.from('png'),resize:()=>shot,getSize:()=>({width:2,height:1}),toBitmap:()=>Buffer.from([40,40,230,255,200,60,20,255])};
 const wc={id:7,isDestroyed:()=>false,getURL:()=>'https://studio.example/work',getTitle:()=>'Work',capturePage:async()=>shot,executeJavaScriptInIsolatedWorld:async(world,[{code}])=>{runs.push({world,code});return results[i++]??null;},session:{}};
 const tab={id:'t1',space:'s',view:{webContents:wc}};
 const tools=createDesignTools({surfaces:{send(){},preload:'',page:n=>n,register(){}},parent:()=>null,activeTab:()=>tab,feedback:(k,d)=>notes.push(d.message),clipboard:{writeText:t=>clip.push(t)},
  userData:dir,downloadsFolder:()=>dir,nativeImage:{},screen:{},dialog:{},shell:{},run:async()=>'',label:s=>s});
 return {tools,tab,notes,clip,runs,dir};}

test('Pick Color copies the colour, keeps it, picks again with ⌥ and re-captures after a scroll',async()=>{
 const f=fakeTools([{again:true,x:10,y:20},{hex:'#1C2B4A',rgb:[28,43,74],more:true,x:10,y:24},{hex:'#FFCC00',rgb:[255,204,0],x:1,y:1}]);
 await f.tools.pickColor();assert.equal(f.runs.length,3);assert.ok(f.runs.every(r=>r.world===1071));assert.match(f.runs[1].code,/"x":10,"y":20/);
 assert.deepEqual(f.clip,['#1C2B4A','#FFCC00']);assert.deepEqual(f.tools.kit.snapshot().colors.map(c=>c.hex),['#FFCC00','#1C2B4A']);
 assert.equal(f.tools.kit.snapshot().colors[0].source.url,'https://studio.example/work');assert.match(f.notes.at(-1),/#FFCC00 copied/);
 fs.rmSync(f.dir,{recursive:true,force:true});});

test('Inspect Fonts keeps each clicked font and copies its CSS until Esc',async()=>{
 const font={family:'Inter',cssFamily:'Inter, system-ui',weight:600,style:'normal',size:18,lineHeight:28,letterSpacing:-0.2,color:'#1D1D1F',sample:'Hello'};
 const f=fakeTools([{font,again:true,x:5,y:6},null]);await f.tools.inspectFonts();
 assert.equal(f.runs.length,2);assert.match(f.runs[1].code,/"saved":true/);assert.equal(f.tools.kit.snapshot().fonts[0].family,'Inter');
 assert.equal(f.clip[0],'font-family: Inter, system-ui;\nfont-size: 18px;\nfont-weight: 600;\nline-height: 28px;\nletter-spacing: -0.2px;');
 fs.rmSync(f.dir,{recursive:true,force:true});});

test('the right-click menu adds Send Image To and Colors from Image on pictures, and one Design Tools row',()=>{
 const f=fakeTools([]);const {pageMenu}=require('../src/page-menu.cjs');
 const wc={isDestroyed:()=>false,navigationHistory:{canGoBack:()=>false,canGoForward:()=>false}};
 const params={mediaType:'image',srcURL:'https://i.example/a.jpg',hasImageContents:true,editFlags:{},x:1,y:2};
 const design=f.tools.pageMenu(f.tab,params);assert.equal(design.image.at(-1).label,'Colors from Image');assert.equal(design.tools.label,'Design Tools');
 assert.deepEqual(design.tools.submenu.filter(x=>x.label).map(x=>x.label),['Pick Color','Inspect Fonts','Colors from This Page','All Images on This Page…','Mockup Overlay','Device Preview','Colors & Fonts…']);
 const items=pageMenu({wc,params,clipboard:{},openTab(){},inspect(){},design});const labels=items.map(i=>i.label||'—');
 assert.ok(labels.indexOf('Colors from Image')>labels.indexOf('Search Image with Google'));assert.equal(labels[labels.indexOf('Inspect Element')-1],'Design Tools');
 const text=pageMenu({wc,params:{editFlags:{},isEditable:true},clipboard:{},openTab(){},design:f.tools.pageMenu(f.tab,{})});assert.ok(!text.some(i=>i.label==='Design Tools'));
 assert.deepEqual(f.tools.beamActions(false).map(a=>a[0]),['design-kit']);assert.equal(f.tools.beamActions(true).length,7);
 fs.rmSync(f.dir,{recursive:true,force:true});});
