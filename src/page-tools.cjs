// Page tools (0.70): full-page screenshots and notes on a page.
// Screenshots: the whole page through the DevTools protocol (Page.captureScreenshot with captureBeyondViewport), or the
// visible part with capturePage. They go to Downloads as PNG and onto the clipboard. When the protocol can't be used
// (a page that refuses it), the visible part is saved and the result says so.
// Notes: one plain-text note per page, kept on this Mac in page-notes.json (only Prism reads it), loaded the first time
// a note is asked for. Private pages never get notes.
const path=require('node:path');
const MAX_DEVICE_PX=16000,MAX_CSS_HEIGHT=40000;
const pad=n=>String(n).padStart(2,'0');
function siteName(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.hostname.replace(/^www\./,''):'';}catch{return '';}}
// "Prism Screenshot – github.com – 2026-12-25 at 05.12.33.png", in the style of macOS's own screenshots.
function screenshotName(url,date=new Date()){const site=siteName(url).replace(/[^\w.-]+/g,'-').slice(0,60);
 return 'Prism Screenshot'+(site?' – '+site:'')+' – '+date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+' at '+pad(date.getHours())+'.'+pad(date.getMinutes())+'.'+pad(date.getSeconds())+'.png';}
function uniquePath(dir,name,exists){let file=path.join(dir,name);for(let i=2;exists(file)&&i<100;i++)file=path.join(dir,name.replace(/\.png$/,' '+i+'.png'));return file;}
// The size to ask for: the page's full CSS size, scaled down only when it would pass what the GPU can draw at once.
function captureClip(content,dpr=1){const width=Math.max(1,Math.ceil(content?.width||0)),height=Math.max(1,Math.min(MAX_CSS_HEIGHT,Math.ceil(content?.height||0)));
 const scale=Math.min(1,MAX_DEVICE_PX/(height*dpr),MAX_DEVICE_PX/(width*dpr));return {x:0,y:0,width,height,scale:Math.round(scale*1000)/1000};}
async function fullPage(wc){const dbg=wc.debugger,mine=!dbg.isAttached();if(mine)dbg.attach('1.3');
 try{const metrics=await dbg.sendCommand('Page.getLayoutMetrics');const content=metrics.cssContentSize||metrics.contentSize;let dpr=1;try{dpr=Number(await wc.executeJavaScriptInIsolatedWorld(999,[{code:'devicePixelRatio'}]))||1;}catch{}
  const clip=captureClip(content,dpr);const shot=await dbg.sendCommand('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,fromSurface:true,clip});return {data:Buffer.from(shot.data,'base64'),clip};}
 finally{if(mine)try{dbg.detach();}catch{}}}
async function takeScreenshot({wc,full,dir,url,nativeImage,clipboard,fs=require('node:fs'),now=new Date()}){
 if(!wc||wc.isDestroyed())throw Error('No page to capture.');let png=null,fallback=false,clip=null;
 if(full)try{const r=await fullPage(wc);png=r.data;clip=r.clip;}catch{fallback=true;}
 if(!png){const image=await wc.capturePage();if(image.isEmpty())throw Error('The page could not be captured.');png=image.toPNG();}
 fs.mkdirSync(dir,{recursive:true});const file=uniquePath(dir,screenshotName(url||wc.getURL(),now),f=>fs.existsSync(f));fs.writeFileSync(file,png);
 if(clipboard)await require('./copy-image.cjs').copyImage(nativeImage.createFromBuffer(png),clipboard);
 return {file,full:!!full&&!fallback,fallback,cut:!!clip&&clip.height>=MAX_CSS_HEIGHT};}

// ---- Notes
// A page's note is found again by its address without the #part and without tracking parameters.
const TRACKING=/^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|si|ref_src)$/i;
function noteKey(url){try{const u=new URL(url);if(!/^https?:$/.test(u.protocol)||u.username||u.password)return '';u.hash='';for(const k of [...u.searchParams.keys()])if(TRACKING.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.origin+u.pathname.replace(/\/$/,'')+(u.search||'');}catch{return '';}}
const MAX_NOTES=2000,MAX_TEXT=20000;
function cleanNotes(raw){const out={};const notes=raw&&typeof raw==='object'&&raw.notes&&typeof raw.notes==='object'?raw.notes:{};
 for(const [k,v] of Object.entries(notes)){if(noteKey(k)!==k||!v||typeof v.text!=='string'||!v.text.trim())continue;out[k]={url:typeof v.url==='string'?v.url.slice(0,4096):k,title:typeof v.title==='string'?v.title.slice(0,300):'',text:v.text.slice(0,MAX_TEXT),updated:Number.isFinite(v.updated)?v.updated:0};}
 const keys=Object.keys(out).sort((a,b)=>out[b].updated-out[a].updated).slice(0,MAX_NOTES);return Object.fromEntries(keys.map(k=>[k,out[k]]));}
function createPageNotes({file,fs=require('node:fs'),persist=true,delay=400}){
 let notes=null,timer=null;
 const load=()=>{if(notes)return notes;try{notes=persist?cleanNotes(JSON.parse(fs.readFileSync(file,'utf8'))):{};}catch{notes={};}return notes;};
 function write(){timer=null;if(!persist||!notes)return;try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify({version:1,notes}),{mode:0o600});fs.renameSync(file+'.tmp',file);}catch(error){console.error('Prism could not save page notes: '+error.message);}}
 const save=()=>{clearTimeout(timer);timer=setTimeout(write,delay);timer.unref?.();};
 return {key:noteKey,
  get(url){const k=noteKey(url);return k?load()[k]||null:null;},
  has(url){const k=noteKey(url);return !!(k&&load()[k]);},
  set(url,{text='',title=''}={}){const k=noteKey(url);if(!k)return null;const all=load();const body=String(text).slice(0,MAX_TEXT);
   if(!body.trim()){if(all[k]){delete all[k];save();}return null;}
   all[k]={url:String(url).slice(0,4096),title:String(title||all[k]?.title||'').slice(0,300),text:body,updated:Date.now()};
   const keys=Object.keys(all);if(keys.length>MAX_NOTES){const oldest=keys.sort((a,b)=>all[a].updated-all[b].updated)[0];delete all[oldest];}save();return all[k];},
  // A note as another device wrote it, with its own time (direct-sync.cjs).
  put(n){const k=noteKey(n.url),body=String(n.text||'').slice(0,MAX_TEXT);if(!k||!body.trim())return;load()[k]={url:n.url,title:String(n.title||'').slice(0,300),text:body,updated:Number.isFinite(n.updated)?n.updated:Date.now()};save();},
  remove(url){const k=noteKey(url);if(k&&load()[k]){delete notes[k];save();}},
  list(){return Object.values(load()).sort((a,b)=>b.updated-a.updated);},
  // Only loaded notes are checked: a page that was never asked about costs nothing.
  loaded:()=>!!notes,
  flush(){if(timer){clearTimeout(timer);write();}}};
}
module.exports={screenshotName,captureClip,takeScreenshot,noteKey,cleanNotes,createPageNotes,MAX_CSS_HEIGHT};
