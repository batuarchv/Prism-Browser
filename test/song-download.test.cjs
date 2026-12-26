const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const s=require('../src/song-download.cjs');

test('finds the song link on YouTube and SoundCloud pages',()=>{
 assert.deepEqual(s.songURL('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&t=42'),{site:'youtube',url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'});
 assert.equal(s.songURL('https://youtu.be/dQw4w9WgXcQ?si=x').url,'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 assert.equal(s.songURL('https://www.youtube.com/shorts/dQw4w9WgXcQ').url,'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 assert.equal(s.songURL('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD').url,'https://music.youtube.com/watch?v=dQw4w9WgXcQ');
 assert.equal(s.songURL('https://www.youtube.com/'),null);
 assert.equal(s.songURL('https://www.youtube.com/watch?v=short'),null);
 assert.deepEqual(s.songURL('https://soundcloud.com/artist-name/some-track?in=x/sets/y'),{site:'soundcloud',url:'https://soundcloud.com/artist-name/some-track'});
 assert.equal(s.songURL('https://soundcloud.com/artist/secret-track/s-AbC123').url,'https://soundcloud.com/artist/secret-track/s-AbC123');
 assert.equal(s.songURL('https://soundcloud.com/artist/sets/album'),null);
 assert.equal(s.songURL('https://soundcloud.com/discover/sets/new'),null);
 assert.equal(s.songURL('https://soundcloud.com/artist/likes'),null);
 assert.equal(s.songURL('https://example.com/watch?v=dQw4w9WgXcQ'),null);
 assert.equal(s.songURL('javascript:alert(1)'),null);
 assert.equal(s.supports('https://soundcloud.com/discover'),true);
 assert.equal(s.supports('https://www.youtube.com/'),false);
});

test('reads title and artist the way music apps want them',()=>{
 assert.deepEqual(s.tags({title:'Daft Punk - Get Lucky (Official Video) [4K]',uploader:'DaftPunkVEVO',upload_date:'20130419'}),{title:'Get Lucky',artist:'Daft Punk',album:'',year:'2013',genre:''});
 assert.equal(s.tags({title:'Lucky',track:'Lucky',artist:'Radiohead',album:'OK Computer',release_year:1997,uploader:'Radiohead - Topic'}).album,'OK Computer');
 assert.equal(s.tags({title:'Song name',uploader:'Sezen Aksu - Topic'}).artist,'Sezen Aksu');
 assert.equal(s.tags({title:'night drive (lyrics)',uploader:'someone'}).title,'night drive');
 assert.equal(s.fileName({title:'A/B: C?',artist:'X'}),'X - A B C');
 assert.equal(s.fileName({title:'X - Song',artist:'X'}),'X - Song');
 assert.equal(s.fileName({title:'...',artist:''}),'Song');
});

test('writes cookies in the Netscape format',()=>{
 const text=s.cookieFile([{domain:'.youtube.com',path:'/',secure:true,expirationDate:2000000000.5,name:'SID',value:'abc'},{domain:'soundcloud.com',hostOnly:true,path:'/',name:'oauth',value:'t'},{domain:'x.com',name:'bad\tname',value:'v'}]);
 assert.match(text,/^# Netscape HTTP Cookie File\n/);
 assert.match(text,/\.youtube\.com\tTRUE\t\/\tTRUE\t2000000000\tSID\tabc/);
 assert.match(text,/\nsoundcloud\.com\tFALSE\t\/\tFALSE\t0\toauth\tt/);
 assert.doesNotMatch(text,/bad/);
});

const hasFfmpeg=(()=>{try{execFileSync('ffmpeg',['-hide_banner','-encoders'],{stdio:'pipe'}).toString().includes('libmp3lame')||(()=>{throw 0;})();return true;}catch{return false;}})();

// A stand-in for yt-dlp: writes a short tone and its details, and asks for a sign-in until it gets cookies.
function fakeYtdlp(dir,{needCookies=false,ext='m4a'}={}){
 const audio=path.join(dir,'tone.'+ext);execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=440:duration=2','-c:a',ext==='mp3'?'libmp3lame':'aac','-y',audio]);
 const cover=path.join(dir,'cover.jpg');execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=red:s=1280x720','-frames:v','1','-y',cover]);
 const script=path.join(dir,'yt-dlp');
 fs.writeFileSync(script,`#!${process.execPath}
const fs=require('fs'),path=require('path');const a=process.argv.slice(2);
fs.writeFileSync(${JSON.stringify(path.join(dir,'args.json'))},JSON.stringify(a));
if(${needCookies}&&!a.includes('--cookies')){console.error('ERROR: [youtube] x: Sign in to confirm you’re not a bot');process.exit(1);}
const out=a[a.indexOf('-o')+1].replace('%(ext)s',${JSON.stringify(ext)});
console.log('PRISM 1000 NA 4000');fs.copyFileSync(${JSON.stringify(audio)},out);console.log('PRISM 4000 4000 NA');
fs.writeFileSync(out.replace(/\\.[a-z0-9]+$/,'.info.json'),JSON.stringify({title:'Tester - Tone Song (Official Audio)',uploader:'Tester',duration:2,upload_date:'20240102',webpage_url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',thumbnails:[{url:'https://img.example/cover.jpg',width:1280,height:720}]}));
`,{mode:0o755});
 return {script,cover};}

test('saves an MP3 with tags and a square cover',{skip:!hasFfmpeg&&'ffmpeg with LAME is not installed'},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-test-')),folder=path.join(dir,'Downloads');
 const {script,cover}=fakeYtdlp(dir,{needCookies:true});
 const tools={ytdlp:async()=>script,ffmpeg:async()=>'ffmpeg'};const seen=[];
 const fetch=async url=>{assert.equal(url,'https://img.example/cover.jpg');const b=fs.readFileSync(cover);return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const result=await s.saveSong({url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',site:'youtube',folder,tools,fetch,tmpRoot:dir,status:(...a)=>seen.push(a),cookies:async()=>[{domain:'.youtube.com',path:'/',secure:true,name:'SID',value:'1'}]});
 assert.equal(result.name,'Tester - Tone Song.mp3');assert.ok(fs.existsSync(result.path));
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',result.path]).toString());
 assert.equal(probe.format.format_name,'mp3');assert.equal(probe.format.tags.title,'Tone Song');assert.equal(probe.format.tags.artist,'Tester');assert.equal(probe.format.tags.date,'2024');
 const pic=probe.streams.find(x=>x.codec_type==='video');assert.ok(pic,'cover attached');assert.equal(pic.width,pic.height);
 assert.ok(seen.some(([t,r,n])=>t==='Downloading'&&r===4000&&n===4000));
 const args=JSON.parse(fs.readFileSync(path.join(dir,'args.json'),'utf8'));assert.ok(args.includes('--cookies'));assert.ok(args.includes('--no-playlist'));
 assert.ok(!fs.readdirSync(dir).some(f=>f.startsWith('prism-song-')),'temporary folder removed (cookies with it)');
 // A second save of the same song does not overwrite the first.
 const again=await s.saveSong({url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',site:'youtube',folder,tools,tmpRoot:dir,cookies:async()=>[{domain:'.youtube.com',name:'SID',value:'1'}]});
 assert.equal(again.name,'Tester - Tone Song 2.mp3');
});

test('an MP3 source is copied, not encoded again',{skip:!hasFfmpeg&&'ffmpeg with LAME is not installed'},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-test-')),{script}=fakeYtdlp(dir,{ext:'mp3'});
 const result=await s.saveSong({url:'https://soundcloud.com/a/b',site:'soundcloud',folder:dir,tools:{ytdlp:async()=>script,ffmpeg:async()=>'ffmpeg'},tmpRoot:dir});
 assert.ok(s.ffmpegArgs({input:'a',output:'b',tags:{title:'t'},copy:true}).join(' ').includes('-c:a copy'));
 assert.ok(fs.statSync(result.path).size>1000);
});

test('without a sign-in to give, the site’s message is shown',{skip:!hasFfmpeg&&'ffmpeg with LAME is not installed'},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-test-')),{script}=fakeYtdlp(dir,{needCookies:true});
 await assert.rejects(s.saveSong({url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',site:'youtube',folder:dir,tools:{ytdlp:async()=>script,ffmpeg:async()=>'ffmpeg'},tmpRoot:dir}),/Sign in to confirm/);
});

test('sets up yt-dlp once, checks its checksum and reuses it',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-tools-')),binary=Buffer.from('#!/bin/sh\necho yt\n'),sum=require('node:crypto').createHash('sha256').update(binary).digest('hex');
 let calls=0,clock=1e12;const body=b=>({ok:true,headers:new Map([['content-length',String(b.length)]]),body:(async function*(){yield b;})(),text:async()=>String(b)});
 const fetch=async url=>{calls++;if(url.includes('/releases/latest'))return {ok:true,json:async()=>({tag_name:'2026.12.01',assets:[{name:'yt-dlp_macos',browser_download_url:'https://dl/yt'},{name:'SHA2-256SUMS',browser_download_url:'https://dl/sums'}]})};
  if(url==='https://dl/sums')return body(Buffer.from(`${sum}  yt-dlp_macos\nffff  yt-dlp.exe\n`));if(url==='https://dl/yt')return body(binary);throw Error('unexpected '+url);};
 const tools=s.createTools({dir,fetch,platform:'darwin',arch:'arm64',env:{},now:()=>clock});
 const [a,b]=await Promise.all([tools.ytdlp(),tools.ytdlp()]);assert.equal(a,b);assert.equal(calls,3);assert.equal(fs.readFileSync(a,'utf8'),String(binary));
 assert.ok(fs.statSync(a).mode&0o100);
 await tools.ytdlp();assert.equal(calls,3,'no network within three days');
 clock+=4*24*36e5;await tools.ytdlp();assert.equal(calls,4,'same release: only the release is checked');
 const bad=s.createTools({dir:fs.mkdtempSync(path.join(os.tmpdir(),'song-tools-')),fetch:async url=>url.includes('sums')?body(Buffer.from('0000  yt-dlp_macos')):fetch(url),platform:'darwin',arch:'arm64',env:{}});
 await assert.rejects(bad.ytdlp(),/checksum/);
 assert.equal(s.createTools({dir,fetch,platform:'darwin',env:{PRISM_FFMPEG:'/x/ffmpeg'}}).systemFfmpeg(),'/x/ffmpeg');
});

test('Prism side: one row per save, the player bar on SoundCloud, failures shown',async t=>{
 const rows=[],notes=[];const track=o=>{const row={...o,updates:[]};rows.push(row);return {update:p=>row.updates.push(p),done:(state,p)=>Object.assign(row,p,{state})};};
 // 0.1 Beta: ffmpeg comes from a pinned release (src/ffmpeg-pin.json, written at release time); a fixture pin lets setup reach the network here.
 const pin=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'ffpin-')),'pin.json');fs.writeFileSync(pin,JSON.stringify({tag:'b0',sha256:{[`ffmpeg-${process.platform}-${process.arch}`]:'0'.repeat(64)}}));const oldPin=process.env.PRISM_FFMPEG_PIN;process.env.PRISM_FFMPEG_PIN=pin;
 t.after(()=>{if(oldPin===undefined)delete process.env.PRISM_FFMPEG_PIN;else process.env.PRISM_FFMPEG_PIN=oldPin;});
 const d=s.createSongDownloader({dir:os.tmpdir(),fetch:async()=>{throw Error('offline');},folder:()=>os.tmpdir(),track,notify:m=>notes.push(m)});
 assert.equal(await d.start({url:'https://example.com/'}),null);assert.match(notes.pop(),/no song/);
 assert.equal(await d.start({url:'https://soundcloud.com/discover',playing:async()=>''}),null);assert.match(notes.pop(),/Play a track/);
 assert.equal(await d.start({url:'https://soundcloud.com/discover',title:'Stream Artist - Song | Listen online for free on SoundCloud',playing:async()=>'https://soundcloud.com/artist/song'}),null);
 assert.equal(rows[0].url,'https://soundcloud.com/artist/song');assert.equal(rows[0].name,'Artist - Song.mp3');assert.equal(rows[0].state,'interrupted');assert.match(notes.pop(),/Couldn’t save the song: offline/);
});

test('saves the page’s video as an MP4 in the best quality (0.65)',{skip:!hasFfmpeg&&'ffmpeg with LAME is not installed'},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-test-')),{script}=fakeYtdlp(dir,{ext:'mp4'});
 const result=await s.saveSong({url:'https://x.com/user/status/1',site:'web',folder:path.join(dir,'Downloads'),tools:{ytdlp:async()=>script,ffmpeg:async()=>'ffmpeg'},tmpRoot:dir,kind:'video'});
 assert.equal(result.name,'Tester - Tone Song (Official Audio).mp4','the whole title, not the music tags');
 const args=JSON.parse(fs.readFileSync(path.join(dir,'args.json'),'utf8'));
 assert.deepEqual(args.slice(args.indexOf('-f'),args.indexOf('-f')+2),['-f','bv*+ba/b']);assert.ok(args.includes('--merge-output-format'));assert.ok(!args.includes('bestaudio/best'));
 assert.equal(s.directVideo('https://cdn.example/v/clip.mp4?sig=1'),'https://cdn.example/v/clip.mp4?sig=1');
 assert.equal(s.directVideo('https://cdn.example/v/master.m3u8'),null);assert.equal(s.directVideo('blob:https://x.com/abc'),null);
});

test('Prism side: video from any site, its own row and its own messages (0.65)',async()=>{
 const rows=[],notes=[];const track=o=>{const row={...o};rows.push(row);return {update:()=>{},done:(state,p)=>Object.assign(row,p,{state})};};
 const d=s.createSongDownloader({dir:os.tmpdir(),fetch:async()=>{throw Error('offline');},folder:()=>os.tmpdir(),track,notify:m=>notes.push(m)});
 assert.equal(await d.start({url:'about:blank'},{kind:'video',any:true}),null);assert.match(notes.pop(),/no video/);
 await d.start({url:'https://vimeo.com/123',title:'Clip'},{kind:'video',any:true});
 assert.equal(rows[0].url,'https://vimeo.com/123');assert.equal(rows[0].name,'Clip.mp4');assert.equal(rows[0].mime,'video/mp4');assert.match(notes.pop(),/Couldn’t save the video/);
});

test('a plain <audio> file on any page is saved with the page’s title, artist and cover (0.65.1)',{skip:!hasFfmpeg&&'ffmpeg with LAME is not installed'},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-test-')),{cover}=fakeYtdlp(dir,{ext:'mp3'}),tone=fs.readFileSync(path.join(dir,'tone.mp3')),pic=fs.readFileSync(cover);
 const seen=[];const fetch=async url=>{seen.push(url);const b=url.includes('art')?pic:tone;return {ok:true,headers:new Map([['content-type',url.includes('art')?'image/jpeg':'audio/mpeg'],['content-length',String(b.length)]]),body:(async function*(){yield b;})(),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const result=await s.saveSong({url:'https://sb.untitled.stream/x.mp3?token=1',site:'direct',folder:path.join(dir,'Downloads'),tools:{ytdlp:async()=>{throw Error('yt-dlp is not needed');},ffmpeg:async()=>'ffmpeg'},fetch,tmpRoot:dir,
  direct:{url:'https://sb.untitled.stream/x.mp3?token=1',title:'TINYDESKVNECK',artist:'underlyingsymptoms',cover:'https://sb.untitled.stream/art.jpg',page:'https://untitled.stream/library/track/1'}});
 assert.equal(result.name,'underlyingsymptoms - TINYDESKVNECK.mp3');
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',result.path]).toString());
 assert.equal(probe.format.tags.title,'TINYDESKVNECK');assert.equal(probe.format.tags.artist,'underlyingsymptoms');assert.ok(probe.streams.some(x=>x.codec_type==='video'),'cover attached');
 assert.deepEqual(seen,['https://sb.untitled.stream/x.mp3?token=1','https://sb.untitled.stream/art.jpg']);
});

// 0.1 Beta: Prism no longer runs itself as Node for yt-dlp (the RunAsNode fuse is off in release builds).
test('YouTube saves get a JavaScript runtime, other sites none, and Prism is never run as Node',{skip:!hasFfmpeg&&'ffmpeg with LAME is not installed'},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-test-')),{script}=fakeYtdlp(dir,{needCookies:true});let asked=0;
 const tools={ytdlp:async()=>script,ffmpeg:async()=>'ffmpeg',jsRuntime:async()=>{asked++;return {name:'deno',path:'/opt/deno'};}};
 await assert.rejects(s.saveSong({url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',site:'youtube',folder:dir,tools,tmpRoot:dir,env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}}),/Sign in to confirm/);
 let args=JSON.parse(fs.readFileSync(path.join(dir,'args.json'),'utf8'));assert.equal(args[args.indexOf('--js-runtimes')+1],'deno:/opt/deno');assert.equal(asked,1);
 assert.ok(!fs.readFileSync(path.join(__dirname,'..','src','song-download.cjs'),'utf8').includes("ELECTRON_RUN_AS_NODE:'1'"));
 await s.saveSong({url:'https://soundcloud.com/a/b',site:'soundcloud',folder:dir,tools,tmpRoot:dir}).catch(()=>{});
 args=JSON.parse(fs.readFileSync(path.join(dir,'args.json'),'utf8'));assert.ok(!args.includes('--js-runtimes'));assert.equal(asked,1);
});

test('sets up the pinned Deno from its npm package when no Deno or Node is installed',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'song-deno-')),pkg=path.join(dir,'src','package');fs.mkdirSync(pkg,{recursive:true});
 fs.writeFileSync(path.join(pkg,'README.md'),'deno');fs.writeFileSync(path.join(pkg,'deno'),'#!/bin/sh\necho deno\n');
 const tgz=path.join(dir,'deno.tgz');execFileSync('tar',['czf',tgz,'-C',path.join(dir,'src'),'package']);const bytes=fs.readFileSync(tgz);
 const pin=path.join(dir,'pin.json');fs.writeFileSync(pin,JSON.stringify({version:'9.9.9',sha256:{'linux-x64-glibc':require('node:crypto').createHash('sha256').update(bytes).digest('hex')}}));
 const urls=[];const fetch=async url=>{urls.push(url);return {ok:true,headers:new Map([['content-length',String(bytes.length)]]),body:(async function*(){yield bytes;})()};};
 const env={PRISM_DENO_PIN:pin,PATH:'',HOME:dir};
 const tools=s.createTools({dir:path.join(dir,'tools'),fetch,platform:'linux',arch:'x64',env});
 const [a,b]=await Promise.all([tools.jsRuntime(),tools.jsRuntime()]);assert.deepEqual(a,b);assert.equal(a.name,'deno');
 assert.deepEqual(urls,['https://registry.npmjs.org/@deno/linux-x64-glibc/-/linux-x64-glibc-9.9.9.tgz']);
 assert.equal(fs.readFileSync(a.path,'utf8'),'#!/bin/sh\necho deno\n');assert.ok(fs.statSync(a.path).mode&0o100);
 await s.createTools({dir:path.join(dir,'tools'),fetch,platform:'linux',arch:'x64',env}).jsRuntime();assert.equal(urls.length,1,'kept after the first setup');
 const bad=s.createTools({dir:path.join(dir,'bad'),fetch:async()=>({ok:true,headers:new Map(),body:(async function*(){yield Buffer.from('nope');})()}),platform:'linux',arch:'x64',env});
 await assert.rejects(bad.jsRuntime(),/checksum/);assert.ok(!fs.existsSync(path.join(dir,'bad','deno')));
 assert.deepEqual(s.createTools({dir,fetch,platform:'darwin',env:{PRISM_JS_RUNTIME:'node:/x/node'}}).systemRuntime(),{name:'node',path:'/x/node'});
 const bin=path.join(dir,'bin');fs.mkdirSync(bin);fs.writeFileSync(path.join(bin,'node'),'',{mode:0o755});
 assert.deepEqual(s.createTools({dir,fetch,platform:'linux',env:{PATH:bin,HOME:dir}}).systemRuntime(),{name:'node',path:path.join(bin,'node')});
});
