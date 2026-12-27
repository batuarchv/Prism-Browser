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
// Apple's sign-in frame, where the lock happens: Prism offers Safari's sign-in instead.
function isSignInFrame(url){try{const u=new URL(url);return u.protocol==='https:'&&['idmsa.apple.com','authorize.music.apple.com'].includes(u.hostname);}catch{return false;}}
module.exports={APPLE_HOST,isAppleHost,cookieFile,parse,read,signedIn,toCookies,bring,isSignInFrame};
