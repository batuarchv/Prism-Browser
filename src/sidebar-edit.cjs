// Sidebar editing helpers kept free of Electron so their rules are unit-tested.

// Tabs in the order the sidebar shows them: pinned first, favorite-bound tabs live in Favorites instead.
function visibleTabs(tabs,space,favoriteIds=new Set()){return tabs.filter(t=>t.space===space&&!favoriteIds.has(t.favoriteId)).map((t,i)=>({t,i})).sort((a,b)=>Number(!!b.t.pinned)-Number(!!a.t.pinned)||a.i-b.i).map(x=>x.t);}

// "Close other tabs" and "Close tabs below" never close pinned tabs, the chosen tab, or tabs in another space.
function closeTargets(tabs,id,mode,space,favoriteIds){
 const list=visibleTabs(tabs,space,favoriteIds),index=list.findIndex(t=>t.id===id);if(mode==='all')return list.filter(t=>!t.pinned).map(t=>t.id);if(index<0)return [];
 const pool=mode==='others'?list.filter(t=>t.id!==id):mode==='below'?list.slice(index+1):[];
 return pool.filter(t=>!t.pinned).map(t=>t.id);
}

// Library edits that can be undone keep a deep copy of the bookmarks and folders they replace.
function snapshotLibrary(library){return {bookmarks:library.bookmarks.map(b=>({...b})),folders:[...library.folders],folderIcons:{...library.folderIcons}};}
function restoreLibrary(library,snapshot){library.bookmarks=snapshot.bookmarks.map(b=>({...b}));library.folders=[...snapshot.folders];if(snapshot.folderIcons)library.folderIcons={...snapshot.folderIcons};return library;}
function deleteFolderWithBookmarks(library,folder){library.bookmarks=library.bookmarks.filter(b=>b.folder!==folder);library.folders=library.folders.filter(f=>f!==folder);if(library.folderIcons)delete library.folderIcons[folder];return library;}
// Undo puts back only what the edit took away (before: a snapshot taken just before it, after: one taken just after), so
// bookmarks added or changed in the meantime stay as they are.
function undoLibrary(library,before,after){
 const left=new Map(after.bookmarks.map(b=>[b.id,b]));
 before.folders.forEach((f,i)=>{if(after.folders.includes(f)||library.folders.includes(f))return;const prior=before.folders.slice(0,i).reverse().find(x=>library.folders.includes(x));library.folders.splice(prior===undefined?0:library.folders.indexOf(prior)+1,0,f);});
 for(const [f,icon] of Object.entries(before.folderIcons||{}))if(!(f in (after.folderIcons||{}))&&library.folders.includes(f)&&!library.folderIcons?.[f])library.folderIcons={...library.folderIcons,[f]:icon};
 before.bookmarks.forEach((b,i)=>{const now=library.bookmarks.find(x=>x.id===b.id),then=left.get(b.id);
  if(!then){if(now)return;const prior=before.bookmarks.slice(0,i).reverse().find(x=>library.bookmarks.some(y=>y.id===x.id));library.bookmarks.splice(prior?library.bookmarks.findIndex(x=>x.id===prior.id)+1:0,0,{...b});}
  else if(now&&then.folder!==b.folder&&now.folder===then.folder)now.folder=b.folder;});
 return library;}

module.exports={undoLibrary,visibleTabs,closeTargets,snapshotLibrary,restoreLibrary,deleteFolderWithBookmarks};
