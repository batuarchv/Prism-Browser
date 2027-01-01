// Export bookmarks (0.1 Beta): the file every browser reads ("Netscape bookmark file", the format Safari, Chrome,
// Firefox and Arc import). Favorites and Pinned become folders with those names, then the person's own folders in
// sidebar order. The bookmarks bar folder of the browser that imports it receives Favorites.
const esc=text=>String(text??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// The groups the Bookmarks pane and the export share: Favorites, Pinned, then folders. Empty groups are left out.
function groups(bookmarks=[],folders=[],names={}){
 const web=bookmarks.filter(b=>b&&/^https?:\/\//i.test(b.url||'')),out=[];
 const favorites=web.filter(b=>b.favorite),pinned=web.filter(b=>!b.favorite&&!b.folder);
 if(favorites.length)out.push({id:'favorites',name:names.favorites||'Favorites',items:favorites});
 if(pinned.length)out.push({id:'pinned',name:names.pinned||'Pinned',items:pinned});
 const order=[...folders.map(String),...web.map(b=>b.folder).filter(Boolean)].filter((f,i,a)=>a.indexOf(f)===i);
 for(const folder of order){const items=web.filter(b=>!b.favorite&&b.folder===folder);if(items.length)out.push({id:'folder:'+folder,name:folder,items});}
 return out;
}
function exportHTML(bookmarks,folders,{names={},now=Date.now()}={}){
 const stamp=Math.floor(now/1000),row=b=>`        <DT><A HREF="${esc(b.url)}" ADD_DATE="${Math.floor((Number(b.createdAt)||now)/1000)}">${esc(b.title||b.url)}</A>`;
 const body=groups(bookmarks,folders,names).map(g=>`    <DT><H3 ADD_DATE="${stamp}"${g.id==='favorites'?' PERSONAL_TOOLBAR_FOLDER="true"':''}>${esc(g.name)}</H3>\n    <DL><p>\n${g.items.map(row).join('\n')}\n    </DL><p>`).join('\n');
 return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<!-- This is an automatically generated file.\n     It will be read and overwritten.\n     DO NOT EDIT! -->\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${body}\n</DL><p>\n`;
}
const count=(bookmarks,folders)=>groups(bookmarks,folders).reduce((n,g)=>n+g.items.length,0);
module.exports={exportHTML,groups,count};
