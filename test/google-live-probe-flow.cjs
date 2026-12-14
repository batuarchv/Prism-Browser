// 0.61 live check (needs the internet, not part of the suite): opens Google's sign-in page in a smoke-profile tab, types
// an address that doesn't exist and presses Next. Google runs its browser check first, so "Couldn't find your Google
// Account" means Prism passed; /signin/rejected means it was turned away. Run with PRISM_GOOGLE_UA=chrome to compare.
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,ms){const end=Date.now()+ms;while(Date.now()<end){const v=await check().catch(()=>null);if(v)return v;await delay(250);}return null;}
exports.run=async({makeTab,selectTab,app})=>{try{
 const t=makeTab('https://accounts.google.com/v3/signin/identifier?flowName=GlifWebSignIn&hl=en');selectTab(t.id);
 await eventually(async()=>t.view?.webContents&&!t.loading,20000);let wc=t.view.webContents;
 const field=await eventually(()=>t.view.webContents.executeJavaScript(`(()=>{const f=document.querySelector('#identifierId,input[name=identifier],input[type=email]');if(!f)return false;f.focus();return true;})()`),25000);
 wc=t.view.webContents;if(!field){const info=await Promise.race([wc.executeJavaScript(`document.title+' | '+document.readyState+' | '+document.querySelectorAll('input').length+' inputs | '+document.body.innerText.slice(0,200).replace(/\\s+/g,' ')`),new Promise(r=>setTimeout(()=>r('executeJavaScript stalled'),5000))]);console.log('GOOGLE_PROBE no-field '+wc.getURL()+' :: '+info+' :: loading='+wc.isLoading()+' visible='+(t.view?.getVisible?.()));app.exit(0);return [];}
 wc=t.view.webContents;await delay(600);wc.insertText('prism.probe.'+Date.now().toString(36)+'@gmail.com');await delay(500);
 await wc.executeJavaScript(`(()=>{const b=document.querySelector('#identifierNext button,#identifierNext');if(b){b.click();return 1;}return 0;})()`);
 const verdict=await eventually(async()=>{const url=wc.getURL();if(/\/signin\/(v2\/)?rejected/.test(url))return 'REJECTED';
  const text=await wc.executeJavaScript('document.body.innerText');if(/couldn.t find your google account|enter a valid email/i.test(text))return 'PASSED';
  if(/captcha|confirm you.re not a robot|type the text/i.test(text))return 'CAPTCHA';if(/challenge|\/pwd/.test(url))return 'PASSED';return null;},25000)||'UNKNOWN';
 console.log('GOOGLE_PROBE '+verdict+' mode='+(process.env.PRISM_GOOGLE_UA||'electron-ua')+' ua='+wc.getUserAgent()+' url='+wc.getURL()+' :: '+(await wc.executeJavaScript('document.body.innerText').catch(()=>'')).replace(/\s+/g,' ').slice(0,300));
 }catch(error){console.log('GOOGLE_PROBE ERROR '+error.message);}
 app.exit(0);return [];
};
