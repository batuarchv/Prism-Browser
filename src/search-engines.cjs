// Default search engine (0.70): what a typed search in the address bar, Beam, "Search … for" in the page menu,
// prism://search and AppleScript open. Suggestions come from the same engine, so picking a private engine
// never sends typed text to Google; engines without a public suggestion feed simply show none.
const ENGINES={
 google:{name:'Google',search:'https://www.google.com/search?q=',suggest:(q,hl)=>'https://suggestqueries.google.com/complete/search?client=firefox&ie=utf-8&oe=utf-8&hl='+encodeURIComponent(hl||'en')+'&q='+q},
 bing:{name:'Bing',search:'https://www.bing.com/search?q=',suggest:q=>'https://api.bing.com/osjson.aspx?query='+q},
 duckduckgo:{name:'DuckDuckGo',search:'https://duckduckgo.com/?q=',suggest:q=>'https://duckduckgo.com/ac/?type=list&q='+q},
 brave:{name:'Brave Search',search:'https://search.brave.com/search?q=',suggest:q=>'https://search.brave.com/api/suggest?q='+q},
 ecosia:{name:'Ecosia',search:'https://www.ecosia.org/search?q=',suggest:q=>'https://ac.ecosia.org/autocomplete?type=list&q='+q},
 startpage:{name:'Startpage',search:'https://www.startpage.com/do/search?query='},
 kagi:{name:'Kagi',search:'https://kagi.com/search?q='},
 perplexity:{name:'Perplexity',search:'https://www.perplexity.ai/search?q='},
 yandex:{name:'Yandex',search:'https://yandex.com/search/?text=',suggest:q=>'https://suggest.yandex.com/suggest-ff.cgi?part='+q}
};
const IDS=Object.keys(ENGINES);
const engineOf=id=>ENGINES[id]||ENGINES.google;
const searchURL=(text,id)=>engineOf(id).search+encodeURIComponent(String(text||'').trim());
const suggestURL=(text,id,language)=>{const e=engineOf(id);return e.suggest?e.suggest(encodeURIComponent(String(text||'').trim()),language):null;};
// True when the address is a results page of any listed engine (used for "Paste and Search" and Beam's search row).
const isSearchURL=url=>typeof url==='string'&&IDS.some(id=>url.startsWith(ENGINES[id].search));
const engineName=id=>engineOf(id).name;
const homeOf=id=>new URL(engineOf(id).search).origin+'/';
module.exports={ENGINES,IDS,searchURL,suggestURL,isSearchURL,engineName,homeOf};
