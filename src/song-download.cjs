// Save song as MP3 (0.64): the song on the open YouTube or SoundCloud page goes straight to Downloads as an MP3 with
// its title, artist and cover art, from Beam ("mp3"), the page's right-click menu or the File menu. It shows up in the
// Downloads list like any other file.
// How: yt-dlp fetches the best audio stream and its details, then ffmpeg writes the MP3 (an MP3 source is copied as is,
// anything else is encoded at LAME V0) with ID3 tags and a square cover. Neither ships with Prism: the first save puts
// the official yt-dlp release (checked against its SHA-256 list) and a static ffmpeg (unless one is already installed,
// e.g. by Homebrew) in Prism's own folder. yt-dlp is checked for a new release every few days, because YouTube changes
// often. YouTube's player code needs a JavaScript runtime: Deno or Node when one is installed, else one pinned Deno
// (src/deno-pin.json, scripts/pin-deno.cjs) set up on the first YouTube save. 0.1 Beta: Prism itself is no longer that
// runtime, because running Electron as plain Node (ELECTRON_RUN_AS_NODE) is switched off in release builds.
// The site's cookies are only used, from Prism's session for that site, when a first try asks for a sign-in.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib');const {fileWriter}=require('./file-writer.cjs');
const {spawn}=require('node:child_process');

const RECHECK_MS=3*24*36e5;
const YT_HOSTS=new Set(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com']);
const SC_HOSTS=new Set(['soundcloud.com','www.soundcloud.com','m.soundcloud.com']);
// SoundCloud paths that are a profile or list, not one track.
const SC_NOT_TRACK=new Set(['sets','likes','tracks','albums','reposts','popular-tracks','followers','following','comments','spotlight','toptracks','playlists','stations','sounds']);
const SC_RESERVED=new Set(['discover','stream','search','you','upload','charts','pages','settings','notifications','messages','feed','people','tags','terms-of-use','imprint','mobile','pro','artists','jobs','popular','signin']);

// The page's song as a clean link yt-dlp takes, or null. YouTube: watch, Shorts, YouTube Music and youtu.be links;
// SoundCloud: track pages (a secret track's token is kept).
function songURL(value){let u;try{u=new URL(String(value||''));}catch{return null;}if(!/^https?:$/.test(u.protocol))return null;
 const host=u.hostname.toLowerCase(),id=v=>/^[A-Za-z0-9_-]{11}$/.test(v||'')?v:null;
 if(YT_HOSTS.has(host)){let v=null;if(u.pathname==='/watch')v=id(u.searchParams.get('v'));else{const m=u.pathname.match(/^\/(shorts|live|embed)\/([^/?#]+)/);if(m)v=id(m[2]);}
  return v?{site:'youtube',url:(host==='music.youtube.com'?'https://music.youtube.com/watch?v=':'https://www.youtube.com/watch?v=')+v}:null;}
 if(host==='youtu.be'){const v=id(u.pathname.slice(1).split('/')[0]);return v?{site:'youtube',url:'https://www.youtube.com/watch?v='+v}:null;}
 if(SC_HOSTS.has(host)){const parts=u.pathname.split('/').filter(Boolean);
  if((parts.length===2||(parts.length===3&&/^s-[A-Za-z0-9]+$/.test(parts[2])))&&!SC_RESERVED.has(parts[0])&&!SC_NOT_TRACK.has(parts[1]))return {site:'soundcloud',url:'https://soundcloud.com/'+parts.map(encodeURIComponent).join('/').replace(/%25/g,'%')};
  return null;}
 if(host==='on.soundcloud.com'&&/^\/[A-Za-z0-9]+\/?$/.test(u.pathname))return {site:'soundcloud',url:u.origin+u.pathname};
 return null;}
// Whether to offer the command on this page: any song link, and any SoundCloud page (its player bar has a track).
function supports(value){if(songURL(value))return true;try{return SC_HOSTS.has(new URL(value).hostname.toLowerCase());}catch{return false;}}
// Download video or MP3 (0.65, ⇧⌘M): the biggest video on the page that is really shown, or null. A direct file link
// (not a blob or a stream list) can be saved as it is; everything else goes through yt-dlp with the page's address.
const VIDEO_PROBE=`(()=>{const list=[...document.querySelectorAll('video')].map(v=>{const r=v.getBoundingClientRect();return {v,area:Math.max(0,r.width)*Math.max(0,r.height)};}).filter(x=>x.area>80*60).sort((a,b)=>b.area-a.area);if(!list.length)return null;const v=list[0].v,src=v.currentSrc||v.src||v.querySelector('source[src]')?.src||'';return {count:list.length,src:/^https?:/i.test(src)?src:'',duration:Number.isFinite(v.duration)?v.duration:0};})()`;
// A video file address worth saving directly (an .mp4, .webm or .mov file, not an HLS/DASH list).
function directVideo(src){try{const u=new URL(src);return /^https?:$/.test(u.protocol)&&/\.(mp4|m4v|webm|mov)$/i.test(u.pathname)?u.href:null;}catch{return null;}}
// On a SoundCloud profile, list or stream page, the track in the player bar is the song that is meant.
const PLAYING=`(()=>{const a=document.querySelector('.playbackSoundBadge__titleLink,.playbackSoundBadge a[href]');return a?a.href:'';})()`;

// Titles as YouTube writes them: "Artist - Song (Official Video) [4K]" becomes artist "Artist", title "Song".
const NOISE=/\s*[([](?:official(?:\s+(?:music|lyrics?|audio|hd|4k))?\s*(?:video|audio|visuali[sz]er|lyric video|clip)?|(?:hd|hq|4k)(?:\s+(?:video|audio|remaster(?:ed)?))?|lyrics?(?:\s+video)?|audio(?:\s+only)?|visuali[sz]er|music\s+video|video\s*clip|clip\s+officiel|m\/?v|official)[)\]]/gi;
function clean(text){return String(text||'').replace(NOISE,'').replace(/\s{2,}/g,' ').replace(/\s+[|｜]\s+.*$/,'').trim();}
function tags(info={}){
 const uploader=String(info.uploader||info.channel||'').replace(/\s+-\s+Topic$/,'').replace(/VEVO$/,'').trim();
 let title=clean(info.track||info.title||''),artist=String(info.artist||(Array.isArray(info.artists)?info.artists.join(', '):'')||info.creator||'').trim();
 if(!artist&&!info.track){const m=title.match(/^(.+?)\s+[-–—]\s+(.+)$/);if(m){artist=m[1].trim();title=clean(m[2]);}}
 if(!artist)artist=uploader;
 title=title.replace(/^["“](.*)["”]$/,'$1').trim()||'Song';
 const year=String(info.release_year||'').match(/^\d{4}$/)?String(info.release_year):String(info.upload_date||'').slice(0,4).match(/^\d{4}$/)?.[0]||'';
 return {title:title.slice(0,200),artist:artist.slice(0,200),album:String(info.album||'').slice(0,200),year,genre:String((Array.isArray(info.genres)&&info.genres[0])||info.genre||'').slice(0,80)};}
// A name Finder, Windows and every music app accept.
function fileName(t){const base=(t.artist&&!t.title.toLowerCase().includes(t.artist.toLowerCase())?t.artist+' - '+t.title:t.title).normalize('NFC');
 return base.replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g,' ').replace(/^[.\s]+|[.\s]+$/g,'').replace(/\s{2,}/g,' ').slice(0,150).trim()||'Song';}
function uniqueFile(dir,name,ext){let file=path.join(dir,name+ext);for(let i=2;fs.existsSync(file);i++)file=path.join(dir,`${name} ${i}${ext}`);return file;}

// Prism's own cookies for the site, in the Netscape file format yt-dlp reads.
function cookieFile(cookies){const line=c=>{const domain=String(c.domain||'');const sub=domain.startsWith('.')||!c.hostOnly;return [(sub&&!domain.startsWith('.')?'.':'')+domain,sub?'TRUE':'FALSE',c.path||'/',c.secure?'TRUE':'FALSE',Math.floor(c.expirationDate||0),c.name,c.value].join('\t');};
 return '# Netscape HTTP Cookie File\n'+cookies.filter(c=>c&&c.name&&!/[\t\n]/.test(c.name+c.value)).map(line).join('\n')+'\n';}

function ffmpegArgs({input,cover,output,tags:t,copy,url}){
 const meta=[];for(const [k,v] of [['title',t.title],['artist',t.artist],['album',t.album],['date',t.year],['genre',t.genre],['comment',url]])if(v)meta.push('-metadata',`${k}=${v}`);
 return ['-hide_banner','-nostdin','-y','-loglevel','error','-i',input,...(cover?['-i',cover]:[]),'-map','0:a:0',...(cover?['-map','1:v:0','-c:v','mjpeg','-q:v','2','-vf',"crop='min(iw,ih)':'min(iw,ih)',scale='min(800,iw)':'min(800,ih)'",'-disposition:v:0','attached_pic','-metadata:s:v','title=Album cover','-metadata:s:v','comment=Cover (front)']:[]),
  ...(copy?['-c:a','copy']:['-c:a','libmp3lame','-q:a','0']),'-map_metadata','-1','-id3v2_version','3','-write_id3v1','1',...meta,'-progress','pipe:1','-f','mp3',output];}

// Runs a program; resolves with its output, rejects with its last error lines. onLine sees stdout line by line.
function run(file,args,{env,signal,onLine,cwd}={}){return new Promise((resolve,reject)=>{
 const child=spawn(file,args,{env,cwd,stdio:['ignore','pipe','pipe'],windowsHide:true});let out='',err='',rest='';
 const abort=()=>{try{child.kill('SIGTERM');}catch{}};if(signal){if(signal.aborted)abort();signal.addEventListener('abort',abort,{once:true});}
 child.stdout.on('data',d=>{const s=String(d);out=(out+s).slice(-200000);if(onLine){rest+=s;const lines=rest.split(/\r?\n|\r/);rest=lines.pop();for(const l of lines)onLine(l);}});
 child.stderr.on('data',d=>{err=(err+String(d)).slice(-8000);});
 child.on('error',reject);child.on('close',code=>{signal?.removeEventListener?.('abort',abort);if(signal?.aborted)return reject(Object.assign(Error('Canceled'),{canceled:true}));
  if(code===0)resolve(out);else reject(Object.assign(Error(err.trim().split('\n').filter(l=>!/^WARNING/.test(l)).slice(-3).join('\n')||`${path.basename(file)} exited with ${code}`),{code}));});});}

// yt-dlp and ffmpeg, set up on first use in Prism's folder (userData/tools).
function createTools({dir,fetch,platform=process.platform,arch=process.arch,env=process.env,now=Date.now}){
 const exe=platform==='win32'?'.exe':'';
 const ytAsset=platform==='darwin'?'yt-dlp_macos':platform==='win32'?(arch==='arm64'?'yt-dlp_arm64.exe':'yt-dlp.exe'):(arch==='arm64'?'yt-dlp_linux_aarch64':'yt-dlp_linux');
 const ffAsset=`ffmpeg-${platform}-${arch}`;
 let ytPromise=null,ffPromise=null;
 const ffmpegPin=()=>{try{return JSON.parse(fs.readFileSync(env.PRISM_FFMPEG_PIN||path.join(__dirname,'ffmpeg-pin.json'),'utf8'));}catch{return null;}};
 const denoPin=()=>{try{return JSON.parse(fs.readFileSync(env.PRISM_DENO_PIN||path.join(__dirname,'deno-pin.json'),'utf8'));}catch{return null;}};
 const denoTarget=platform==='linux'?`linux-${arch}-glibc`:`${platform}-${arch}`;
 async function json(url){const res=await fetch(url,{headers:{accept:'application/vnd.github+json','user-agent':'Prism'}});if(!res.ok)throw Error(`GitHub answered ${res.status}`);return res.json();}
 async function download(url,file,progress){const res=await fetch(url,{headers:{'user-agent':'Prism'}});if(!res.ok||!res.body)throw Error(`Download failed (${res.status})`);
  const total=Number(res.headers.get('content-length'))||0;let received=0;const part=file+'.part',out=fileWriter(part);
  try{for await(const chunk of res.body){received+=chunk.length;await out.write(chunk);progress?.(received,total);}await out.end();}
  catch(e){out.destroy();try{fs.unlinkSync(part);}catch{}throw e;}return part;}
 const readMeta=file=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return {};}};
 async function setupYtdlp(progress){fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'yt-dlp'+exe),metaFile=path.join(dir,'yt-dlp.json'),meta=readMeta(metaFile),have=fs.existsSync(file);
  if(env.PRISM_YTDLP)return env.PRISM_YTDLP;
  if(have&&now()-(meta.checkedAt||0)<RECHECK_MS)return file;
  try{const rel=await json('https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest');
   if(have&&rel.tag_name===meta.tag){fs.writeFileSync(metaFile,JSON.stringify({...meta,checkedAt:now()}));return file;}
   const asset=rel.assets?.find(a=>a.name===ytAsset),sums=rel.assets?.find(a=>a.name==='SHA2-256SUMS');if(!asset||!sums)throw Error('yt-dlp has no download for this computer');
   const list=await(await fetch(sums.browser_download_url,{headers:{'user-agent':'Prism'}})).text();const want=list.split('\n').map(l=>l.trim().split(/\s+/)).find(([,n])=>n===ytAsset)?.[0];
   const part=await download(asset.browser_download_url,file,progress);const got=crypto.createHash('sha256').update(fs.readFileSync(part)).digest('hex');
   if(!want||got!==want.toLowerCase()){fs.unlinkSync(part);throw Error('yt-dlp download did not match its checksum');}
   fs.chmodSync(part,0o755);fs.renameSync(part,file);fs.writeFileSync(metaFile,JSON.stringify({tag:rel.tag_name,checkedAt:now()}));return file;}
  catch(e){if(have)return file;throw e;}}
 function systemFfmpeg(){if(env.PRISM_FFMPEG)return env.PRISM_FFMPEG;
  const dirs=[...(platform==='darwin'?['/opt/homebrew/bin','/usr/local/bin']:[]),...String(env.PATH||'').split(path.delimiter)].filter(Boolean);
  for(const d of dirs){const f=path.join(d,'ffmpeg'+exe);try{fs.accessSync(f,fs.constants.X_OK);return f;}catch{}}return null;}
 async function setupFfmpeg(progress){const system=systemFfmpeg();if(system)return system;fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'ffmpeg'+exe);if(fs.existsSync(file))return file;
  // The ffmpeg-static project's builds (one file, LAME included). 0.1 Beta: one pinned release whose SHA-256 was recorded
  // at release time (src/ffmpeg-pin.json, scripts/pin-ffmpeg.cjs), never "latest" and never unchecked.
  const pin=ffmpegPin(),want=pin?.sha256?.[ffAsset];if(!want)throw Error('No ffmpeg download for this computer. Install it with “brew install ffmpeg” and try again.');
  const part=await download(`https://github.com/eugeneware/ffmpeg-static/releases/download/${encodeURIComponent(pin.tag)}/${ffAsset}.gz`,file,progress);
  const got=crypto.createHash('sha256').update(fs.readFileSync(part)).digest('hex');if(got!==want){fs.unlinkSync(part);throw Error('ffmpeg download did not match its checksum');}
  fs.writeFileSync(part+'.bin',zlib.gunzipSync(fs.readFileSync(part)));fs.unlinkSync(part);fs.renameSync(part+'.bin',part);
  fs.chmodSync(part,0o755);fs.renameSync(part,file);return file;}
 // yt-dlp's JavaScript runtime for YouTube, as {name, path}: PRISM_JS_RUNTIME ("deno:/path" or "node:/path"), an
 // installed Deno or Node, else Prism's own pinned Deno.
 function systemRuntime(){const forced=/^(deno|node):(.+)$/.exec(String(env.PRISM_JS_RUNTIME||''));if(forced)return {name:forced[1],path:forced[2]};
  const home=env.HOME||os.homedir();const dirs=[...(platform==='darwin'?['/opt/homebrew/bin','/usr/local/bin']:[]),...(home?[path.join(home,'.deno','bin')]:[]),...String(env.PATH||'').split(path.delimiter)].filter(Boolean);
  for(const name of ['deno','node'])for(const d of dirs){const f=path.join(d,name+exe);try{fs.accessSync(f,fs.constants.X_OK);if(fs.statSync(f).isFile())return {name,path:f};}catch{}}return null;}
 async function setupRuntime(progress){const system=systemRuntime();if(system)return system;fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'deno'+exe),metaFile=path.join(dir,'deno.json');
  const pin=denoPin(),want=pin?.sha256?.[denoTarget];
  if(fs.existsSync(file)&&(!want||readMeta(metaFile).version===pin.version))return {name:'deno',path:file};
  if(!want)throw Error('YouTube needs Deno or Node on this computer. Install one (for example “brew install deno”) and try again.');
  const part=await download(`https://registry.npmjs.org/@deno/${denoTarget}/-/${denoTarget}-${encodeURIComponent(pin.version)}.tgz`,file,progress);
  try{const tgz=fs.readFileSync(part);if(crypto.createHash('sha256').update(tgz).digest('hex')!==want)throw Error('Deno download did not match its checksum');
   const binary=untarFile(await new Promise((r,j)=>zlib.gunzip(tgz,(e,b)=>e?j(e):r(b))),'package/deno'+exe);if(!binary)throw Error('The Deno download has no program in it');
   fs.writeFileSync(part,binary,{mode:0o755});fs.chmodSync(part,0o755);fs.renameSync(part,file);fs.writeFileSync(metaFile,JSON.stringify({version:pin.version}));return {name:'deno',path:file};}
  catch(e){try{fs.unlinkSync(part);}catch{}throw e;}}
 // One setup at a time, shared by every save that waits for it; a failed setup is tried again next time.
 const once=(get,set,fn)=>progress=>{let p=get();if(!p){p=fn(progress).finally(()=>set(null));set(p);}return p;};
 let jsPromise=null;
 return {ytdlp:once(()=>ytPromise,v=>ytPromise=v,setupYtdlp),ffmpeg:once(()=>ffPromise,v=>ffPromise=v,setupFfmpeg),jsRuntime:once(()=>jsPromise,v=>jsPromise=v,setupRuntime),systemFfmpeg,systemRuntime};}

// One regular file out of a tar archive (ustar, as npm packs it), or null.
function untarFile(tar,name){for(let p=0;p+512<=tar.length;){const head=tar.subarray(p,p+512);if(head.every(b=>b===0))return null;
  const field=(a,b)=>head.subarray(a,b).toString('utf8').replace(/\0.*$/s,'');const size=parseInt(field(124,136).trim()||'0',8);if(!Number.isFinite(size)||size<0)return null;
  const prefix=field(345,500),entry=(prefix?prefix+'/':'')+field(0,100),type=field(156,157);
  if(entry===name&&(type==='0'||type===''))return p+512+size<=tar.length?Buffer.from(tar.subarray(p+512,p+512+size)):null;
  p+=512+Math.ceil(size/512)*512;}
 return null;}

const SIGN_IN=/sign in|log ?in|confirm (?:you|your age)|age[- ]restrict|inappropriate|members[- ]only|private video|cookies/i;

// A page that plays a plain audio file in an <audio> element (untitled.stream, Bandcamp-style players, podcasts…):
// the file is fetched as it is and written where yt-dlp would have put it, with the page's title, artist and cover.
async function fetchDirect({direct,tmp,fetch,signal,status}){
 status('Downloading',0,0);const res=await fetch(direct.url,{signal});if(!res?.ok)throw Error(`The site answered ${res?.status||'nothing'}`);
 const type=String(res.headers?.get?.('content-type')||'');if(/text\/html|json/i.test(type))throw Error('No audio was found on this page.');
 const total=Number(res.headers?.get?.('content-length'))||0,ext=/mpeg|mp3/i.test(type)||/\.mp3$/i.test(new URL(direct.url).pathname)?'mp3':(new URL(direct.url).pathname.match(/\.(m4a|aac|wav|flac|ogg|opus|webm|mp4)$/i)?.[1]||'audio').toLowerCase();
 const out=fileWriter(path.join(tmp,'audio.'+ext));let got=0;
 try{if(res.body&&res.body[Symbol.asyncIterator]){for await(const chunk of res.body){got+=chunk.length;await out.write(chunk);status('Downloading',got,total);}}
  else{const b=Buffer.from(await res.arrayBuffer());got=b.length;await out.write(b);}
  await out.end();}catch(e){out.destroy();throw signal?.aborted?Object.assign(Error('Canceled'),{canceled:true}):e;}
 fs.writeFileSync(path.join(tmp,'audio.info.json'),JSON.stringify({title:direct.title||'',track:direct.title||undefined,artist:direct.artist||undefined,uploader:direct.artist||'',album:direct.album||'',thumbnail:direct.cover||'',webpage_url:direct.page||'',acodec:ext==='mp3'?'mp3':''}));}
// The audio the page plays (or last played), with what the page says about it; null when there is none or it is a blob.
const AUDIO_PROBE=`(()=>{const list=[...document.querySelectorAll('audio')].filter(a=>/^https?:/i.test(a.currentSrc||a.src||''));if(!list.length)return null;
 const a=list.find(x=>!x.paused)||list.sort((x,y)=>(y.currentTime||0)-(x.currentTime||0))[0];const meta=p=>document.querySelector('meta[property="'+p+'"],meta[name="'+p+'"]')?.content||'';
 const ms=navigator.mediaSession&&navigator.mediaSession.metadata;const art=ms&&[...(ms.artwork||[])].pop();const desc=meta('og:description');
 return {src:a.currentSrc||a.src,title:(ms&&ms.title)||meta('og:title')||document.title,artist:(ms&&ms.artist)||(desc.match(/^(.+?)['’]s (?:track|song|project)/i)||[])[1]||meta('music:musician')||'',album:(ms&&ms.album)||'',cover:(art&&art.src)||meta('og:image'),page:location.href};})()`;
// yt-dlp's choice for a video: the highest resolution and frame rate, H.264 and AAC when they come in that size (so
// QuickTime and Photos play it), saved as MP4 with its title and details.
const VIDEO_ARGS=['-f','bv*+ba/b','-S','res,fps,vcodec:avc1,acodec:m4a','--merge-output-format','mp4','--embed-metadata'];
// One save, from a song link to an MP3 in the folder (kind 'video': the video as an MP4). status(text,received,total)
// reports progress.
async function saveSong({url,site,folder,tools,signal,status=()=>{},cookies=async()=>[],fetch,env=process.env,tmpRoot=os.tmpdir(),kind='audio',direct=null}){
 const tmp=fs.mkdtempSync(path.join(tmpRoot,'prism-song-'));
 try{
  status('Getting ready…',0,0);
  const setup=(what,size)=>(r,t)=>status('Getting ready…',r,t||size);
  const [ytdlp,ffmpeg]=await Promise.all([direct?null:tools.ytdlp(setup('yt-dlp',0)),tools.ffmpeg(setup('ffmpeg',0))]);if(signal?.aborted)throw Object.assign(Error('Canceled'),{canceled:true});
  // YouTube's player code needs a JavaScript runtime (see the top of this file); other sites don't.
  const runtime=!direct&&site==='youtube'&&tools.jsRuntime?await tools.jsRuntime(setup('JavaScript runtime',0)):null;if(signal?.aborted)throw Object.assign(Error('Canceled'),{canceled:true});
  const childEnv={...env,PYTHONIOENCODING:'utf-8'};delete childEnv.ELECTRON_RUN_AS_NODE;
  const video=kind==='video',stem=video?'video':'audio';
  const args=withCookies=>['--ignore-config','--no-playlist','--playlist-items','1',...(video?VIDEO_ARGS:['-f','bestaudio/best']),'--no-part','--no-mtime','--newline','--no-colors','--write-info-json','--no-write-playlist-metafiles','--ffmpeg-location',ffmpeg,
   ...(runtime?['--js-runtimes',runtime.name+':'+runtime.path]:[]),'--progress-template','download:PRISM %(progress.downloaded_bytes)s %(progress.total_bytes)s %(progress.total_bytes_estimate)s',
   ...(withCookies?['--cookies',path.join(tmp,'cookies.txt')]:[]),'-o',path.join(tmp,stem+'.%(ext)s'),'--',url];
  const onLine=line=>{const m=line.match(/^PRISM (\S+) (\S+) (\S+)/);if(!m)return;const n=v=>Number.isFinite(Number(v))?Number(v):0;status('Downloading',n(m[1]),n(m[2])||n(m[3]));};
  if(direct)await fetchDirect({direct,tmp,fetch,signal,status});
  else try{status('Downloading',0,0);await run(ytdlp,args(false),{env:childEnv,signal,onLine,cwd:tmp});}
  catch(e){if(e.canceled||!SIGN_IN.test(e.message))throw e;
   const jar=await cookies().catch(()=>[]);if(!jar.length)throw e;fs.writeFileSync(path.join(tmp,'cookies.txt'),cookieFile(jar),{mode:0o600});
   for(const f of fs.readdirSync(tmp))if(f.startsWith(stem+'.'))fs.rmSync(path.join(tmp,f),{force:true});
   await run(ytdlp,args(true),{env:childEnv,signal,onLine,cwd:tmp});}
  const files=fs.readdirSync(tmp),audio=files.find(f=>new RegExp('^'+stem+'\\.(?!info\\.json$)[a-z0-9]+$','i').test(f));if(!audio)throw Error(video?'No video was found on this page.':'No audio was found on this page.');
  let info={};try{info=JSON.parse(fs.readFileSync(path.join(tmp,stem+'.info.json'),'utf8'));}catch{}
  const t=tags(info),name=fileName(t);
  if(video){fs.mkdirSync(folder,{recursive:true});const final=uniqueFile(folder,fileName({title:String(info.title||'').trim()||t.title,artist:''}),path.extname(audio).toLowerCase());
   try{fs.renameSync(path.join(tmp,audio),final);}catch(e){if(e.code!=='EXDEV')throw e;fs.copyFileSync(path.join(tmp,audio),final);}
   return {path:final,name:path.basename(final),size:fs.statSync(final).size,tags:t};}
  // The cover: the largest square-ish picture yt-dlp lists, else its main thumbnail.
  let cover=null;const thumbs=Array.isArray(info.thumbnails)?info.thumbnails.filter(x=>/^https:/.test(x?.url||'')):[];
  const pick=thumbs.filter(x=>x.width&&x.height).sort((a,b)=>(b.width*b.height)-(a.width*a.height))[0]?.url||info.thumbnail||thumbs.at(-1)?.url;
  if(pick&&fetch){try{const res=await fetch(pick,{headers:{'user-agent':'Prism'}});if(res.ok){const buf=Buffer.from(await res.arrayBuffer());if(buf.length>500&&buf.length<15e6){cover=path.join(tmp,'cover.img');fs.writeFileSync(cover,buf);}}}catch{}}
  const duration=Number(info.duration)||0,copy=/\.mp3$/i.test(audio)||info.acodec==='mp3',out=path.join(tmp,'song.mp3');
  const convert=withCover=>run(ffmpeg,ffmpegArgs({input:path.join(tmp,audio),cover:withCover?cover:null,output:out,tags:t,copy,url:info.webpage_url||url}),{signal,cwd:tmp,
   onLine:l=>{const m=l.match(/^out_time_(?:us|ms)=(\d+)/);if(m&&duration)status('Converting to MP3',Math.min(99,Math.round(Number(m[1])/1e6/duration*100)),100);}});
  status('Converting to MP3',0,100);
  try{await convert(!!cover);}catch(e){if(e.canceled||!cover)throw e;await convert(false);}
  fs.mkdirSync(folder,{recursive:true});const final=uniqueFile(folder,name,'.mp3');
  try{fs.renameSync(out,final);}catch(e){if(e.code!=='EXDEV')throw e;fs.copyFileSync(out,final);}
  return {path:final,name:path.basename(final),size:fs.statSync(final).size,tags:t};}
 finally{fs.rmSync(tmp,{recursive:true,force:true});}}

// Prism's side: finds the song from a page (or a Downloads row to try again), keeps one save per song and shows each in
// the Downloads list. source: {url, title, session, playing()} where playing() reads the SoundCloud player bar.
function createSongDownloader({dir,fetch,folder,track,notify=()=>{}}){
 const tools=createTools({dir,fetch});const jobs=new Map();
 async function resolve(source){const direct=songURL(source.url);if(direct)return direct;
  if(supports(source.url)&&source.playing){try{return songURL(await source.playing());}catch{}}return null;}
 // any: a page that isn't YouTube or SoundCloud (a video on X, Vimeo, Instagram…) goes to yt-dlp by its address.
 async function start(source,{privateMode=false,kind='audio',any=false}={}){
  const video=kind==='video';let song=await resolve(source);
  if(source.direct?.url)song={site:'direct',url:source.direct.url};
  else if(!song&&any&&/^https?:\/\//i.test(String(source.url||'')))song={site:'web',url:String(source.url)};
  if(!song){notify(video?'There is no video on this page.':supports(source.url)?'Play a track first, then save it.':'There is no song on this page.');return null;}
  const key=kind+' '+song.url;
  if(jobs.has(key)){notify(video?'This video is already downloading.':'This song is already downloading.');return null;}
  const controller=new AbortController();const label=String((source.direct?(source.direct.artist?source.direct.artist+' - ':'')+source.direct.title:source.title)||(video?'Video':'Song')).replace(/\.mp3$/i,'').replace(/\s+[-–|]\s+YouTube( Music)?$/i,'').replace(/\s*\|[^|]*SoundCloud[^|]*$/i,'').replace(/^\(\d+\)\s*/,'').replace(/^(Stream|Listen to)\s+/i,'').trim().slice(0,140)||'Song';
  const handle=track({name:label+(video?'.mp4':'.mp3'),url:song.url,pageTitle:privateMode?'':String(source.title||''),mime:video?'video/mp4':'audio/mpeg',privateMode,cancel:()=>controller.abort(),
   // What Try again needs to save the same thing again (a video stays a video).
   again:{kind,any:!!any,...(source.direct?.url?{direct:{url:source.direct.url,title:source.direct.title||'',artist:source.direct.artist||'',album:source.direct.album||'',cover:source.direct.cover||'',page:source.direct.page||''}}:{})}});
  jobs.set(key,controller);
  const status=(text,received,total)=>handle.update({status:text,received:received||0,total:total||0});
  const jar=async()=>{let domains=song.site==='youtube'?['youtube.com','google.com']:song.site==='soundcloud'?['soundcloud.com']:[];if(song.site==='web')try{domains=[new URL(song.url).hostname.replace(/^www\./,'')];}catch{}const all=[];for(const domain of domains)all.push(...await source.session.cookies.get({domain}));return all;};
  try{const result=await saveSong({url:song.url,site:song.site,folder:folder(),tools,signal:controller.signal,status,cookies:source.session?jar:async()=>[],fetch:source.direct?.fetch||fetch,kind,direct:source.direct||null});
   handle.done('completed',{name:result.name,path:result.path,received:result.size,total:result.size});return result;}
  catch(e){handle.done(e.canceled?'cancelled':'interrupted',{received:0,total:0,error:String(e.message||e).slice(0,300)});if(!e.canceled)notify((video?'Couldn’t save the video: ':'Couldn’t save the song: ')+String(e.message||e).split('\n')[0].slice(0,160));return null;}
  finally{jobs.delete(key);}}
 return {start,cancelAll:()=>{for(const c of jobs.values())c.abort();}};}

module.exports={songURL,supports,tags,clean,fileName,cookieFile,ffmpegArgs,createTools,untarFile,saveSong,createSongDownloader,PLAYING,VIDEO_PROBE,AUDIO_PROBE,VIDEO_ARGS,directVideo};
