// The out-of-sight look at a watched page (page-watch.cjs): once the page has loaded and stopped changing, the watched
// place is read and sent back. It runs in the preload because a hidden page answers no questions from outside on macOS.
if(process.isMainFrame){const {ipcRenderer}=require('electron');const spec=ipcRenderer.sendSync('prism-watch-spec');
 if(spec){let last=null,same=0,timer=null,started=0;const look=()=>{const got=globalThis.__prismWatch.read(spec);same=last!==null&&got.value===last?same+1:0;last=got.value;const late=Date.now()-started>14000;
   // Twice the same in a row is settled; a page that never settles is taken as it is after a while.
   if(got.value&&same>=2||late){ipcRenderer.send('prism-watch-result',got);return;}timer=setTimeout(look,1200);};
  addEventListener('DOMContentLoaded',()=>{started=Date.now();timer=setTimeout(look,1500);});addEventListener('pagehide',()=>clearTimeout(timer));}}
