// Apple sign-in from Safari. Apple locks the Apple Account "for security reasons" when it is signed in to from Prism,
// even with the right password and Prism's passkey shim, Shield and Chrome-shaped user agent out of the way, while the
// same account signs in fine in Safari on the same Mac. So, like Google sign-in (google-signin.cjs), the person brings
// the Apple sign-in they already have in Safari: after a confirmation, only apple.com and icloud.com cookies are copied
// from Safari's cookie file into Prism. Nothing in Safari changes, and no cookie value is logged or kept anywhere else.
// Reading Safari's cookies needs Full Disk Access, like Safari's bookmarks and history import.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');

const APPLE_HOST=/(^|\.)(apple\.com|icloud\.com)$/;
const isAppleHost=host=>APPLE_HOST.test(String(host||'').replace(/^\./,'').toLowerCase());
// The Apple Account session (idmsa / appleid) and Apple Music's own token.
const SIGN_IN=new Set(['myacinfo','media-user-token']);
const MAC_EPOCH=978307200;// 2001-01-01 in Unix seconds

function cookieFile(home=os.homedir()){
 return [path.join(home,'Library','Containers','com.apple.Safari','Data','Library','Cookies','Cookies.binarycookies'),
  path.join(home,'Library','Cookies','Cookies.binarycookies')].find(f=>{try{fs.statSync(f);return true;}catch{return false;}})||null;}

// Safari's Cookies.binarycookies: "cook", page count and page sizes (big-endian), then pages of little-endian cookie
// records. Each record holds flags, offsets to domain/name/path/value strings, and Mac-epoch expiry/creation doubles.
function parse(buffer){
 if(buffer.length<8||buffer.toString('latin1',0,4)!=='cook')throw Error('This is not a Safari cookie file.');
 const pages=buffer.readUInt32BE(4),sizes=[];let at=8;
 for(let i=0;i<pages;i++){sizes.push(buffer.readUInt32BE(at));at+=4;}
 const cookies=[];
 for(const size of sizes){const page=buffer.subarray(at,at+size);at+=size;if(page.length<8)continue;
  const count=page.readUInt32LE(4);
  for(let i=0;i<count;i++){const offset=page.readUInt32LE(8+i*4),record=page.subarray(offset);if(record.length<56)continue;
   const length=record.readUInt32LE(0),r=record.subarray(0,length),text=o=>{if(!o||o>=r.length)return '';const end=r.indexOf(0,o);return r.toString('utf8',o,end<0?r.length:end);};
   const flags=r.readUInt32LE(8);
   cookies.push({domain:text(r.readUInt32LE(16)),name:text(r.readUInt32LE(20)),path:text(r.readUInt32LE(24))||'/',value:text(r.readUInt32LE(28)),
    secure:!!(flags&1),httpOnly:!!(flags&4),expires:r.readDoubleLE(40)+MAC_EPOCH});}
 }
 return cookies;
}
async function read(home=os.homedir()){
 const file=cookieFile(home);if(!file)throw Error('Safari has no cookies to bring over.');
 let buffer;try{buffer=await fs.promises.readFile(file);}catch(error){if(error.code==='EPERM'||error.code==='EACCES')throw Object.assign(Error('Prism needs Full Disk Access to read Safari. Allow it in System Settings, then try again.'),{needsAccess:true});throw error;}
 return parse(buffer).filter(c=>isAppleHost(c.domain));
}
const signedIn=cookies=>cookies.some(c=>SIGN_IN.has(c.name));
// Safari cookies → Electron cookies. Expired ones are left out.
function toCookies(list,now=Date.now()){
 const cookies=[];let skipped=0;
 for(const c of list){
  if(!isAppleHost(c.domain)||!c.name||(c.expires&&c.expires<=now/1000)){skipped++;continue;}
  const host=c.domain.replace(/^\./,'');
  const cookie={url:'https://'+host+(c.path||'/'),name:c.name,value:c.value,path:c.path||'/',secure:c.secure,httpOnly:c.httpOnly};
  if(c.domain.startsWith('.'))cookie.domain=c.domain;if(c.expires)cookie.expirationDate=c.expires;cookies.push(cookie);
 }
 return {cookies,skipped};
}
// Copies Safari's Apple sign-in into a Prism session.
async function bring({ses,home=os.homedir()}){
 const list=await read(home);if(!signedIn(list))throw Error('You aren’t signed in to Apple Music or your Apple Account in Safari. Sign in at music.apple.com in Safari first.');
 const {cookies}=toCookies(list);let set=0;
 for(const cookie of cookies){try{await ses.cookies.set(cookie);set++;}catch{}}
 await ses.cookies.flushStore();return {cookies:set};
}
// Without Full Disk Access (macOS may not even let Prism be added to that list), Safari can hand over the sign-in
// itself: Prism asks Safari, through Apple Events, for its open music.apple.com tab's readable cookies and local
// storage, where Apple Music keeps its media-user-token. macOS asks once to let Prism control Safari, and Safari needs
// Develop → Allow JavaScript from Apple Events. Only that one Apple Music tab is read.
const TAB_CODE='JSON.stringify({cookie:document.cookie,storage:Object.fromEntries(Object.keys(localStorage).map(function(k){return [k,localStorage.getItem(k)];}))})';
const TAB_SCRIPT=`const s=Application('Safari');if(!s.running())JSON.stringify({error:'closed'});else{let tab=null;for(const w of s.windows()){try{for(const t of w.tabs()){if(String(t.url()||'').indexOf('https://music.apple.com/')===0){tab=t;break;}}}catch(e){}if(tab)break;}
 if(!tab)JSON.stringify({error:'notab'});else{let r;try{r=s.doJavaScript(${JSON.stringify(TAB_CODE)},{in:tab});JSON.stringify({result:r});}catch(e){JSON.stringify({error:'javascript',message:String(e)});}}}`;
const TAB_ERRORS={closed:'Open music.apple.com in Safari and sign in there first.',notab:'Open music.apple.com in Safari and sign in there first.',
 javascript:'In Safari, turn on Settings → Advanced → Show features for web developers, then choose Develop → Allow JavaScript from Apple Events, and try again.',
 automation:'Prism isn’t allowed to control Safari. Allow it in System Settings → Privacy & Security → Automation → Prism → Safari, then try again.'};
async function readSafariTab({exec=require('node:util').promisify(require('node:child_process').execFile)}={}){
 let out;try{({stdout:out}=await exec('/usr/bin/osascript',['-l','JavaScript','-e',TAB_SCRIPT],{timeout:30000,maxBuffer:4*1024*1024}));}
 catch(error){throw Error(/-1743|not allowed|Not authorized/i.test(String(error.stderr||error.message))?TAB_ERRORS.automation:'Prism couldn’t ask Safari for the sign-in.');}
 let reply;try{reply=JSON.parse(String(out).trim());}catch{throw Error('Prism couldn’t read Safari’s answer.');}
 if(reply.error)throw Error(reply.error==='javascript'&&!/Allow JavaScript|JavaScript from Apple Events/i.test(reply.message||'')?'Safari wouldn’t run the request: '+String(reply.message||'').slice(0,200):TAB_ERRORS[reply.error]||TAB_ERRORS.notab);
 let data;try{data=JSON.parse(reply.result);}catch{throw Error(TAB_ERRORS.javascript);}
 const storage={};for(const [k,v] of Object.entries(data?.storage||{}))if(typeof k==='string'&&typeof v==='string'&&k.length<300&&v.length<200000)storage[k]=v;
 const cookies=String(data?.cookie||'').split(/;\s*/).map(pair=>{const i=pair.indexOf('=');return i>0?{name:pair.slice(0,i).trim(),value:pair.slice(i+1)}:null;}).filter(c=>c&&c.name&&!/[\s;,]/.test(c.name));
 const signed=cookies.some(c=>c.name==='media-user-token')||Object.keys(storage).some(k=>/media-user-token/i.test(k));
 if(!signed)throw Error('You aren’t signed in to Apple Music in Safari. Sign in at music.apple.com in Safari first.');
 return {cookies,storage};
}
// Puts Safari's Apple Music sign-in into a Prism tab that shows music.apple.com, then reloads it.
async function applySafariTab({ses,wc,data,days=30}){
 const expirationDate=Math.floor(Date.now()/1000)+days*86400;let set=0;
 for(const c of data.cookies){try{await ses.cookies.set({url:'https://music.apple.com/',name:c.name,value:c.value,domain:'.apple.com',path:'/',secure:true,expirationDate});set++;}catch{}}
 await ses.cookies.flushStore();
 await wc.executeJavaScript(`((items)=>{for(const [k,v] of Object.entries(items))try{localStorage.setItem(k,v);}catch(e){}return true;})(${JSON.stringify(data.storage)})`);
 return {cookies:set,storage:Object.keys(data.storage).length};
}
// Apple's sign-in frame, where the lock happens: Prism offers Safari's sign-in instead.
function isSignInFrame(url){try{const u=new URL(url);return u.protocol==='https:'&&['idmsa.apple.com','authorize.music.apple.com'].includes(u.hostname);}catch{return false;}}
module.exports={APPLE_HOST,isAppleHost,cookieFile,parse,read,signedIn,toCookies,bring,isSignInFrame,readSafariTab,applySafariTab,TAB_SCRIPT};
