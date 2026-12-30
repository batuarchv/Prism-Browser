// Send Image To (0.70): a picture from the page goes straight into a creative app, with where it came from.
// The file is saved in Downloads at its biggest size, with the page and picture addresses in the file's "Where from"
// (kMDItemWhereFroms, as Safari's downloads have; Finder's Get Info and Spotlight show it). Then:
// - Photoshop, Pixelmator Pro, Affinity Photo: the app opens the file.
// - Figma: the picture is copied, Figma comes forward, ⌘V puts it on the canvas (Figma has no "open a picture").
// - Blender: Blender starts with the picture as a reference image in the scene.
// - Procreate: the share sheet opens with the file, so AirDrop takes it to the iPad.
// Only apps this Mac has are listed (Procreate is always offered on macOS, through AirDrop).
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const APPS=[
 {id:'figma',name:'Figma',bundle:'com.figma.Desktop',how:'paste'},
 {id:'photoshop',name:'Photoshop',bundle:'com.adobe.Photoshop',how:'open'},
 {id:'pixelmator',name:'Pixelmator Pro',bundle:'com.pixelmatorteam.pixelmator.x',how:'open'},
 {id:'affinity',name:'Affinity Photo',bundle:'com.seriflabs.affinityphoto2',how:'open'},
 {id:'blender',name:'Blender',bundle:'org.blenderfoundation.blender',how:'blender'},
 {id:'procreate',name:'Procreate (AirDrop)…',how:'airdrop'}
];

// Bundle identifiers of the apps in /Applications, ~/Applications and one folder down (Adobe keeps Photoshop in
// /Applications/Adobe Photoshop 2026/). Reads Info.plist text directly; binary plists go through plutil.
async function installedBundles({dirs=['/Applications',path.join(os.homedir(),'Applications'),'/Applications/Setapp'],run}={}){
 const found=new Set(),wanted=new Set(APPS.map(a=>a.bundle).filter(Boolean));
 async function read(app){const plist=path.join(app,'Contents','Info.plist');let text;try{text=await fs.promises.readFile(plist);}catch{return;}
  let id=null;if(text.slice(0,6).toString()==='bplist'){if(run)id=String(await run('plutil',['-extract','CFBundleIdentifier','raw','-o','-',plist]).catch(()=>'')).trim();}
  else id=/<key>CFBundleIdentifier<\/key>\s*<string>([^<]+)<\/string>/.exec(text.toString('utf8'))?.[1]||null;
  if(id&&wanted.has(id))found.add(id);}
 for(const dir of dirs){let names=[];try{names=await fs.promises.readdir(dir);}catch{continue;}
  await Promise.all(names.map(async name=>{const full=path.join(dir,name);
   if(name.endsWith('.app'))return read(full);
   if(/adobe|affinity|blender|pixelmator|figma/i.test(name)){let inner=[];try{inner=await fs.promises.readdir(full);}catch{return;}await Promise.all(inner.filter(n=>n.endsWith('.app')).map(n=>read(path.join(full,n))));}}));}
 return found;}

// A binary property list holding an array of strings: what macOS keeps in com.apple.metadata:kMDItemWhereFroms.
function whereFromsPlist(list){const strings=list.map(String).filter(Boolean).slice(0,8);
 const objects=[],enc=s=>{const ascii=/^[\x00-\x7f]*$/.test(s);const body=ascii?Buffer.from(s,'ascii'):Buffer.from(s,'utf16le').swap16();const n=ascii?body.length:body.length/2;return Buffer.concat([marker(ascii?0x50:0x60,n),body]);};
 const marker=(type,n)=>n<15?Buffer.from([type|n]):Buffer.concat([Buffer.from([type|0xf]),n<256?Buffer.from([0x10,n]):n<65536?Buffer.from([0x11,n>>8,n&255]):Buffer.from([0x12,(n>>>24)&255,(n>>16)&255,(n>>8)&255,n&255])]);
 // Object 0 is the array; objects 1… are its strings. One byte per object reference (fewer than 256 objects).
 objects.push(Buffer.concat([marker(0xa0,strings.length),Buffer.from(strings.map((_,i)=>i+1))]));for(const s of strings)objects.push(enc(s));
 const head=Buffer.from('bplist00','ascii');let offset=head.length;const offsets=[];for(const o of objects){offsets.push(offset);offset+=o.length;}
 const size=offset<256?1:offset<65536?2:4,table=Buffer.alloc(offsets.length*size);offsets.forEach((o,i)=>table.writeUIntBE(o,i*size,size));
 const trailer=Buffer.alloc(32);trailer[6]=size;trailer[7]=1;trailer.writeBigUInt64BE(BigInt(objects.length),8);trailer.writeBigUInt64BE(0n,16);trailer.writeBigUInt64BE(BigInt(offset),24);
 return Buffer.concat([head,...objects,table,trailer]);}

// A file name for the picture: its alt text or file name, then the site, never an existing file.
function fileName({name,url,page,type},taken=()=>false){
 let base=String(name||'').trim();let ext=String(type||'').toLowerCase().replace('jpeg','jpg');
 try{const p=new URL(url).pathname.split('/').pop()||'';const m=/\.([a-z0-9]{2,5})$/i.exec(p);if(!ext&&m)ext=m[1].toLowerCase();if(!base)base=decodeURIComponent(p.replace(/\.[a-z0-9]{2,5}$/i,''));}catch{}
 let host='';try{host=new URL(page||url).hostname.replace(/^www\./,'');}catch{}
 base=(base||'image').replace(/[\/\\:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,70)||'image';
 if(host&&!base.toLowerCase().includes(host.split('.')[0]))base+=' — '+host;
 if(!/^(jpg|png|webp|gif|avif|heic|tiff?|bmp|svg)$/.test(ext))ext='png';
 let out=`${base}.${ext}`;for(let i=2;taken(out)&&i<500;i++)out=`${base} ${i}.${ext}`;return out;}

// The Python Blender runs at start: the picture as an image empty facing the front view, sized to its proportions.
function blenderScript(file,name){
 return `import bpy\nimg=bpy.data.images.load(${JSON.stringify(file)},check_existing=True)\nob=bpy.data.objects.new(${JSON.stringify(String(name||'Reference').slice(0,60))},None)\nob.empty_display_type='IMAGE'\nob.data=img\nob.empty_display_size=4\nob.rotation_euler=(1.5707963,0,0)\nob.show_empty_image_perspective=True\nbpy.context.scene.collection.objects.link(ob)\nfor o in bpy.context.selected_objects: o.select_set(False)\nob.select_set(True)\nbpy.context.view_layer.objects.active=ob\n`;}

function createSendToApps({run,shell,clipboard,nativeImage,ShareMenu,platform=process.platform,dirs}){
 let cache=null,when=0,pending=null;
 function refresh(){if(platform!=='darwin'){cache=new Set();return Promise.resolve(cache);}if(pending)return pending;
  pending=installedBundles({run,dirs}).then(s=>{cache=s;when=Date.now();return s;}).catch(()=>cache||new Set()).finally(()=>{pending=null;});return pending;}
 // Synchronous for the right-click menu: what the last look found (looks again in the background after 10 minutes).
 function available(){if(!cache||Date.now()-when>600000)refresh();if(platform!=='darwin')return [];return APPS.filter(a=>a.how==='airdrop'||cache?.has(a.bundle));}
 async function tagSource(file,sources){if(platform!=='darwin'||!sources.length)return;try{await run('xattr',['-wx','com.apple.metadata:kMDItemWhereFroms',whereFromsPlist(sources).toString('hex'),file]);}catch{}}
 // image: {bytes, type, url, page, name}; where: the folder to save in. Returns {file, message?}.
 async function send(appId,image,{folder,window}={}){const app=APPS.find(a=>a.id===appId);if(!app)throw Error('Unknown app');
  await fs.promises.mkdir(folder,{recursive:true});const file=path.join(folder,fileName(image,n=>fs.existsSync(path.join(folder,n))));
  await fs.promises.writeFile(file,image.bytes);await tagSource(file,[image.url,image.page].filter(u=>/^https?:/i.test(u||'')));
  if(app.how==='open'){await run('open',['-b',app.bundle,file]);return {file};}
  if(app.how==='paste'){const copy=async p=>{if(!await require('./copy-image.cjs').copyImage(p,clipboard))throw Error('The picture could not be copied.');};const picture=nativeImage.createFromBuffer(image.bytes);if(picture.isEmpty()){const shown=await image.shown?.();if(shown&&!shown.isEmpty())await copy(shown);else throw Error('This picture’s format can’t be copied.');}else await copy(picture);
   await run('open',['-b',app.bundle]).catch(()=>{});return {file,message:'paste-in-figma'};}
  if(app.how==='blender'){await run('open',['-n','-b',app.bundle,'--args','--python-expr',blenderScript(file,image.name)]);return {file};}
  if(app.how==='airdrop'){await new Promise(resolve=>{try{new ShareMenu({filePaths:[file]}).popup({window,callback:()=>resolve()});}catch{shell.showItemInFolder(file);resolve();}});return {file};}
  return {file};}
 return {APPS,available,refresh,send};
}
module.exports={APPS,createSendToApps,installedBundles,whereFromsPlist,fileName,blenderScript};
