// Downloads the original classic logos for bookmark icons (0.59.1) from Wikimedia Commons into src/classic-icons/,
// 128 px PNGs. Run once on a Mac (uses sips); the files are committed, so Prism never fetches them at run time.
// Every file here is public domain or under a free license on Commons; see THIRD-PARTY-NOTICES.md.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const ICONS={
 'bird':'Logo of Twitter.svg',
 'instagram-2016':'Instagram logo 2016.svg',
 'youtube-2013':'YouTube play button rounded square (2013-2017).svg',
 'facebook-f':'Facebook F icon.svg',
 'google-2010':'Google Icon (2010-2015).svg',
 'gmail-2013':'Gmail Icon (2013-2020).svg',
 'snoo':'Snoo.svg',
 'rainbow-apple':'Apple Computer Logo rainbow.svg',
 'wikipedia-w':'Wikipedia "W" Square Black.svg',
 'amazon':'Amazon icon.svg',
 'github':'Octicons-mark-github.svg',
 'discord-2015':'Discord color D.svg',
 'twitch-glitch':'Twitch Glitch Logo Purple.svg',
 'tumblr':'Tumblr.svg',
 'yahoo-2009':'Yahoo! icon (2009-2013).svg',
};
const out=path.join(__dirname,'../src/classic-icons');fs.mkdirSync(out,{recursive:true});
(async()=>{let failed=0;
 for(const [id,name] of Object.entries(ICONS)){
  const url='https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(name.replace(/ /g,'_'))+'?width=256';
  try{const r=await fetch(url,{headers:{'user-agent':'PrismBrowser-build/0.59 (classic icon fetch)'},redirect:'follow'});if(!r.ok)throw Error('HTTP '+r.status);
   const buf=Buffer.from(await r.arrayBuffer());if(buf.readUInt32BE(0)!==0x89504e47)throw Error('not a PNG');
   const file=path.join(out,id+'.png');fs.writeFileSync(file,buf);
   if(process.platform==='darwin')execFileSync('/usr/bin/sips',['-Z','128',file],{stdio:'ignore'});
   console.log('ok',id,fs.statSync(file).size,'bytes');}
  catch(e){failed++;console.log('FAIL',id,name,e.message);}
  await new Promise(r=>setTimeout(r,500));}
 process.exit(failed?1:0);})();
