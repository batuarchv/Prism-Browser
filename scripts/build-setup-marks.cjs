// Draws the icons of the field sites (src/setup-catalog.cjs) that Simple Icons has a mark for, into src/setup-marks.cjs:
// the setup page shows them at once, like the fifty in setup-icons.js, while a site's own icon is still on its way.
// Simple Icons is CC0; a mark that carries a licence of its own is left out, and so is any name that only looks alike.
//   npm install --prefix /tmp/si simple-icons@16.42.0 && node scripts/build-setup-marks.cjs /tmp/si/node_modules/simple-icons
const fs=require('node:fs'),path=require('node:path');
const from=process.argv[2];if(!from){console.error('Give the path of the simple-icons package.');process.exit(2);}
const icons=Object.values(require(path.resolve(from))).filter(i=>i&&i.slug&&i.path&&(!i.license||i.license.type==='CC0-1.0')),version=require(path.resolve(from,'package.json')).version;
const C=require('../src/setup-catalog.cjs'),P=require('../src/setup-presets.js');
const norm=v=>C.strip(v).replace(/[^a-z0-9]+/g,'');
const byTitle=new Map(icons.map(i=>[norm(i.title),i])),bySlug=new Map(icons.map(i=>[i.slug,i]));
// A catalog key whose mark has another name there, and names that match a different product.
const ALIAS={steam:'steam',epicgames:'epicgames',gog:'gogdotcom',dim:'',x:'x',itch:'itchdotio',chesscom:'chessdotcom',lichess:'lichess',obs:'obsstudio',kofi:'kofi',roll20:'roll20',dndbeyond:'dungeonsanddragons',unitydocs:'unity',unityassets:'unity',unrealdocs:'unrealengine',godotdocs:'godotengine',
 twitchdash:'twitch',youtubestudio:'youtube',youtubemusic:'youtubemusic',applemusic:'applemusic',applepodcasts:'applepodcasts',kindle:'',lastfm:'lastdotfm',rym:'',imdbpro:'imdb',tmdb:'themoviedatabase',goodreads:'goodreads',
 blender:'blender',substance3d:'',lightroom:'',adobefonts:'adobefonts',adobecolor:'',adobeexpress:'',adobestock:'',adobeportfolio:'',frameio:'frameio',vimeo:'vimeo',spotifyartists:'spotify',spotifycreators:'spotify',ableton:'abletonlive',
 gitlab:'gitlab',vercel:'vercel',cloudflare:'cloudflare',cloudflareradar:'cloudflare',gcp:'googlecloud',colab:'googlecolab',dockerhub:'docker',k8sdocs:'kubernetes',terraformregistry:'terraform',reactdev:'react',tailwind:'tailwindcss',shadcn:'shadcnui',tsplayground:'typescript',
 appledev:'apple',appstoreconnect:'appstore',playconsole:'googleplay',androiddev:'android',reactnative:'react',pypi:'pypi',crates:'rust',docsrs:'docsdotrs',pkggodev:'go',devto:'devdotto',jwtio:'jsonwebtokens',
 ganalytics:'googleanalytics',searchconsole:'googlesearchconsole',googleads:'googleads',metaads:'meta',metabusiness:'meta',metaadlibrary:'meta',lookerstudio:'looker',googleflights:'',googlephotos:'googlephotos',googlebusiness:'',googleadmin:'',googlepatents:'',googletrends:'',merchantcenter:'',meet:'googlemeet',
 shopifyadmin:'shopify',sellercentral:'',quickbooks:'quickbooks',mathworks:'',wolframalpha:'wolfram',ankiweb:'anki',zotero:'zotero',mitocw:'',ycombinator:'ycombinator',stripe:'stripe',tiktokstudio:'tiktok',tiktokcreative:'tiktok',pinteresttrends:'pinterest',xpro:'x',
 hackthebox:'hackthebox',tryhackme:'tryhackme',portswigger:'portswigger',bbcsport:'',bbclearningenglish:'',f1:'f1',f1tv:'f1',nba:'nba',espn:'espn',garminconnect:'garmin',trainline:'trainline',raspberrypi:'raspberrypi',arduino:'arduino',autodesk:'autodesk',
 nytcooking:'',wsj:'',ft:'',who:'worldhealthorganization',nasaads:'',apod:'nasa',teded:'ted',scratch:'scratch',codeorg:'',edx:'edx',coursera:'coursera',notebooklm:'',perplexity:'perplexity',huggingface:'huggingface',kaggle:'kaggle',arxiv:'arxiv',overleaf:'overleaf',
 stackblitz:'stackblitz',codepen:'codepen',leetcode:'leetcode',postman:'postman',supabase:'supabase',firebase:'firebase',sentry:'sentry',jira:'jira',confluence:'confluence',trello:'trello',asana:'asana',airtable:'airtable',zoom:'zoom',teams:'',onedrive:'',slack:'',excel:'',word:'',powerpoint:'',powerbi:'',
 aws:'',azure:'',m365admin:'',entra:'',intune:'',mslearn:''};
const NEVER=new Set(['ludwig','glass','hex','front','clay','teal','core','later','going','punch','nature','science','toast','cara','layers','wave','square','ramp','gamma','ra','met','magma','flat','kit','booth','throne','luma','tally','contra','malt','mercury','dext','karbon','lever','ashby','apollo','gong','outreach','hunter','loom','simplify','blind','ada','apa','vin','sca','ideas','core','regrid','resy','meez','eater','food52','hevy','examine','wise','xe','nice','who','ft','epic','ets','later','buffer','bitly','miro','hbr','g2','sketchy','osmosis','kenhub','pathoma','doxy','cci','icd','irs','oyez','lii','pacer','justia','clio','wipo','boe','kap','edgar','fred','imf','oecd','nber','aea','ssrn','osf','core','scite','elicit','consensus','orcid','neb','idt','ptable','oeis','nlab','quanta','wokwi','kicad','lcsc','voron','grabcad','misumi','efunda','desmos','matweb','tindie','hackster','snapeda','falstad']);
const out={},seen=[];
for(const key of Object.keys(C.SITES)){if(Object.prototype.hasOwnProperty.call(P.SITES,key))continue;const site=C.SITES[key];let icon=null;
 if(Object.prototype.hasOwnProperty.call(ALIAS,key))icon=ALIAS[key]?bySlug.get(ALIAS[key]):null;
 else if(!NEVER.has(key)){icon=byTitle.get(norm(site.title))||null;
  // The same name is not always the same thing: the mark's own page has to be on the site's domain, or the key its slug.
  if(icon){const host=u=>{try{return new URL(u).hostname.split('.').slice(-2).join('.');}catch{return '';}};if(host(icon.source)!==host(site.url)&&icon.slug!==key&&norm(icon.title).length<7)icon=null;}}
 if(!icon)continue;out[key]=icon.hex.toLowerCase()+' '+icon.path;seen.push(key+'='+icon.slug);}
const text=`// Drawn icons for field sites (setup-catalog.cjs), made by scripts/build-setup-marks.cjs from Simple Icons ${version} (CC0 1.0).
// Do not edit: run the script again. The marks belong to their owners. Each value is the tile colour, then the path of a
// 24 x 24 mark; src() sets it on a 64 x 64 tile like the ones in setup-icons.js.
const ART=${JSON.stringify(out,null,0).replace(/","/g,'",\n"')};
const cache=new Map();
function src(key){if(!Object.prototype.hasOwnProperty.call(ART,key))return '';if(!cache.has(key)){const at=ART[key].indexOf(' '),hex=ART[key].slice(0,at),n=parseInt(hex,16),light=(.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255>.62;
  cache.set(key,'data:image/svg+xml,'+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='#"+hex+"'/><path fill='"+(light?'#111':'#fff')+"' transform='translate(14 14)scale(1.5)' d='"+ART[key].slice(at+1)+"'/></svg>"));}
 return cache.get(key);}
module.exports={KEYS:Object.keys(ART),src};
`;
fs.writeFileSync(path.join(__dirname,'../src/setup-marks.cjs'),text);
console.log(Object.keys(out).length+' marks, '+Math.round(text.length/1024)+' KB');if(process.argv.includes('--list'))console.log(seen.join(' '));
