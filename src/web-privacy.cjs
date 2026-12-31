// Two privacy basics every other browser has (0.70): HTTPS by default, and cookies from other sites blocked.
//
// HTTPS first. A page opened over http:// (a typed address, a link, a bookmark) is asked for over https:// first. When
// the secure version doesn't answer (no HTTPS, a certificate for another name, a timeout, or the site sends the visit
// straight back to http://), the plain page opens instead and that site is left alone for a week. Local addresses
// (localhost, .local, private IPs, single names such as "router") and addresses with their own port are never touched.
// Only the page itself is upgraded; Chromium already upgrades a secure page's own images and media.
//
// Cookies from other sites. A request a page makes to another site goes without that site's cookies, and the cookies
// it answers with are dropped; frames from another site can't read or write document.cookie either (shield-preload.cjs).
// "Another site" means another company's site: Google's, Microsoft's, Apple's, Meta's and a few others' own domains
// count as one site, so YouTube still knows your Google account. Sign-in, captcha and payment frames that only work
// with their cookies keep them (Sign in with Google on other sites, hCaptcha on Discord, Cloudflare's check, Stripe,
// PayPal). A site of your own choosing can be allowed from its site menu (settings.cookieSites).
const tld=(()=>{try{return require('tldts-experimental');}catch{return null;}})();

function host(url){try{const u=new URL(url);return /^(https?|wss?):$/.test(u.protocol)?u.hostname.toLowerCase().replace(/\.$/,''):'';}catch{return '';}}
const IP=/^(\d{1,3}\.){3}\d{1,3}$|^\[?[0-9a-f:]+\]?$/i;
// The registrable domain (example.co.uk for a.b.example.co.uk); the last two labels when the list isn't there.
function siteOf(name){if(!name||IP.test(name))return name;const d=tld?.getDomain(name,{allowPrivateDomains:true});return d||name.split('.').slice(-2).join('.');}

// One company's own domains count as one site.
const GROUPS={
 google:['youtube.com','youtu.be','youtube-nocookie.com','gstatic.com','googleusercontent.com','googleapis.com','gmail.com','ytimg.com','ggpht.com','googlevideo.com','withgoogle.com','blogger.com','google'],
 microsoft:['microsoft.com','live.com','microsoftonline.com','office.com','office.net','office365.com','sharepoint.com','onedrive.com','outlook.com','bing.com','xbox.com','skype.com','msn.com','azure.com','msauth.net','msftauth.net','live.net','cloud.microsoft','windows.net'],
 apple:['apple.com','icloud.com','mzstatic.com','apple-cloudkit.com','cdn-apple.com','icloud-content.com','apple.news'],
 meta:['facebook.com','fbcdn.net','fb.com','instagram.com','cdninstagram.com','messenger.com','whatsapp.com','whatsapp.net','threads.net','threads.com','meta.com','oculus.com'],
 discord:['discord.com','discordapp.com','discord.gg','discordapp.net','discord.media'],
 amazon:['amazon','primevideo.com','media-amazon.com','ssl-images-amazon.com','amazon-adsystem.com','twitch.tv','ttvnw.net','jtvnw.net'],
 x:['x.com','twitter.com','twimg.com','t.co'],
 github:['github.com','githubusercontent.com','githubassets.com','github.io'],
 spotify:['spotify.com','scdn.co','spotifycdn.com'],
 netflix:['netflix.com','nflxext.com','nflxvideo.net','nflximg.net','nflxso.net'],
 atlassian:['atlassian.com','atlassian.net','jira.com','trello.com','bitbucket.org'],
 slack:['slack.com','slack-edge.com','slack-imgs.com'],
 notion:['notion.so','notion.com','notion.site'],
 zoom:['zoom.us','zoom.com'],
 yandex:['yandex','ya.ru','yastatic.net']
};
const GROUP_OF=new Map();for(const [id,list] of Object.entries(GROUPS))for(const d of list)GROUP_OF.set(d,id);
// google.de, google.com.tr, amazon.co.uk, yandex.com.tr: every country domain of these belongs to the same group.
const BRAND=/^(google|amazon|yandex)\.((com?|co)\.)?[a-z]{2,3}$/;
function groupOf(site){const own=GROUP_OF.get(site);if(own)return own;const b=site.match(BRAND);return b?GROUP_OF.get(b[1])||site:site;}
const sameSite=(a,b)=>groupOf(siteOf(a))===groupOf(siteOf(b));

// Frames and requests that need their cookies wherever they are embedded.
// reCAPTCHA lives on www.google.com/recaptcha/; the rest of www.google.com is not let through.
const ALWAYS_PATH=url=>{try{const u=new URL(url);return u.hostname==='www.google.com'&&u.pathname.startsWith('/recaptcha/');}catch{return false;}};
const ALWAYS=/^(accounts\.google\.com|accounts\.youtube\.com|www\.recaptcha\.net|recaptcha\.net|appleid\.apple\.com|idmsa\.apple\.com|login\.microsoftonline\.com|login\.live\.com|([a-z0-9-]+\.)?hcaptcha\.com|challenges\.cloudflare\.com|js\.stripe\.com|m\.stripe\.network|hooks\.stripe\.com|([a-z0-9-]+\.)?paypal\.com|([a-z0-9-]+\.)?paypalobjects\.com|([a-z0-9-]+\.)?arkoselabs\.com|([a-z0-9-]+\.)?funcaptcha\.com)$/;

function createWebPrivacy({settings}){
 // ---- HTTPS first
 const fallback=new Map();// host → until (ms): sites whose secure version didn't work
 const pending=new Map();// webContents id → {host, http, at}: an upgrade on its way
 const WEEK=7*86400000;
 const local=name=>!name.includes('.')||IP.test(name)||/\.(local|localhost|test|internal|lan|home|arpa|example|invalid|onion)$/.test(name)||name==='localhost';
 const gaveUp=name=>{const until=fallback.get(name);if(!until)return false;if(until>Date.now())return true;fallback.delete(name);return false;};
 function forget(name){if(fallback.size>=2000)fallback.delete(fallback.keys().next().value);fallback.set(name,Date.now()+WEEK);}
 // Called for each main-frame request (blocker.cjs decide()). Returns {redirectURL} to upgrade, or null.
 function upgrade(details){
  if(settings().httpsFirst===false||details.resourceType!=='mainFrame'||details.method&&details.method!=='GET')return null;
  let u;try{u=new URL(details.url);}catch{return null;}if(u.protocol!=='http:'||u.port||u.username||u.password)return null;
  const name=u.hostname.toLowerCase();if(local(name)||gaveUp(name))return null;
  const id=details.webContentsId,was=pending.get(id);
  // The secure page sent the visit back to http://: the site wants plain HTTP, so it gets it.
  if(was&&was.host===name&&Date.now()-was.at<15000){pending.delete(id);forget(name);return null;}
  if(pending.size>=500)pending.delete(pending.keys().next().value);
  pending.set(id,{host:name,http:u.href,at:Date.now()});u.protocol='https:';return {redirectURL:u.href};
 }
 // A page failed to load (main.cjs pageFailed). If it was an upgrade, returns the http:// address to open instead.
 function failed(wcId,url,code){const was=pending.get(wcId);if(!was||code===-3)return null;let name='';try{const u=new URL(url);if(u.protocol!=='https:')return null;name=u.hostname.toLowerCase();}catch{return null;}
  if(name!==was.host)return null;pending.delete(wcId);forget(name);return was.http;}
 // The secure page loaded: the upgrade worked.
 function loaded(wcId,url){const was=pending.get(wcId);if(was&&host(url)===was.host&&url.startsWith('https:'))pending.delete(wcId);}

 // ---- Cookies from other sites
 const allowedHere=top=>{const list=settings().cookieSites;if(!Array.isArray(list)||!list.length)return false;const s=siteOf(top);return list.some(d=>d===s||top.endsWith('.'+d)||top===d);};
 // Whether a request (or frame) from `url` inside a page at `topUrl` goes without cookies.
 function blocks(url,topUrl){
  if(settings().blockThirdPartyCookies===false)return false;
  const target=host(url),top=host(topUrl);if(!target||!top||target===top)return false;
  if(sameSite(target,top)||ALWAYS.test(target)||ALWAYS_PATH(url)||allowedHere(top))return false;
  return true;
 }
 const topOf=details=>{const wc=details.webContents;try{return wc&&!wc.isDestroyed()?wc.getURL():'';}catch{return '';}};
 const drop=(headers,name)=>{let changed=false;for(const k of Object.keys(headers||{}))if(k.toLowerCase()===name){delete headers[k];changed=true;}return changed;};
 // onBeforeSendHeaders: the request's headers without Cookie, or null to leave them.
 function requestHeaders(details,headers=details.requestHeaders){if(details.resourceType==='mainFrame'||!blocks(details.url,topOf(details)))return null;const next={...headers};return drop(next,'cookie')?next:null;}
 // onHeadersReceived: the response's headers without Set-Cookie, or null to leave them.
 function responseHeaders(details){if(details.resourceType==='mainFrame'||!details.responseHeaders||!blocks(details.url,topOf(details)))return null;const next={...details.responseHeaders};return drop(next,'set-cookie')?next:null;}
 return {upgrade,failed,loaded,blocks,requestHeaders,responseHeaders,siteOf,sameSite,_fallback:fallback};
}
// Run in a blocked frame's own world before its scripts (shield-preload.cjs).
const NO_COOKIES=`(()=>{try{const d=Object.getOwnPropertyDescriptor(Document.prototype,'cookie');if(d&&d.configurable)Object.defineProperty(Document.prototype,'cookie',{get(){return '';},set(){},configurable:true,enumerable:d.enumerable});}catch{}try{Object.defineProperty(window,'cookieStore',{value:undefined,configurable:true});}catch{}})()`;
module.exports={createWebPrivacy,siteOf,groupOf,sameSite,NO_COOKIES};
