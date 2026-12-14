const fs=require('node:fs'),path=require('node:path');
// Privacy Report (0.64): what Prism Shield stopped, the way Safari shows it. Each day keeps, per website you visited,
// which tracker companies it tried to reach and how many requests were stopped. Only site names (like nytimes.com) and
// tracker domains (like doubleclick.net) are kept, never pages or addresses; on this Mac only, never from Private, and
// not while "Private protections everywhere" is on. The last 30 days are kept.
const KEEP_DAYS=30,MAX_SITES=400,MAX_TRACKERS=60;
let getDomain;try{getDomain=require('tldts-experimental').getDomain;}catch{getDomain=null;}
const dayKey=time=>{const d=new Date(time);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
function hostOf(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.hostname.toLowerCase():'';}catch{return '';}}
// The site a host belongs to: news.bbc.co.uk → bbc.co.uk.
function siteOf(host){if(!host)return '';if(/^[\d.]+$|:/.test(host))return host;return (getDomain&&getDomain(host,{allowPrivateDomains:false}))||host.replace(/^www\./,'');}
const SITE=/^[a-z0-9.-]{1,253}$/;
function normalize(raw){const days={};if(!raw||typeof raw!=='object'||!raw.days||typeof raw.days!=='object')return days;
 for(const [day,v] of Object.entries(raw.days)){if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!v||typeof v!=='object')continue;const sites={};
  for(const [site,s] of Object.entries(v).slice(0,MAX_SITES)){if(!SITE.test(site)||!s||typeof s!=='object')continue;const t={};
   for(const [tracker,n] of Object.entries(s.t||{}).slice(0,MAX_TRACKERS))if(SITE.test(tracker)&&Number.isFinite(n)&&n>0)t[tracker]=Math.min(1e7,Math.round(n));
   sites[site]={v:Math.max(0,Math.min(1e6,Math.round(Number(s.v)||0))),t};}
  days[day]=sites;}
 return days;}
function createPrivacyReport({file,now=()=>Date.now(),allowed=()=>true,changed=()=>{}}={}){
 let days={};try{if(file)days=normalize(JSON.parse(fs.readFileSync(file,'utf8')));}catch{}
 let timer=null,dirty=false;
 function prune(){const keys=Object.keys(days).sort();const cutoff=dayKey(now()-KEEP_DAYS*86400000);for(const k of keys)if(k<cutoff)delete days[k];}
 function flush(){clearTimeout(timer);timer=null;if(!dirty||!file)return;dirty=false;try{prune();fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify({version:1,days}),{mode:0o600});fs.renameSync(file+'.tmp',file);}catch{}}
 function touch(){dirty=true;if(!timer){timer=setTimeout(flush,20000);timer.unref?.();}}
 function siteRow(site){const k=dayKey(now());const day=days[k]||(days[k]={});if(!day[site]){if(Object.keys(day).length>=MAX_SITES)return null;day[site]={v:0,t:{}};}return day[site];}
 // A page was opened (a main-frame navigation) while Shield was on.
 function visit(url){if(!allowed())return;const site=siteOf(hostOf(url));if(!site)return;const row=siteRow(site);if(!row)return;row.v++;touch();}
 // A request from a page on topUrl to a tracker was stopped (blocked or swapped for a stand-in).
 function blocked(topUrl,tracker){if(!allowed())return;const site=siteOf(hostOf(topUrl)),domain=siteOf(String(tracker||'').toLowerCase());if(!site||!domain||domain===site||!SITE.test(domain))return;const row=siteRow(site);if(!row)return;
  if(!(domain in row.t)&&Object.keys(row.t).length>=MAX_TRACKERS)return;row.t[domain]=(row.t[domain]||0)+1;touch();}
 // The report for the last `span` days (7 or 30): totals, the trackers seen on the most sites, and every site with trackers.
 function snapshot(span=7){span=span===30?30:7;const end=now(),keys=[];for(let i=span-1;i>=0;i--)keys.push(dayKey(end-i*86400000));
  const sites=new Map(),trackers=new Map(),perDay=[];let blockedTotal=0;
  for(const k of keys){const day=days[k]||{};let dayBlocked=0;
   for(const [site,s] of Object.entries(day)){const row=sites.get(site)||{site,visits:0,blocked:0,trackers:new Map()};row.visits+=s.v;
    for(const [t,n] of Object.entries(s.t)){row.blocked+=n;dayBlocked+=n;row.trackers.set(t,(row.trackers.get(t)||0)+n);const tr=trackers.get(t)||{domain:t,sites:new Set(),blocked:0};tr.sites.add(site);tr.blocked+=n;trackers.set(t,tr);}
    sites.set(site,row);}
   blockedTotal+=dayBlocked;perDay.push({day:k,blocked:dayBlocked});}
  const visited=[...sites.values()].filter(s=>s.visits>0||s.blocked>0),withTrackers=visited.filter(s=>s.trackers.size>0);
  return {span,days:perDay,blocked:blockedTotal,trackers:trackers.size,sites:visited.length,sitesWithTrackers:withTrackers.length,
   percent:visited.length?Math.round(withTrackers.length/visited.length*100):0,
   topTrackers:[...trackers.values()].sort((a,b)=>b.sites.size-a.sites.size||b.blocked-a.blocked).slice(0,10).map(t=>({domain:t.domain,sites:t.sites.size,blocked:t.blocked})),
   bySite:withTrackers.sort((a,b)=>b.trackers.size-a.trackers.size||b.blocked-a.blocked).slice(0,50).map(s=>({site:s.site,trackers:[...s.trackers].sort((a,b)=>b[1]-a[1]).map(([d])=>d).slice(0,12),count:s.trackers.size,blocked:s.blocked}))};}
 function clear(){days={};dirty=true;flush();changed();}
 return {visit,blocked,snapshot,clear,flush,siteOf};
}
module.exports={createPrivacyReport,siteOf,dayKey};
