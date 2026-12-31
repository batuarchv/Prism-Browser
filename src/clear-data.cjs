// Clear browsing data (0.70, Settings → General → History, History → Clear Browsing Data… ⇧⌘⌫): history, cookies and
// site data, and the cache, for the last hour, day, week, four weeks or all time.
//
// Chromium in Electron can't delete cookies by the time they were made, so for a time range Prism removes the cookies
// and site data of the sites you visited in that time, which is what people mean by it: "sign me out of what I did in
// the last hour". All time empties everything. The cache has no time range in Electron either; it's small to rebuild,
// so it's always emptied as a whole. Private spaces keep nothing to clear.
const {siteOf}=require('./web-privacy.cjs');
const RANGES={hour:3600e3,day:86400e3,week:7*86400e3,month:28*86400e3,all:Infinity};
const STORAGES=['localstorage','indexdb','serviceworkers','cachestorage','filesystem','websql','shadercache'];
const valid=value=>({range:Object.hasOwn(RANGES,value?.range)?value.range:'hour',history:value?.history!==false,cookies:value?.cookies!==false,cache:value?.cache!==false});
const startOf=(range,now=Date.now())=>RANGES[range]===Infinity?0:now-RANGES[range];
// History entries from the range go; older ones stay.
function splitHistory(history,from){const keep=[],gone=[];for(const row of history||[])(Number(row?.visitedAt)>=from?gone:keep).push(row);return {keep,gone};}
function hostsOf(urls){const hosts=new Set();for(const url of urls){try{const u=new URL(url);if(/^https?:$/.test(u.protocol)&&u.hostname)hosts.add(u.hostname.toLowerCase());}catch{}if(hosts.size>=500)break;}return hosts;}
const cookieSite=c=>siteOf(String(c.domain||'').replace(/^\./,'').toLowerCase());
// One session's cookies and site data: everything, or only the given hosts' sites.
async function clearSite(ses,{all,hosts}){
 if(all){await ses.clearStorageData().catch(()=>{});await ses.clearAuthCache?.().catch(()=>{});return;}
 if(!hosts.size)return;const sites=new Set([...hosts].map(siteOf));
 let cookies=[];try{cookies=await ses.cookies.get({});}catch{}
 for(const c of cookies){if(!sites.has(cookieSite(c)))continue;const domain=String(c.domain||'').replace(/^\./,'');await ses.cookies.remove((c.secure?'https://':'http://')+domain+(c.path||'/'),c.name).catch(()=>{});}
 for(const host of hosts)for(const scheme of ['https://','http://'])await ses.clearStorageData({origin:scheme+host,storages:STORAGES}).catch(()=>{});
}
async function clearCache(ses){await ses.clearCache().catch(()=>{});await ses.clearCodeCaches?.({}).catch(()=>{});}
// The words for the confirmation and Settings (translated by the caller).
const LABELS={hour:'Last hour',day:'Last 24 hours',week:'Last 7 days',month:'Last 4 weeks',all:'All time'};
const ITEMS=[['history','History'],['cookies','Cookies and site data'],['cache','Cached images and files']];
module.exports={RANGES,valid,startOf,splitHistory,hostsOf,clearSite,clearCache,cookieSite,LABELS,ITEMS};
