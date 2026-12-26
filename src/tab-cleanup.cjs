// Tab clean-up (0.71): tabs you are probably done with. Rules first, on every Mac: the same page open twice, search
// results and sign-in or confirmation pages you left, error pages, and tabs not opened for a week. With Apple
// Intelligence (or Claude) the tabs you haven't looked at for a day are also read by title, and the ones that look
// finished are added with a short reason. Never: pinned tabs, Favorites, the tab you are on, tabs playing sound,
// "Never sleep" tabs, tabs with typed input, mail, chat, calendars, music, docs being edited.
const DAY=864e5;
const KEEP=/(^|\.)(mail\.google|outlook\.(live|office)|icloud|calendar\.google|docs\.google|sheets\.google|slides\.google|drive\.google|notion\.so|figma|linear\.app|github\.dev|slack|discord|web\.whatsapp|telegram|messenger|teams\.microsoft|meet\.google|zoom|spotify|music\.apple|music\.youtube|soundcloud|claude\.ai|chatgpt)\b/i;
const SEARCH=[[/(^|\.)google\.[a-z.]+$/,/^\/search/,'q'],[/(^|\.)bing\.com$/,/^\/search/,'q'],[/(^|\.)duckduckgo\.com$/,/^\/$/,'q'],[/(^|\.)search\.yahoo\.com$/,/^\/search/,'p'],[/(^|\.)yandex\.[a-z.]+$/,/^\/search/,'text'],[/(^|\.)ecosia\.org$/,/^\/search/,'q'],[/(^|\.)search\.brave\.com$/,/^\/search/,'q'],[/(^|\.)kagi\.com$/,/^\/search/,'q'],[/(^|\.)perplexity\.ai$/,/^\/search/,'q']];
const FINISHED=/(\/(thank-?you|thanks|order-?(confirmation|complete|received)|checkout\/(success|complete|thank)|success|confirmation|logged-?out|signed-?out|unsubscribe(d)?)\b)|[?&](status=success|order_complete)/i;
const FINISHED_TITLE=/^(thank you|thanks for|order (confirmed|received|complete)|you('| a)re (all )?set|you('| ha)ve been (logged|signed) out|unsubscribed|siparişiniz alındı|teşekkürler|çıkış yaptınız)/i;
function normal(url){try{const u=new URL(url);u.hash='';for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|si$|igshid$)/i.test(k))u.searchParams.delete(k);return u.href.replace(/\/$/,'');}catch{return String(url||'');}}
function isSearch(url){try{const u=new URL(url);return SEARCH.some(([host,p,key])=>host.test(u.hostname)&&p.test(u.pathname)&&u.searchParams.get(key));}catch{return false;}}
// Tabs that may be suggested at all.
function eligible(t,{activeId,space,inSpace=(x,s)=>x.space===s}={}){return !!t.url&&inSpace(t,space)&&!t.pinned&&!t.favoriteId&&t.id!==activeId&&!t.audible&&!t.keepAwake&&!t.dirty&&!t.pip&&!/^prism[-:]/.test(t.url)&&!(()=>{try{return KEEP.test(new URL(t.url).hostname);}catch{return true;}})();}
// Rule-based picks: [{id,reason}] with an English reason key the window translates.
function ruleCandidates(tabs,{now=Date.now(),activeId,space,inSpace,staleDays=7}={}){const out=new Map();const open=tabs.filter(t=>t.url&&(inSpace?inSpace(t,space):t.space===space));
 // Same page twice: keep the one used last (or the current one).
 const byUrl=new Map();for(const t of open){const k=normal(t.url);(byUrl.get(k)||byUrl.set(k,[]).get(k)).push(t);}
 for(const list of byUrl.values())if(list.length>1){list.sort((a,b)=>(b.id===activeId)-(a.id===activeId)||(b.lastUsed||0)-(a.lastUsed||0));for(const t of list.slice(1))if(eligible(t,{activeId,space,inSpace}))out.set(t.id,'Open twice');}
 for(const t of open){if(out.has(t.id)||!eligible(t,{activeId,space,inSpace}))continue;const idle=now-(t.lastUsed||now);
  if(t.error&&idle>10*60000)out.set(t.id,'Page didn\u2019t load');
  else if(isSearch(t.url)&&idle>2*3600000)out.set(t.id,'Search results');
  else if((FINISHED.test(t.url)||FINISHED_TITLE.test(String(t.title||'')))&&idle>3600000)out.set(t.id,'Finished page');
  else if(idle>staleDays*DAY)out.set(t.id,'Not opened in a week');}
 return [...out].map(([id,reason])=>({id,reason}));}
// Tabs worth asking the AI about: eligible, not already picked, idle for a day or more. Oldest first.
function askable(tabs,picked,{now=Date.now(),activeId,space,inSpace}={}){const have=new Set(picked.map(x=>x.id));return tabs.filter(t=>!have.has(t.id)&&eligible(t,{activeId,space,inSpace})&&now-(t.lastUsed||now)>DAY).sort((a,b)=>(a.lastUsed||0)-(b.lastUsed||0)).slice(0,40);}
// When to offer it without being asked: many tabs in the space, enough to close, at most once a day.
function shouldOffer({count,candidates,lastOffered=0,now=Date.now(),min=20}){return count>=min&&candidates>=5&&now-lastOffered>DAY;}
module.exports={ruleCandidates,askable,eligible,isSearch,normal,shouldOffer};
