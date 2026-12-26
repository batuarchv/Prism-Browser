// Reader view (0.45): the article of the page in a clean reading layout, like Safari Reader. The article is found by
// reader-extract.js in an isolated world of the page and drawn by reader.html from a tree of allowed elements, so no
// page script or markup reaches Prism. Links open in a tab (⌘-click: in the background).
// Since 0.63.1 Reader opens in Lens, laid out like a book in Apple Books (pages, a two-page spread when there is room,
// Books' themes and faces), and Apple Intelligence on this Mac tidies the article: it takes out leftovers that are not
// part of the story (sign-up boxes, "read more" lists, credits) and writes a short summary. The article shows at once;
// the tidy-up follows when the model answers, and nothing is sent anywhere else unless Claude is the chosen assistant.
// Open as tab in the Lens bar opens the page itself as a normal tab.
const fs=require('node:fs'),path=require('node:path');
const WORLD=1999;let source=null;
const script=call=>(source??=fs.readFileSync(path.join(__dirname,'reader-extract.js'),'utf8'))+'\n;'+call;
const FONTS=['newyork','system','athelas','charter','georgia','iowan','palatino','seravek'];
const THEMES=['auto','light','paper','sepia','focus','bold','gray','dark'];
function prefsOf(value={}){return {font:FONTS.includes(value.font)?value.font:'newyork',size:Number.isFinite(value.size)?Math.max(14,Math.min(30,Math.round(value.size))):19,theme:THEMES.includes(value.theme)?value.theme:'auto',width:['narrow','normal','wide'].includes(value.width)?value.width:'normal',layout:value.layout==='scroll'?'scroll':'pages',ai:value.ai!==false};}
// What Apple Intelligence sees: the article's top-level blocks as short plain text, numbered. Only the numbers of the
// blocks to leave out come back, so the model can never add or change words in the article.
function plain(node){if(typeof node==='string')return node;if(!Array.isArray(node))return '';const [tag,attrs,...kids]=node;if(tag==='img')return '[image'+(attrs?.alt?': '+attrs.alt:'')+']';return kids.map(plain).join('');}
// The on-device model reads about 4,000 tokens, so the text is kept short: the opening blocks (what a summary needs) a
// little longer, the rest just long enough to tell a story paragraph from a sign-up box.
function blocksOf(article){const all=(article.tree||[]).slice(0,120).map((node,i)=>({i,tag:Array.isArray(node)?node[0]:'text',text:plain(node).replace(/\s+/g,' ').trim()})).filter(b=>b.text);
 const rest=Math.max(0,all.length-8),each=rest?Math.max(48,Math.min(180,Math.floor(3000/rest))):180;
 return all.map((b,n)=>({...b,text:b.text.slice(0,n<8?320:each)}));}
// Never trust the model blindly: keep headings, keep the first three blocks, and never take out more than a third.
function tidyOf(article,result){const tree=article.tree||[];const keep=i=>i<3||/^h[1-6]$/.test(Array.isArray(tree[i])?tree[i][0]:'');
 let remove=[...new Set((Array.isArray(result?.remove)?result.remove:[]).map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<tree.length&&!keep(i)))];
 if(remove.length>Math.floor(tree.length/3))remove=remove.slice(-Math.floor(tree.length/3));
 const summary=String(result?.summary||'').replace(/\s+/g,' ').trim().slice(0,600);
 return {remove:remove.sort((a,b)=>a-b),summary};}
function createReader({WebContentsView,lens,surfaces,look,openURL,changed=()=>{},prefs=()=>({}),savePrefs=()=>{},tidy=null}){
 let shown=null;// {tab, view, article, tidy}
 async function run(wc,call){return wc.executeJavaScriptInIsolatedWorld(WORLD,[{code:script(call)}]);}
 // Cheap check for the address-bar button.
 async function probe(wc){try{return !!await run(wc,'PrismReader.probe(document)');}catch{return false;}}
 async function extract(wc){try{return await run(wc,'PrismReader.extract(document,location.href)');}catch{return null;}}
 function state(extra={}){return {article:shown?.article||null,tidy:shown?.tidy||null,url:shown?.url||'',prefs:prefsOf(prefs()),...look(),...extra};}
 function makeView(session){const view=new WebContentsView({webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false,session,spellcheck:false}});
  surfaces.register(view.webContents,{
   command:(name,value)=>{const mine=shown?.view===view;if(!mine)return;
    if(name==='close')close(shown.tab);
    else if(name==='open'&&typeof value?.url==='string'&&/^https?:\/\//i.test(value.url)){const tab=shown.tab;openURL(value.url,!!value.newTab,tab);if(!value.newTab)close(tab);}
    else if(name==='prefs'){const before=prefsOf(prefs());const next=prefsOf({...before,...value});savePrefs(next);if(next.ai&&!before.ai)refine(shown);}},
   ask:name=>name==='article'&&shown?.view===view?state():null});
  return view;}
 // Asks Apple Intelligence (or Claude, when chosen) to tidy the article. Quietly does nothing when no model is there.
 async function refine(entry){if(!entry||!tidy||entry.private||!prefsOf(prefs()).ai||entry.tidy||entry.tidying)return;const blocks=blocksOf(entry.article);if(blocks.length<4)return;
  entry.tidying=true;surfaces.send(entry.view.webContents,{type:'tidying'});
  // The blocks to leave out can arrive before the summary (0.70.2); the book is tidied then, and again with the summary.
  const early=part=>{if(shown!==entry||entry.tidy||!Array.isArray(part?.remove))return;surfaces.send(entry.view.webContents,{type:'tidy',tidy:tidyOf(entry.article,{remove:part.remove,summary:''})});};
  try{const result=await tidy({title:entry.article.title||'',site:entry.article.site||'',lang:entry.article.lang||'',blocks},early);if(shown!==entry)return;entry.tidy=tidyOf(entry.article,result);surfaces.send(entry.view.webContents,{type:'tidy',tidy:entry.tidy});}
  catch{if(shown===entry)surfaces.send(entry.view.webContents,{type:'tidy',tidy:null});}
  finally{entry.tidying=false;}}
 // Opens the tab's article in Lens. Returns {error} when the page has no article.
 async function open(tab){const wc=tab?.view?.webContents;if(!wc||wc.isDestroyed())return {error:'Open a page first.'};
  const article=await extract(wc);if(!article||article.chars<300||!article.tree?.length)return {error:'Reader isn’t available for this page.'};
  const l=lens?.();if(!l)return {error:'Reader closed.'};
  if(shown)close(shown.tab);
  const view=makeView(wc.session),entry={tab:tab.id,view,article,url:wc.getURL(),tidy:null,private:tab.space==='private'};shown=entry;
  const ready=view.webContents.loadFile(surfaces.page('reader.html')).catch(()=>{});
  const opened=l.openReader({view,url:entry.url,title:article.title||'',icon:/^https:\/\//.test(tab.icon||'')?tab.icon:'',closed:()=>{if(shown===entry){shown=null;changed(entry.tab);}}},tab.space);
  if(!opened){shown=null;if(!view.webContents.isDestroyed())view.webContents.close();return {error:'Reader isn’t available for this page.'};}
  await ready;if(shown!==entry)return {error:'Reader closed.'};
  surfaces.send(view.webContents,{type:'article',...state()});changed();refine(entry);return {ok:true};}
 function close(tabId){if(!shown||(tabId!=null&&shown.tab!==tabId))return;const entry=shown;shown=null;
  if(!lens?.()?.closeView?.(entry.view)&&!entry.view.webContents.isDestroyed())entry.view.webContents.close();changed(entry.tab);}
 function isOn(tabId){return !!shown&&shown.tab===tabId;}
 // Reader no longer draws over the tab; kept so layout() can call it.
 function place(){}
 function restyle(){if(shown&&!shown.view.webContents.isDestroyed())surfaces.send(shown.view.webContents,{type:'look',prefs:prefsOf(prefs()),...look()});}
 function destroy(){close();}
 return {open,close,isOn,probe,extract,place,restyle,destroy,view:()=>shown?.view||null,tidied:()=>shown?.tidy||null,prefs:()=>prefsOf(prefs())};
}
module.exports={createReader,prefsOf,tidyOf,blocksOf,FONTS,THEMES};
