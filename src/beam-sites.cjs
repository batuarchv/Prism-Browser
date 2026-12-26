// Site shortcuts in Beam (0.70.2): "yt" opens YouTube, "ig" Instagram, "gh" GitHub; a word after the shortcut searches
// that site ("yt lofi", "wiki istanbul", "maps kadıköy"). Typing the start of a site's name works too ("youtu").
// Matching is local and instant; nothing is sent anywhere until you pick the row.
const SITES=[
 ['YouTube','https://www.youtube.com','https://www.youtube.com/results?search_query=',['yt','youtube']],
 ['YouTube Music','https://music.youtube.com','https://music.youtube.com/search?q=',['ytm','ytmusic']],
 ['Instagram','https://www.instagram.com','https://www.instagram.com/explore/search/keyword/?q=',['ig','insta','instagram']],
 ['GitHub','https://github.com','https://github.com/search?q=',['gh','github']],
 ['X','https://x.com','https://x.com/search?q=',['tw','twitter','xcom']],
 ['Facebook','https://www.facebook.com','https://www.facebook.com/search/top?q=',['fb','facebook']],
 ['Gmail','https://mail.google.com','https://mail.google.com/mail/u/0/#search/',['gm','gmail','mail']],
 // "google" opens Google itself (it used to find Google Maps by name). No search address: "google translate" stays an
 // ordinary search, so the suggestions for it still come.
 ['Google','https://www.google.com','',['google']],
 ['Google Maps','https://www.google.com/maps','https://www.google.com/maps/search/',['maps','gmaps']],
 ['Google Drive','https://drive.google.com','https://drive.google.com/drive/search?q=',['gd','drive']],
 ['Google Docs','https://docs.google.com/document','',['docs','gdocs']],
 ['Google Calendar','https://calendar.google.com','',['cal','gcal','calendar']],
 ['Google Translate','https://translate.google.com','https://translate.google.com/?op=translate&text=',['gt','translate','cevir']],
 ['WhatsApp','https://web.whatsapp.com','',['wa','whatsapp']],
 ['LinkedIn','https://www.linkedin.com','https://www.linkedin.com/search/results/all/?keywords=',['li','linkedin']],
 ['Reddit','https://www.reddit.com','https://www.reddit.com/search/?q=',['rd','reddit']],
 ['Netflix','https://www.netflix.com','https://www.netflix.com/search?q=',['nf','netflix']],
 ['Spotify','https://open.spotify.com','https://open.spotify.com/search/',['sp','spotify']],
 ['TikTok','https://www.tiktok.com','https://www.tiktok.com/search?q=',['tt','tiktok']],
 ['Pinterest','https://www.pinterest.com','https://www.pinterest.com/search/pins/?q=',['pin','pinterest']],
 ['Wikipedia','https://www.wikipedia.org','https://www.wikipedia.org/w/index.php?search=',['wiki','wp','wikipedia']],
 ['ChatGPT','https://chatgpt.com','https://chatgpt.com/?q=',['gpt','chatgpt']],
 ['Claude','https://claude.ai','https://claude.ai/new?q=',['cl','claude']],
 ['Figma','https://www.figma.com/files','',['fig','figma']],
 ['Notion','https://www.notion.so','',['notion']],
 ['Discord','https://discord.com/app','',['dc','discord']],
 ['Amazon','https://www.amazon.com','https://www.amazon.com/s?k=',['amz','amazon']],
 ['Twitch','https://www.twitch.tv','https://www.twitch.tv/search?term=',['twitch','ttv']],
 ['Behance','https://www.behance.net','https://www.behance.net/search/projects?search=',['behance']],
 ['Dribbble','https://dribbble.com','https://dribbble.com/search/',['dribbble']],
 ['Cosmos','https://www.cosmos.so','https://www.cosmos.so/search?q=',['cos','cosmos']],
 ['Are.na','https://www.are.na','https://www.are.na/search/',['arena']],
 ['Ekşi Sözlük','https://eksisozluk.com','https://eksisozluk.com/?q=',['eksi','ek']],
 ['Trendyol','https://www.trendyol.com','https://www.trendyol.com/sr?q=',['ty','trendyol']],
 ['Hepsiburada','https://www.hepsiburada.com','https://www.hepsiburada.com/ara?q=',['hb','hepsiburada']],
 ['sahibinden','https://www.sahibinden.com','https://www.sahibinden.com/arama?query_text=',['sahibinden','shb']],
].map(([name,url,search,keys])=>({name,url,search,keys}));
// Turkish users get the Turkish shops where a site has one.
const LOCAL={tr:{'https://www.amazon.com':['https://www.amazon.com.tr','https://www.amazon.com.tr/s?k=']}};
const fold=s=>String(s||'').replace(/[İI]/g,'i').replace(/ı/g,'i').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const KEYS=new Map();for(const s of SITES)for(const k of s.keys)KEYS.set(k,s);
function local(site,language){const l=LOCAL[language]?.[site.url];return l?{...site,url:l[0],search:l[1]}:site;}
// What Beam should offer for the text: {site, query} or null. A shortcut on its own opens the site; with words after it,
// and a search address, it searches there. The start of a site's name (three letters or more) opens it too, but that
// row (prefix) stays under the search row, so Return still searches for what you typed.
function siteFor(text,language='en'){const q=fold(text).trim();if(!q||q.length>200)return null;
 const space=q.indexOf(' '),head=space<0?q:q.slice(0,space),rest=space<0?'':String(text).trim().slice(String(text).trim().indexOf(' ')+1).trim();
 const exact=KEYS.get(head);
 if(exact&&(!rest||exact.search))return {site:local(exact,language),query:rest};
 if(!rest&&q.length>=3){const bare=q.replace(/[^a-z0-9]/g,'');const named=SITES.find(s=>fold(s.name).replace(/[^a-z0-9]/g,'').startsWith(bare));if(named)return {site:local(named,language),query:'',prefix:true};}
 return null;}
const searchAddress=(site,query)=>site.search+encodeURIComponent(query);
const hostOf=url=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
const pathOf=url=>{try{return new URL(url).pathname;}catch{return '/';}};
// A page of search results ("hello my name is - Google Search", a YouTube search): not the site itself, so Beam never
// offers one as the site to open or as an open tab of that site.
const SEARCH_PAGE=/^\/(?:search|results|s|sr|webhp|ara|arama)?\/?\?(?:[^#]*&)?(?:q|query|search_query|p|k|text|wd|term|keywords|query_text)=/i;
function isSearchPage(url){try{const u=new URL(url);return SEARCH_PAGE.test(u.pathname+u.search)||/^#search\//.test(u.hash);}catch{return false;}}
// Is this open page on the site? The same host, and where two sites share a host (Google and Google Maps) the one whose
// address is the longest start of the page's path. A search engine's results page is a search, not the engine: "google"
// does not switch to the tab of an old search. A site's own search page (YouTube results) is still that site.
const ENGINES=new Set(['google.com','bing.com','duckduckgo.com','search.yahoo.com','yandex.com','ecosia.org','search.brave.com','startpage.com']);
function onSite(url,site){if(!url||!site||hostOf(url)!==hostOf(site.url)||(ENGINES.has(hostOf(url))&&isSearchPage(url)))return false;
 const same=SITES.filter(s=>s.name===site.name||hostOf(s.url)===hostOf(site.url));if(same.length<2)return true;
 const path=pathOf(url),owner=same.filter(s=>path.startsWith(pathOf(s.url))).sort((a,b)=>pathOf(b.url).length-pathOf(a.url).length)[0];
 return owner?.name===site.name;}
module.exports={SITES,siteFor,searchAddress,hostOf,isSearchPage,onSite};
