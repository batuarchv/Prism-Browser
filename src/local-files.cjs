// Pages on this Mac (0.1 Beta): File → Open File…, a file dropped on the window, or an HTML or PDF file opened with
// Prism from the Finder. Prism only opens the files the person chose.
// A chosen file is not loaded with a file: address. It is served under an address of Prism's own,
// prism-file://<key>/<name>, where the key stands for the folder the file is in, so the pictures and styles saved
// beside a page load with it and a link to the next chapter works. Nothing outside that folder is served, a folder
// is never listed, and each page is its own origin, so a saved page can show a neighbouring picture but can't read
// it or any other file. Web pages and extensions can't make such addresses: the key comes from a secret kept here.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const SCHEME='prism-file';
const TYPES={html:'text/html',htm:'text/html',xhtml:'application/xhtml+xml',pdf:'application/pdf',txt:'text/plain',md:'text/plain',json:'application/json',xml:'text/xml',svg:'image/svg+xml',css:'text/css',js:'text/javascript',mjs:'text/javascript',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',ico:'image/x-icon',bmp:'image/bmp',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm',mov:'video/quicktime',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',webmanifest:'application/manifest+json',wasm:'application/wasm',csv:'text/csv'};
// What Open File offers and what a drop or the Finder may hand over: documents a browser shows.
const OPENABLE=['html','htm','xhtml','pdf','svg','txt','md','json','xml','png','jpg','jpeg','gif','webp','avif','mp4','webm','mov','mp3','m4a','wav'];
const ext=file=>path.extname(String(file||'')).slice(1).toLowerCase();
const typeOf=file=>TYPES[ext(file)]||'application/octet-stream';
const openable=file=>OPENABLE.includes(ext(file));
const isLocal=url=>typeof url==='string'&&url.startsWith(SCHEME+'://');
// A typed or dropped "file:" address or a plain path → the path, or '' when it is neither.
function pathFrom(input){const value=String(input||'').trim();if(!value)return '';
 if(/^file:\/\//i.test(value)){try{const u=new URL(value);if(u.hostname&&u.hostname!=='localhost')return '';return path.normalize(decodeURIComponent(u.pathname));}catch{return '';}}
 if(value.startsWith('~/'))return path.join(require('node:os').homedir(),value.slice(2));
 return path.isAbsolute(value)&&!/\s{2,}|\n/.test(value)?path.normalize(value):'';}
function createLocalFiles({file,real=p=>fs.realpathSync(p),stat=p=>fs.statSync(p)}={}){
 let data={secret:'',folders:[]};try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(typeof saved.secret==='string'&&Array.isArray(saved.folders))data={secret:saved.secret,folders:saved.folders.filter(f=>typeof f==='string').slice(-200)};}catch{}
 if(!/^[0-9a-f]{64}$/.test(data.secret))data.secret=crypto.randomBytes(32).toString('hex');
 const keyOf=folder=>crypto.createHmac('sha256',data.secret).update(folder).digest('hex').slice(0,24),roots=new Map(data.folders.map(f=>[keyOf(f),f]));
 const save=()=>{if(!file)return;try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify({secret:data.secret,folders:[...roots.values()].slice(-200)}),{mode:0o600});}catch{}};
 // The address for a file the person chose; its folder can be read from now on. '' when it is not a file.
 function grant(chosen){let full;try{full=real(chosen);if(!stat(full).isFile())return '';}catch{return '';}
  const folder=path.dirname(full),key=keyOf(folder);if(!roots.has(key)){roots.set(key,folder);save();}
  return SCHEME+'://'+key+'/'+encodeURIComponent(path.basename(full));}
 // The file behind an address, or null: only inside a folder that was opened, never above it, never through a link
 // that leads out of it.
 function resolve(url){let u;try{u=new URL(url);}catch{return null;}if(u.protocol!==SCHEME+':')return null;const root=roots.get(u.hostname);if(!root)return null;
  let rel;try{rel=decodeURIComponent(u.pathname);}catch{return null;}if(rel.includes('\0'))return null;
  const wanted=path.join(root,rel);if(wanted!==root&&!wanted.startsWith(root+path.sep))return null;
  try{const full=real(wanted);if(full!==root&&!full.startsWith(root+path.sep))return null;return stat(full).isFile()?full:null;}catch{return null;}}
 // The path an address stands for even when the file is gone (for the address field and "can't be found").
 function pathOf(url){try{const u=new URL(url);if(u.protocol!==SCHEME+':')return '';const root=roots.get(u.hostname);if(!root)return '';const wanted=path.join(root,decodeURIComponent(u.pathname));return wanted.startsWith(root+path.sep)?wanted:'';}catch{return '';}}
 const nameOf=url=>{const p=pathOf(url);if(p)return path.basename(p);try{return decodeURIComponent(new URL(url).pathname.split('/').pop()||'');}catch{return '';}};
 // A link from one local page to another stays in the tab when both are in the same opened folder.
 const sameFolder=(from,to)=>{try{const a=new URL(from),b=new URL(to);return a.protocol===SCHEME+':'&&b.protocol===SCHEME+':'&&a.hostname===b.hostname&&roots.has(a.hostname);}catch{return false;}};
 return {grant,resolve,pathOf,nameOf,sameFolder,known:url=>{try{return roots.has(new URL(url).hostname);}catch{return false;}}};
}
// Answers a request for a local address. Range requests let a video or a song seek. A file that is not there fails
// as a page that could not be reached, so the tab can say the file is missing.
function respond(files,request){
 const full=files.resolve(request.url);if(!full)return Response.error();
 const size=fs.statSync(full).size,type=typeOf(full),headers={'content-type':type+(/^text\/|javascript|json|xml/.test(type)?'; charset=utf-8':''),'accept-ranges':'bytes','cache-control':'no-store','x-content-type-options':'nosniff'};
 const range=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range')||'');let start=0,end=size-1,status=200;
 if(range&&(range[1]||range[2])){start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));end=range[1]&&range[2]?Math.min(Number(range[2]),size-1):size-1;if(start>end||start>=size)return new Response('',{status:416,headers:{'content-range':'bytes */'+size}});status=206;headers['content-range']=`bytes ${start}-${end}/${size}`;}
 headers['content-length']=String(end-start+1);
 if(request.method==='HEAD'||size===0)return new Response(null,{status,headers});
 return new Response(require('node:stream').Readable.toWeb(fs.createReadStream(full,{start,end})),{status,headers});
}
module.exports={createLocalFiles,respond,pathFrom,typeOf,openable,isLocal,SCHEME,OPENABLE};
