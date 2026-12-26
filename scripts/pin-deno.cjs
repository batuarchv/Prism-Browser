// 0.1 Beta: pins the Deno build that Save as MP3/video uses as yt-dlp's JavaScript runtime (src/deno-pin.json).
// Before, yt-dlp ran YouTube's player code with Prism itself started as plain Node (ELECTRON_RUN_AS_NODE), which needs
// Electron's RunAsNode fuse left on; with that fuse off (scripts/package.cjs), Prism downloads one pinned Deno instead,
// unless Deno or Node is already installed. Deno's own npm packages (@deno/<platform>) carry the binary; the SHA-256 of
// each package recorded here is checked before it is unpacked. Run by release-local.cjs; `node scripts/pin-deno.cjs
// <version>` moves to another release.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file=path.join(__dirname,'..','src','deno-pin.json'),TARGETS=['darwin-arm64','darwin-x64','win32-x64','linux-x64-glibc'];
async function main(){
 const current=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null,wanted=process.argv[2];
 if(current&&!wanted&&TARGETS.every(t=>current.sha256?.[t])){console.log('Deno pinned to '+current.version);return;}
 const registry='https://registry.npmjs.org/';
 const version=wanted||(await (await fetch(registry+'deno/latest')).json()).version;if(!/^\d+\.\d+\.\d+$/.test(String(version)))throw Error('Deno version not found');
 const pin={version,sha256:{}};
 for(const target of TARGETS){const meta=await (await fetch(registry+'@deno/'+target+'/'+version)).json();const tarball=meta?.dist?.tarball,integrity=meta?.dist?.integrity;
  if(!tarball||!/^sha512-/.test(integrity||''))throw Error(target+': no package for Deno '+version);
  const res=await fetch(tarball);if(!res.ok)throw Error(target+': '+res.status);const body=Buffer.from(await res.arrayBuffer());
  if('sha512-'+crypto.createHash('sha512').update(body).digest('base64')!==integrity)throw Error(target+' does not match npm\'s integrity');
  pin.sha256[target]=crypto.createHash('sha256').update(body).digest('hex');console.log(target+' '+pin.sha256[target]);}
 fs.writeFileSync(file,JSON.stringify(pin,null,1)+'\n');console.log('Deno pinned to '+pin.version);}
main().catch(e=>{console.error('pin-deno: '+e.message);process.exit(1);});
