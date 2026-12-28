'use strict';
// Glance (0.71, after Zen's hover integrations): pointing at a Google Calendar, Notion, Figma or GitHub favorite shows
// what that site's open tab has on screen, the way the Gmail preview (gmail.cjs) shows the inbox. The site's tab
// reports its own list (page-preload.cjs reads the page it already shows, at most about once a second after it
// changes, and never asks the network), so the preview answers at once, also while the tab is hidden or asleep.
// Kept in memory only. A click on an item opens it in that favorite's tab.
const KINDS={
 calendar:{hosts:['calendar.google.com'],label:'Coming up',open:'Open Calendar',empty:'Open Google Calendar once in Prism and your events show up here.'},
 notion:{hosts:['notion.so','www.notion.so'],label:'Pages',open:'Open Notion',empty:'Open Notion once in Prism and your pages show up here.'},
 figma:{hosts:['figma.com','www.figma.com'],label:'Recent files',open:'Open Figma',empty:'Open Figma once in Prism and your recent files show up here.'},
 github:{hosts:['github.com'],label:'Issues and pull requests',open:'Open GitHub',empty:'Open GitHub once in Prism and your issues and pull requests show up here.'}};
function glanceKind(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.port)return null;const host=u.hostname.toLowerCase();for(const [kind,k] of Object.entries(KINDS))if(k.hosts.includes(host))return kind;}catch{}return null;}
const text=(value,max)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,max);
// An item's link must stay on the same site (any of its hosts); an item whose link leaves it is dropped.
function itemURL(kind,value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&KINDS[kind].hosts.includes(u.hostname.toLowerCase())?u.href:'';}catch{return '';}}
function cleanGlance(kind,value){if(!KINDS[kind]||!value||typeof value!=='object'||!Array.isArray(value.items))return null;const seen=new Set(),items=[];
 for(const raw of value.items){if(!raw||typeof raw!=='object')continue;const title=text(raw.title,200);if(!title)continue;const url=raw.url?itemURL(kind,raw.url):'';if(raw.url&&!url)continue;const key=url||title+'|'+text(raw.time,40);if(seen.has(key))continue;seen.add(key);
  items.push({title,detail:text(raw.detail,160),time:text(raw.time,40),url,state:['open','merged','closed','draft','unread'].includes(raw.state)?raw.state:''});if(items.length>=8)break;}
 return {kind,items,count:Number.isInteger(value.count)&&value.count>=0?Math.min(value.count,99999):null,account:text(value.account,120),label:KINDS[kind].label,at:Date.now()};}
module.exports={KINDS,glanceKind,cleanGlance,itemURL};
