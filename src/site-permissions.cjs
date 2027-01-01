function origin(value){try{const u=new URL(value);return u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)?u.origin:null;}catch{return null;}}
function keys(permission,details={}){if(permission==='media'){const types=details.mediaTypes||[details.mediaType];return types.length&&types.every(x=>['audio','video'].includes(x))?[...new Set(types.map(x=>x==='audio'?'microphone':'camera'))]:[];}if(permission==='clipboard-read')return ['clipboard'];if(permission==='midi'||permission==='midiSysex')return ['midi'];return ['notifications','geolocation'].includes(permission)?[permission]:[];}
function createPermissions({load={},save,tabFor,tabOf=tabFor,prompt,systemAccess=async()=>true}){
 // Decisions (allow/block) per origin and permission, and which permissions each site has asked for ("ask" rows):
 // the site controls show a permission once the site has requested it. Camera and microphone are always shown (0.58),
 // so they can be allowed before a site asks (Google Meet never asked when it believed they were blocked).
 // Picture in Picture is not a Chromium permission: page-preload.cjs asks before a page enters it (allow unless blocked).
 // Pop-ups and sound that starts by itself (0.1 Beta, essentials.cjs) are kept here too: 'allow' or 'block' per site, and
 // no choice means the switch in Settings decides. That a site tried one of the two is only remembered until Prism
 // quits (`seen`), so the site's own settings can offer the choice without a list of such sites being kept.
 const KEYS=['camera','microphone','geolocation','pip','notifications','clipboard','midi','popups','autoplay'],ALWAYS=['camera','microphone'],QUIET=['popups','autoplay'],decisions=new Map(),asked=new Set(),seen=new Set();
 for(const row of Array.isArray(load)?load:[])if(origin(row.origin)===row.origin&&KEYS.includes(row.permission)&&(!QUIET.includes(row.permission)||['allow','block'].includes(row.decision))){asked.add(row.origin+'|'+row.permission);if(['allow','block'].includes(row.decision))decisions.set(row.origin+'|'+row.permission,row);}
 const rows=()=>[...asked].map(k=>decisions.get(k)||{origin:k.slice(0,k.lastIndexOf('|')),permission:k.slice(k.lastIndexOf('|')+1),decision:'ask'});const pending=new Map();
 // Checks look at any tab (0.63): a background Discord or Slack tab must still be allowed to show its notifications.
 // Requests (which can prompt) still come only from the tab in front.
 function context(wc,url,details,find=tabFor){const t=find(wc),site=origin(url);return t&&t.space!=='private'&&!wc.isDestroyed()&&details.isMainFrame===true&&site&&origin(wc.getURL())===site?{t,site,version:t.navigationVersion}:null;}
 function check(wc,p,url,d){const c=context(wc,url,d,tabOf),k=keys(p,d);if(!c||!k.length)return false;const current=k.map(key=>decisions.get(c.site+'|'+key)?.decision);
  // Electron's check handler can only answer granted or denied, never "prompt". Meet and other call sites read denied as
  // "blocked in the browser" and never call getUserMedia, so camera and microphone report granted unless blocked; the
  // real request still goes through request() and asks.
  if(k.every(key=>ALWAYS.includes(key)))return !current.includes('block');return current.every(x=>x==='allow');}
 async function request(wc,p,callback,d){let allowed=false;try{const c=context(wc,d.requestingUrl,d),k=keys(p,d);if(!c||!k.length)return;let added=false;for(const key of k)if(!asked.has(c.site+'|'+key)){asked.add(c.site+'|'+key);added=true;}
  // One prompt at a time per tab; a second request (Meet asks for the microphone and the camera separately) waits for
  // the first answer instead of being refused.
  while(pending.has(wc.id))await pending.get(wc.id).catch(()=>{});
  if(!context(wc,d.requestingUrl,d))return;
  const existing=k.map(key=>decisions.get(c.site+'|'+key)?.decision);if(existing.includes('block')){if(added)save(rows());return;}
  if(existing.every(x=>x==='allow')){if(added)save(rows());allowed=await systemAccess(k);return;}
  const open=k.filter(key=>decisions.get(c.site+'|'+key)?.decision!=='allow');let done;pending.set(wc.id,new Promise(r=>done=r));
  try{const answer=await prompt(c.site,open);const current=context(wc,d.requestingUrl,d);if(!current||current.version!==c.version)return;if(answer==='allow'||answer==='block')for(const key of open)decisions.set(c.site+'|'+key,{origin:c.site,permission:key,decision:answer});save(rows());allowed=answer==='allow'&&await systemAccess(k);}
  finally{pending.delete(wc.id);done();}}finally{callback(allowed);}}
 return {rows,check,request,decision:(site,permission)=>decisions.get(site+'|'+permission)?.decision||'ask',reset(site,permission){decisions.delete(site+'|'+permission);asked.delete(site+'|'+permission);seen.delete(site+'|'+permission);save(rows());},
  // What a page may report before it asks (0.63): each permission's decision for this site.
  state:site=>Object.fromEntries(['notifications','geolocation','clipboard','midi','camera','microphone'].map(k=>[k,decisions.get(site+'|'+k)?.decision||'ask'])),
  forSite:site=>KEYS.filter(k=>ALWAYS.includes(k)||asked.has(site+'|'+k)||seen.has(site+'|'+k)).map(k=>({permission:k,decision:decisions.get(site+'|'+k)?.decision||'ask'})),
  set(site,permission,decision){if(origin(site)!==site||!KEYS.includes(permission)||!['allow','block','ask'].includes(decision))return;asked.add(site+'|'+permission);
   if(QUIET.includes(permission)&&decision==='ask'){asked.delete(site+'|'+permission);seen.add(site+'|'+permission);}
   if(decision==='ask')decisions.delete(site+'|'+permission);else decisions.set(site+'|'+permission,{origin:site,permission,decision});save(rows());
   if(decision==='allow'&&ALWAYS.includes(permission))systemAccess([permission]).catch(()=>{});},
  // A request Prism noticed itself (Picture in Picture): record that the site asked, and say whether it may.
  noted(site,permission){if(origin(site)!==site||!KEYS.includes(permission))return false;if(QUIET.includes(permission))seen.add(site+'|'+permission);else if(!asked.has(site+'|'+permission)){asked.add(site+'|'+permission);save(rows());}return decisions.get(site+'|'+permission)?.decision!=='block';},
  resetSite(site){for(const k of KEYS){decisions.delete(site+'|'+k);asked.delete(site+'|'+k);seen.delete(site+'|'+k);}save(rows());}};
}
module.exports={createPermissions,origin,keys};
