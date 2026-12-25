'use strict';
// The JavaScript half of Prism's AppleScript dictionary (assets/Prism.sdef, src/native/prism-script.mm). Each command
// arrives as JSON with its Apple event code and is answered through reply(). Private tabs are never listed, returned
// or closed from a script, and only http(s) pages are opened.
const CODES={PrsmOpnT:'open tab',PrsmSrch:'search',PrsmLstT:'list tabs',PrsmCurT:'current tab',PrsmActT:'activate tab',PrsmClsT:'close tab',PrsmSpce:'switch to space',PrsmLstS:'list spaces'};
function createAppleScript({tabs,activeId,spaces,open,search,select,close,showSpace}){
 const spaceName=id=>(spaces().find(s=>s.id===id)?.name)||id||'';
 const info=t=>({tabId:t.id,title:String(t.customTitle||t.title||''),url:String(t.url||''),space:spaceName(t.space),active:t.id===activeId()});
 const visible=()=>tabs().filter(t=>t.space!=='private');
 const find=id=>{const t=visible().find(x=>x.id===Number(id));if(!t)throw Error('There is no open tab with that id.');return t;};
 async function run(request){
  const name=CODES[String(request?.code||'')]||String(request?.command||'').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase(),direct=request?.direct;
  if(name==='open tab'){let u;try{u=new URL(String(direct||''));}catch{throw Error('Give a web address, like "https://example.com".');}if(!/^https?:$/.test(u.protocol))throw Error('Prism opens only http and https addresses from scripts.');return open(u.href);}
  if(name==='search'){const text=String(direct||'').trim();if(!text)throw Error('Say what to search for.');return search(text.slice(0,500));}
  if(name==='list tabs')return visible().map(info);
  if(name==='current tab'){const t=visible().find(x=>x.id===activeId());if(!t)throw Error('No tab is in front.');return info(t);}
  if(name==='activate tab'){select(find(direct).id);return null;}
  if(name==='close tab'){await close(find(direct).id);return null;}
  if(name==='list spaces')return spaces().filter(s=>s.id!=='private').map(s=>s.name);
  if(name==='switch to space'){const {findSpace}=require('./url-actions.cjs');const s=findSpace(spaces().filter(x=>x.id!=='private'),String(direct||''));if(!s)throw Error('There is no space with that name.');showSpace(s.id);return null;}
  throw Error('Prism does not know that command.');}
 // Hooks the native addon up; false when it isn't built (Linux, Windows, or a build without it).
 function attach(native){if(!native?.start)return false;
  return !!native.start((id,json)=>{let request;try{request=JSON.parse(json);}catch{native.reply(id,'','Prism could not read this command.');return;}
   Promise.resolve().then(()=>run(request)).then(result=>native.reply(id,result===undefined||result===null?'':JSON.stringify(result),''),error=>native.reply(id,'',String(error?.message||error).slice(0,300)));});}
 return {run,attach};}
module.exports={createAppleScript,CODES};
