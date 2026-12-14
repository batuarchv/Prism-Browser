// Development: keeps Prism open on the smoke profile with real sites, and runs commands dropped into a folder so the
// whole UI can be reviewed from outside (PRISM_TEST_FLOW=ui-review-flow.cjs, PRISM_REVIEW_DIR=folder).
// Write <dir>/cmd.js (the body of an async function with ctx, win, shot, wait, action, electron); its result or error
// lands in <dir>/out.txt. shot(name) saves the window (all screens' pixels in its bounds) to <dir>/<name>.png.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
exports.run=async(ctx)=>{const {app,win,makeTab,selectTab,action}=ctx;const electron=require('electron');
 const dir=process.env.PRISM_REVIEW_DIR||'/tmp/prism-review';fs.mkdirSync(dir,{recursive:true});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const shot=name=>{const b=win.getBounds(),file=path.join(dir,name+'.png');if(process.platform==='darwin')execFileSync('/usr/sbin/screencapture',['-x','-R'+[b.x,b.y,b.width,b.height].join(','),file]);return file;};
 await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()').catch(()=>{});
 win.setBounds({x:80,y:60,width:1440,height:900});
 for(const url of (process.env.PRISM_REVIEW_URLS||'https://www.apple.com/,https://en.wikipedia.org/wiki/Prism,https://github.com/,https://www.youtube.com/,https://news.ycombinator.com/').split(','))makeTab(url);
 win.show();win.focus();fs.writeFileSync(path.join(dir,'ready.txt'),String(Date.now()));
 let last=0;const end=Date.now()+(Number(process.env.PRISM_HANDS_ON_SECONDS)||2400)*1000;
 while(Date.now()<end){await wait(400);const file=path.join(dir,'cmd.js');let st;try{st=fs.statSync(file);}catch{continue;}if(st.mtimeMs===last)continue;last=st.mtimeMs;
  let out;try{const body=fs.readFileSync(file,'utf8');const value=await eval('(async()=>{'+body+'\n})()');out='OK '+(typeof value==='string'?value:JSON.stringify(value,null,1));}catch(e){out='ERR '+(e?.stack||e);}
  fs.writeFileSync(path.join(dir,'out.txt'),new Date().toISOString()+'\n'+String(out).slice(0,200000));if(/\bquit\b/.test(String(out)))break;}
 app.exit(0);};
