'use strict';
// activeTab without per-click access (0.44, asked since 0.1 Beta). In Chrome, clicking an extension's button, its
// right-click item or its shortcut lets it read and change the page you are on. Electron has no such per-click grant, so
// extensions built on it (Save to Cosmos, Google Translate, clippers, readers) failed with "Cannot access contents of
// the page". The only way Prism has to make them work is to give the extension every page: its manifest copy in Prism's
// own folder gains <all_urls> (marked, so Prism can take it away again) and the extension is loaded again.
// That used to happen silently. Now services.cjs asks once per extension and keeps the answer.
const fs=require('node:fs'),path=require('node:path');
const MARK='prism_active_tab_hosts';
const hostKey=m=>m?.manifest_version===3?'host_permissions':'permissions';
// 'grant' (wants activeTab, has no page access, not refused), 'revoke' (has the access Prism added but isn't allowed it)
// or null. own: the extension lives in Prism's own folder (its manifest is Prism's copy to change).
function need(manifest,{own,decision}){const m=manifest||{},perms=Array.isArray(m.permissions)?m.permissions:[];
 if(!own||!perms.includes('activeTab'))return null;
 if(m[MARK])return decision==='allow'?null:'revoke';
 const hosts=Array.isArray(m[hostKey(m)])?m[hostKey(m)]:[];
 return hosts.some(h=>h==='<all_urls>'||h==='*://*/*')||decision==='deny'?null:'grant';}
// Adds or removes the access in the manifest file; true when the file changed.
function writeHosts(dir,on){const file=path.join(dir,'manifest.json');const raw=JSON.parse(fs.readFileSync(file,'utf8')),key=hostKey(raw);
 if(on){if(raw[MARK])return false;raw[MARK]=true;raw[key]=[...new Set([...(Array.isArray(raw[key])?raw[key]:[]),'<all_urls>'])];}
 else{if(!raw[MARK])return false;delete raw[MARK];raw[key]=(Array.isArray(raw[key])?raw[key]:[]).filter(h=>h!=='<all_urls>');}
 fs.writeFileSync(file,JSON.stringify(raw,null,1));return true;}
module.exports={MARK,need,writeHosts};
