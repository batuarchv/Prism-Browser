// Memory per tab (0.70): what each awake tab costs, read only when someone looks (the tab's right-click menu and
// Settings → System → Performance), so nothing runs in the background. Since 0.64 tabs of the same site share one
// process, so a shared process is split evenly between its tabs and the reading says how many share it.
function tabMemory(tabs,metrics){
 const bytes=new Map((metrics||[]).map(p=>[p.pid,(p.memory?.workingSetSize||0)*1024])),pids=new Map(),counts=new Map();
 for(const t of tabs){const wc=t.view?.webContents;if(!wc||wc.isDestroyed?.())continue;let pid=0;try{pid=wc.getOSProcessId();}catch{}if(!pid)continue;pids.set(t.id,pid);counts.set(pid,(counts.get(pid)||0)+1);}
 const out=new Map();
 for(const t of tabs){const pid=pids.get(t.id);if(!pid){out.set(t.id,{sleeping:!t.view,mb:0,shared:0});continue;}const n=counts.get(pid)||1;out.set(t.id,{sleeping:false,mb:Math.round((bytes.get(pid)||0)/n/1048576),shared:n>1?n:0});}
 return out;
}
// "142 MB", "About 90 MB · shares with 2 tabs", "Sleeping · no memory".
function memoryLabel(entry,T=s=>s){if(!entry)return '';if(entry.sleeping)return T('Sleeping · no memory');if(!entry.mb)return T('Memory: less than 1 MB');
 return entry.shared?T('Memory: about {mb} MB · shared by {n} tabs').replace('{mb}',entry.mb).replace('{n}',entry.shared):T('Memory: {mb} MB').replace('{mb}',entry.mb);}
// The heaviest awake tabs first, for Settings (title, site and reading; never Private's tabs, nor a locked space's).
function heaviest(tabs,metrics,limit=8,shown=()=>true){const m=tabMemory(tabs,metrics);return tabs.filter(t=>t.view&&t.space!=='private'&&shown(t)).map(t=>({id:t.id,title:t.customTitle||t.title||t.url||'',url:t.url||'',...m.get(t.id)})).filter(r=>!r.sleeping).sort((a,b)=>b.mb-a.mb).slice(0,limit);}
module.exports={tabMemory,memoryLabel,heaviest};
