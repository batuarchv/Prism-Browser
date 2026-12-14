// 0.62 check (macOS, not part of the suite): opens the "Use a passkey from your phone" window with the real
// Bluetooth helper, waits a few seconds, saves a picture of it and prints what Bluetooth reported, then cancels.
const path=require('node:path'),fs=require('node:fs');const {BrowserWindow}=require('electron');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win})=>{try{
 const out=process.env.PRISM_PHONE_SHOT||path.join(app.getPath('userData'),'phone-window.png');
 const phone=require('../src/phone-passkey.cjs').createPhonePasskeys({BrowserWindow,parent:()=>win,helperPath:path.join(__dirname,'../src/native/prism-cable'),log:e=>console.log('PHONE_LOG '+JSON.stringify(e))});
 const H=require('../src/hybrid.cjs');
 const pending=phone.run({kind:'ga',rpId:'instagram.com',command:H.getAssertionRequest({rpId:'instagram.com',clientDataHash:Buffer.alloc(32)})});
 await delay(Number(process.env.PRISM_PHONE_WAIT||6000));
 const w=BrowserWindow.getAllWindows().find(x=>x.getTitle().includes('phone'));
 if(!w){console.log('PHONE_WINDOW missing');app.exit(1);return;}
 fs.writeFileSync(out,(await w.webContents.capturePage()).toPNG());
 const status=await w.webContents.executeJavaScript('document.getElementById("tx").textContent');console.log('PHONE_WINDOW ok status='+status+' shot='+out);
 w.close();const r=await pending;console.log('PHONE_RESULT '+(r===null?'cancelled':'reply'));app.exit(0);
}catch(e){console.error(e);app.exit(1);}};
