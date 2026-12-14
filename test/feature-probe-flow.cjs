// Development: list which web platform features a page sees in Prism (PRISM_TEST_FLOW=feature-probe-flow.cjs).
const http=require('node:http');const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,makeTab,selectTab})=>{
 const server=http.createServer((_q,r)=>{r.setHeader('Content-Type','text/html');r.end('<title>Probe</title><h1>probe</h1>');});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const tab=makeTab('http://localhost:'+server.address().port+'/');selectTab(tab.id);const end=Date.now()+10000;while((tab.loading||!tab.view?.webContents?.getURL())&&Date.now()<end)await delay(100);await delay(800);
 const wc=tab.view.webContents;
 const out=await wc.executeJavaScript(`(async()=>{const r={};const t=(k,f)=>{try{r[k]=f();}catch(e){r[k]='throws '+e.name;}};
 t('share',()=>typeof navigator.share);t('canShare',()=>typeof navigator.canShare);t('EyeDropper',()=>typeof window.EyeDropper);t('showSaveFilePicker',()=>typeof window.showSaveFilePicker);t('showDirectoryPicker',()=>typeof window.showDirectoryPicker);
 t('PushManager',()=>typeof window.PushManager);t('serviceWorker',()=>typeof navigator.serviceWorker);t('SpeechRecognition',()=>typeof (window.SpeechRecognition||window.webkitSpeechRecognition));t('speechSynthesis voices',()=>speechSynthesis.getVoices().length);
 t('registerProtocolHandler',()=>typeof navigator.registerProtocolHandler);t('setAppBadge',()=>typeof navigator.setAppBadge);t('PaymentRequest',()=>typeof window.PaymentRequest);t('credentials',()=>typeof navigator.credentials);t('PublicKeyCredential',()=>typeof window.PublicKeyCredential);
 t('bluetooth',()=>typeof navigator.bluetooth);t('usb',()=>typeof navigator.usb);t('hid',()=>typeof navigator.hid);t('serial',()=>typeof navigator.serial);t('gpu',()=>typeof navigator.gpu);t('xr',()=>typeof navigator.xr);
 t('pdfViewerEnabled',()=>navigator.pdfViewerEnabled);t('plugins',()=>navigator.plugins.length);t('mimeTypes pdf',()=>!!navigator.mimeTypes['application/pdf']);
 t('userAgent',()=>navigator.userAgent);t('uaData brands',()=>JSON.stringify(navigator.userAgentData?.brands));t('languages',()=>navigator.languages.join(','));
 t('documentPictureInPicture',()=>typeof window.documentPictureInPicture);t('IdentityCredential',()=>typeof window.IdentityCredential);t('storage.persist',()=>typeof navigator.storage?.persist);t('wakeLock',()=>typeof navigator.wakeLock);t('getDisplayMedia',()=>typeof navigator.mediaDevices?.getDisplayMedia);t('Translator',()=>typeof window.Translator);t('LanguageModel',()=>typeof window.LanguageModel);t('chrome.runtime',()=>typeof window.chrome?.runtime);t('chrome object',()=>Object.keys(window.chrome||{}).join(','));t('webkitSpeech',()=>typeof window.webkitSpeechRecognition);t('Notification.permission',()=>Notification.permission);t('launchQueue',()=>typeof window.launchQueue);t('windowControlsOverlay',()=>typeof navigator.windowControlsOverlay);t('contacts',()=>typeof navigator.contacts);t('getInstalledRelatedApps',()=>typeof navigator.getInstalledRelatedApps);t('BeforeInstallPrompt',()=>typeof window.BeforeInstallPromptEvent);t('print',()=>typeof window.print);
 try{r['storage estimate']=JSON.stringify(await navigator.storage.estimate()).slice(0,80);}catch(e){r['storage estimate']=e.name;}
 try{r['persist()']=await navigator.storage.persist();}catch(e){r['persist()']=e.name;}
 try{r['clipboard read perm']=(await navigator.permissions.query({name:'clipboard-read'})).state;}catch(e){r['clipboard read perm']=e.name;}
 try{const reg=await navigator.serviceWorker.getRegistrations();r['sw regs']=reg.length;}catch(e){r['sw regs']=e.name;}
 try{r['isUVPAA']=await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();}catch(e){r['isUVPAA']=e.name;}
 try{r['share test']=navigator.canShare?navigator.canShare({url:location.href}):'n/a';}catch(e){r['share test']=e.name;}
 return r;})()`,true);
 for(const [k,v] of Object.entries(out))console.log('FEATURE',k.padEnd(26),String(v).slice(0,140));
 // A PDF in a tab
 const pdfServer=http.createServer((_q,r)=>{r.setHeader('Content-Type','application/pdf');r.end(require('node:fs').readFileSync(process.env.PDF||'/dev/null'));});await new Promise(r=>pdfServer.listen(0,'127.0.0.1',r));
 if(process.env.PDF){const p=makeTab('http://localhost:'+pdfServer.address().port+'/x.pdf');await delay(3000);console.log('PDF url',p.view?.webContents?.getURL(),'title',p.view?.webContents?.getTitle());}
 server.close();pdfServer.close();app.exit(0);};
