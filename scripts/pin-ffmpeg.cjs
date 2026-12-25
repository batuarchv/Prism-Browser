// 0.1 Beta: pins the ffmpeg build that Save as MP3 downloads (src/ffmpeg-pin.json). Before, Prism took whatever
// eugeneware/ffmpeg-static published last, with no checksum. Now it takes one tagged release and checks the SHA-256
// recorded here at release time. Run by release-local.cjs; `node scripts/pin-ffmpeg.cjs <tag>` moves to another release.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const file=path.join(__dirname,'..','src','ffmpeg-pin.json'),ASSETS=['ffmpeg-darwin-arm64','ffmpeg-darwin-x64','ffmpeg-win32-x64'];
async function main(){
 const current=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null,wanted=process.argv[2];
 if(current&&!wanted&&ASSETS.every(a=>current.sha256?.[a])){console.log('ffmpeg pinned to '+current.tag);return;}
 const headers={accept:'application/vnd.github+json','user-agent':'Prism-release'};
 const rel=await (await fetch('https://api.github.com/repos/eugeneware/ffmpeg-static/releases/'+(wanted?'tags/'+encodeURIComponent(wanted):'latest'),{headers})).json();
 if(!rel.tag_name)throw Error('ffmpeg-static release not found');const pin={tag:rel.tag_name,sha256:{}};
 for(const name of ASSETS){const asset=rel.assets.find(a=>a.name===name+'.gz');if(!asset)continue;
  const res=await fetch(asset.browser_download_url,{headers:{'user-agent':'Prism-release'}});if(!res.ok)throw Error(name+': '+res.status);
  const gz=Buffer.from(await res.arrayBuffer()),sha=crypto.createHash('sha256').update(gz).digest('hex');
  if(asset.digest&&asset.digest!=='sha256:'+sha)throw Error(name+' does not match GitHub\'s digest');
  zlib.gunzipSync(gz);pin.sha256[name]=sha;console.log(name+' '+sha);}
 if(!pin.sha256['ffmpeg-darwin-arm64'])throw Error('No macOS arm64 ffmpeg in '+rel.tag_name);
 fs.writeFileSync(file,JSON.stringify(pin,null,1)+'\n');console.log('ffmpeg pinned to '+pin.tag);}
main().catch(e=>{console.error('pin-ffmpeg: '+e.message);process.exit(1);});
