'use strict';
// "Use a passkey from your phone" (0.62): shows the FIDO QR code in a small window, listens for the phone's
// Bluetooth advert with the prism-cable helper, then runs the hybrid tunnel (hybrid.cjs).
const {spawn}=require('node:child_process');const hybrid=require('./hybrid.cjs');const qr=require('./qr.cjs');

const STATUS={waiting:'Waiting for your phone…',connecting:'Phone found. Connecting…',phone:'Confirm on your phone.',
 'bluetooth-off':'Turn on Bluetooth on this Mac, then try again.','bluetooth-unauthorized':'Allow Prism to use Bluetooth in System Settings → Privacy & Security → Bluetooth, then try again.',
 'bluetooth-unsupported':'This Mac has no Bluetooth Low Energy.',helper:'The Bluetooth helper is missing from this build.',failed:'That didn’t work. Close this window and try again.'};

function page({title,site,svg,steps,cancel,status}){const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>${esc(title)}</title><style>
:root{color-scheme:light dark;font:13px -apple-system,BlinkMacSystemFont,sans-serif}
body{margin:0;padding:22px 26px 18px;display:flex;flex-direction:column;align-items:center;gap:12px;background:Canvas;color:CanvasText;-webkit-user-select:none;user-select:none}
h1{font-size:15px;font-weight:600;margin:4px 0 0;text-align:center}
.site{color:color-mix(in srgb,CanvasText 60%,transparent);margin-top:-8px}
.code{background:#fff;border-radius:14px;padding:10px;box-shadow:0 1px 3px rgba(0,0,0,.18)}
.code svg{display:block;width:216px;height:216px}
ol{margin:0;padding-left:18px;line-height:1.45;max-width:300px;color:color-mix(in srgb,CanvasText 80%,transparent)}
.status{display:flex;align-items:center;gap:8px;min-height:20px;font-weight:500;text-align:center}
.spin{width:12px;height:12px;border-radius:50%;border:2px solid color-mix(in srgb,CanvasText 25%,transparent);border-top-color:CanvasText;animation:s 0.9s linear infinite;flex:none}
.done .spin{display:none}@keyframes s{to{transform:rotate(1turn)}}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
button{font:inherit;padding:4px 18px;border-radius:6px;border:0.5px solid color-mix(in srgb,CanvasText 25%,transparent);background:color-mix(in srgb,CanvasText 6%,Canvas);color:inherit}
</style></head><body><h1>${esc(title)}</h1><div class="site">${esc(site)}</div><div class="code">${svg}</div>
<ol>${steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><div class="status" id="st"><span class="spin"></span><span id="tx">${esc(status)}</span></div>
<button id="cancel">${esc(cancel)}</button>
<script>document.getElementById('cancel').onclick=()=>window.close();addEventListener('keydown',e=>{if(e.key==='Escape')window.close();});
window.setStatus=(t,end)=>{document.getElementById('tx').textContent=t;document.getElementById('st').classList.toggle('done',!!end);};</script></body></html>`;}

function createPhonePasskeys({BrowserWindow,parent=()=>null,helperPath,fs=require('node:fs'),translate=t=>t,log=()=>{},WebSocketImpl=globalThis.WebSocket,spawnImpl=spawn}){
 let busy=null;
 // Runs one CTAP command (from hybrid.getAssertionRequest / makeCredentialRequest) on a phone. Resolves with the reply
 // bytes, or null when the person cancelled or it failed (the window says why).
 async function run({kind='ga',rpId,command}){
  if(busy){try{busy.focus();}catch{}return null;}
  const T=translate,q=hybrid.newQR(kind);const ac=new AbortController();
  const win=new BrowserWindow({width:380,height:kind==='mc'?548:540,useContentSize:true,resizable:false,minimizable:false,maximizable:false,fullscreenable:false,
   parent:parent()||undefined,title:T('Use a passkey from your phone'),show:false,
   webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:true,spellcheck:false}});
  busy=win;let closed=false;
  win.on('closed',()=>{closed=true;busy=null;ac.abort();});
  win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const html=page({title:T(kind==='mc'?'Save a passkey on your phone':'Use a passkey from your phone'),site:rpId,svg:qr.svg(q.text),cancel:T('Cancel'),status:T(STATUS.waiting),
   steps:[T('Open the Camera on your iPhone and point it at this code.'),T(kind==='mc'?'Tap “Save a passkey”, then confirm with Face ID.':'Tap “Sign in with a passkey”, then confirm with Face ID.'),T('Keep Bluetooth on, on both devices.')]});
  await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));if(!closed)win.show();
  const say=(key,end)=>{if(closed)return;const text=T(STATUS[key]||key);win.webContents.executeJavaScript(`setStatus(${JSON.stringify(text)},${end?'true':'false'})`).catch(()=>{});};
  const scan=(onAdvert,onState)=>{if(!fs.existsSync(helperPath)){setTimeout(()=>onState('helper'),0);return ()=>{};}
   const child=spawnImpl(helperPath,[],{stdio:['pipe','pipe','ignore']});let buf='';
   child.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);let m;try{m=JSON.parse(line);}catch{continue;}
    if(typeof m.advert==='string'&&/^[0-9a-f]{40}$/.test(m.advert))onAdvert(Buffer.from(m.advert,'hex'));else if(typeof m.state==='string')onState(m.state);}});
   child.on('error',()=>onState('helper'));
   return ()=>{try{child.stdin.end();child.kill();}catch{}};};
  try{const reply=await hybrid.run({qr:q,command,scan,
    status:say,signal:ac.signal,WebSocketImpl,log:e=>log({kind:'phone',rpId,...e})});
   log({kind:'phone',rpId,step:'done'});if(!closed)win.close();return reply;}
  catch(e){log({kind:'phone',rpId,step:'error',code:e.code||'',message:String(e.message||'').slice(0,120)});
   if(!closed&&e.code!=='cancelled'){say(STATUS[e.code]?e.code:'failed',true);}return null;}
 }
 return {run,active:()=>!!busy};
}
module.exports={createPhonePasskeys,page};
