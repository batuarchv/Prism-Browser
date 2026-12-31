// Auto-archive (0.32): an open tab you have not looked at for a while (Settings → Performance → Archive idle tabs) leaves
// the sidebar for the Archive, where one click brings it back. Only sleeping tabs qualify, so nothing awake, playing,
// edited or kept awake is ever closed; pinned tabs, favorites, split tabs and Private tabs are never archived.
const AFTER={off:0,'12h':12*3600000,day:24*3600000,week:7*24*3600000};
const LIMIT=300;
function archiveCandidates(tabs,{activeId,split=[],after,now=Date.now()}){
 const ms=AFTER[after]||0;if(!ms)return [];
 return tabs.filter(t=>t.url&&!t.view&&!t.pinned&&!t.favoriteId&&!t.keepAwake&&!t.audible&&t.space!=='private'&&t.id!==activeId&&!split.includes(t.id)&&Number.isFinite(t.lastUsed)&&now-t.lastUsed>=ms);
}
// Newest first; an address already in that space's archive moves to the top instead of appearing twice.
function addToArchive(list,tabs,now=Date.now()){
 const seen=new Set(),at=e=>(e.space||'personal')+' '+e.url;
 const added=tabs.filter(t=>!seen.has(at(t))&&seen.add(at(t))).map((t,i)=>({id:now.toString(36)+'-'+i+'-'+Math.random().toString(36).slice(2,7),url:t.url,title:String(t.customTitle||t.title||t.url).slice(0,300),space:t.space||'personal',at:now}));
 return [...added,...normalizeArchive(list).filter(e=>!seen.has(at(e)))].slice(0,LIMIT);
}
function normalizeArchive(list){
 if(!Array.isArray(list))return [];
 return list.filter(e=>e&&typeof e.id==='string'&&e.id.length<=64&&typeof e.url==='string'&&/^https?:\/\//i.test(e.url)&&e.url.length<=8192&&Number.isFinite(e.at)).map(e=>({id:e.id,url:e.url,title:String(e.title||e.url).slice(0,300),space:typeof e.space==='string'&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(e.space)?e.space:'personal',at:e.at})).slice(0,LIMIT);
}
// Tidy (0.46, ⌥⌘K or Beam): the tabs of this space you haven't looked at for half an hour go to the Archive at once,
// awake or asleep. What Tidy never takes: the tab you're on, split, pinned, favorites, kept-awake, playing, Private.
function tidyCandidates(tabs,{activeId,split=[],space,idle=30*60000,now=Date.now()}){
 return tabs.filter(t=>t.url&&t.space===space&&!t.pinned&&!t.favoriteId&&!t.keepAwake&&!t.audible&&t.space!=='private'&&t.id!==activeId&&!split.includes(t.id)&&now-(Number.isFinite(t.lastUsed)?t.lastUsed:0)>=idle);
}
module.exports={AFTER,LIMIT,archiveCandidates,addToArchive,normalizeArchive,tidyCandidates};
