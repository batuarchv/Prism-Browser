// Widevine (0.54.0, PRISM_TEST_FLOW=widevine-flow.cjs): the CDM component is ready, the streaming sites can open a
// Widevine session inside Prism's own tabs (its permission handler included), and a real Widevine-encrypted stream
// (Shaka Player's public "Angel One" demo, no account needed) decodes and plays. Prints WV lines and a screenshot.
const fs=require('node:fs'),path=require('node:path');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const EME=`(async()=>{const out={secure:isSecureContext};try{const config=[{initDataTypes:['cenc'],audioCapabilities:[{contentType:'audio/mp4; codecs="mp4a.40.2"'}],videoCapabilities:[{contentType:'video/mp4; codecs="avc1.42E01E"'}]}];
 const access=await navigator.requestMediaKeySystemAccess('com.widevine.alpha',config);const keys=await access.createMediaKeys();out.widevine=true;
 try{out.hdcp=await keys.getStatusForPolicy?.({minHdcpVersion:'1.0'});}catch(e){out.hdcp='n/a';}
 for(const r of ['SW_SECURE_CRYPTO','SW_SECURE_DECODE','HW_SECURE_ALL']){try{await navigator.requestMediaKeySystemAccess('com.widevine.alpha',[{...config[0],videoCapabilities:[{contentType:'video/mp4; codecs="avc1.42E01E"',robustness:r}]}]);out[r]=true;}catch{out[r]=false;}}
}catch(e){out.widevine=false;out.error=String(e.message||e);}
out.blocked=/protected content|not supported|unsupported browser|browser isn.t supported|update your browser/i.test(document.body?.innerText||'');out.title=document.title;return JSON.stringify(out);})()`;
exports.run=async({app,win,makeTab})=>{let failed=false;try{
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const wv=require('../src/widevine.cjs');const state=await wv.ready(60000);console.log('WV component',JSON.stringify(state));if(!state.available)failed=true;
 const dir=path.join(__dirname,'..','reports','0.54');fs.mkdirSync(dir,{recursive:true});
 for(const [name,url] of [['spotify','https://open.spotify.com/'],['netflix','https://www.netflix.com/'],['apple-music','https://music.apple.com/'],['disney','https://www.disneyplus.com/'],['youtube-movies','https://www.youtube.com/feed/storefront']]){
  const tab=makeTab(url);await wait(9000);let r;try{r=JSON.parse(await tab.view.webContents.executeJavaScript(EME));}catch(e){r={error:String(e.message||e)};}
  console.log('WV site',name,tab.view.webContents.getURL().slice(0,80),JSON.stringify(r));if(!r.widevine)failed=true;
  try{fs.writeFileSync(path.join(dir,name+'.png'),(await tab.view.webContents.capturePage()).toPNG());}catch{}}
 const shaka='https://shaka-player-demo.appspot.com/demo/#audiolang=en-US;textlang=en-US;uilang=en-US;asset=https://storage.googleapis.com/shaka-demo-assets/angel-one-widevine/dash.mpd;license=https://cwip-shaka-proxy.appspot.com/no_auth;panel=HOME;build=compiled';
 const tab=makeTab(shaka);let play={};for(let i=0;i<45;i++){await wait(1000);try{play=JSON.parse(await tab.view.webContents.executeJavaScript(`(()=>{const v=document.querySelector('video');if(v&&v.paused&&v.readyState>0)v.play().catch(()=>{});return JSON.stringify(v?{t:v.currentTime,w:v.videoWidth,h:v.videoHeight,keys:!!v.mediaKeys,err:v.error&&v.error.message,frames:v.getVideoPlaybackQuality?.().totalVideoFrames}:{none:true})})()`));}catch{}if(play.t>4&&play.w>0)break;}
 console.log('WV stream angel-one',JSON.stringify(play));if(!(play.t>4&&play.w>0&&play.keys))failed=true;
 try{fs.writeFileSync(path.join(dir,'shaka-widevine.png'),(await tab.view.webContents.capturePage()).toPNG());}catch{}
 console.log(failed?'WV FAIL':'WV PASS');app.exit(failed?1:0);}catch(e){console.error(e);app.exit(1);}};
