// Tempo and key (0.70): finds the BPM and key of the song a tab is playing, on this Mac. A hidden page (listen.html,
// its own in-memory session, no preload) asks for the tab's audio through Chromium's tab capture: Prism answers that
// request with the tab's frame, so no screen recording permission and no system picker are involved, the site is
// never touched (no script, no audio rerouting) and nothing leaves the Mac. tempo.js does the maths. The page is made
// for each listen and closed after it.
const SECONDS=12;
function createListener({BrowserWindow,session,file,smoke=false}){
 let busy=null;
 async function listen(wc,{seconds=SECONDS}={}){if(busy)return busy;if(!wc||wc.isDestroyed())return {error:'no-tab'};
  busy=(async()=>{const ses=session.fromPartition('prism-listen'),frame=wc.mainFrame;
   ses.setDisplayMediaRequestHandler((_request,reply)=>{try{if(wc.isDestroyed())reply({});else reply({video:frame,audio:frame});}catch{try{reply({});}catch{}}});
   ses.setPermissionRequestHandler((_wc,permission,cb)=>cb(permission==='media'||permission==='display-capture'));ses.setPermissionCheckHandler((_wc,permission)=>permission==='media'||permission==='display-capture');
   const page=new BrowserWindow({show:false,width:200,height:120,skipTaskbar:true,focusable:false,webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,spellcheck:false}});
   try{page.webContents.setWindowOpenHandler(()=>({action:'deny'}));page.webContents.on('will-navigate',e=>e.preventDefault());await page.loadFile(file);
    const stop=new Promise(resolve=>{const gone=()=>resolve({error:'no-tab'});wc.once('destroyed',gone);wc.once('did-start-navigation',(_e,_url,inPage,main)=>{if(main&&!inPage)resolve({error:'navigated'});});});
    const result=await Promise.race([page.webContents.executeJavaScript(`window.prismListen(${Number(seconds)||SECONDS})`,true),stop,new Promise(resolve=>setTimeout(()=>resolve({error:'timeout'}),(seconds+15)*1000))]);
    return clean(result);}catch(error){console.error('listen',error?.message||error);return {error:'failed'};}
   finally{busy=null;if(!page.isDestroyed())page.destroy();}})();
  return busy;}
 return {listen,busy:()=>!!busy};
}
// Only plain numbers and known names come back from the page.
function clean(r){if(!r||typeof r!=='object')return {error:'failed'};if(typeof r.error==='string')return {error:['no-audio','silent','no-tab','navigated','timeout'].includes(r.error)?r.error:'failed'};
 const num=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi?v:null;
 const tempo=r.tempo&&num(r.tempo.bpm,30,300)?{bpm:Math.round(r.tempo.bpm*10)/10,confidence:num(r.tempo.confidence,0,1)??0}:null;
 const key=r.key&&Number.isInteger(r.key.tonic)&&r.key.tonic>=0&&r.key.tonic<12&&['major','minor'].includes(r.key.mode)?{tonic:r.key.tonic,mode:r.key.mode,name:String(r.key.name||'').slice(0,3),camelot:/^\d{1,2}[AB]$/.test(r.key.camelot)?r.key.camelot:'',confidence:num(r.key.confidence,0,1)??0}:null;
 if(!tempo&&!key)return {error:'no-beat'};return {tempo,key};}
module.exports={createListener,clean,SECONDS};
