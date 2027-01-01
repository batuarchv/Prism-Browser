// Browsing sessions never load a file: address (0.1 Beta). Prism's own windows are the only pages that come from
// files, and they live in a session of their own. In a tab, a file: address would let whatever sent the tab there
// show files from this computer to a page that can read them, so every session that holds tabs answers such an
// address with a failure, however the tab was sent.
// One page of Prism's own does live in a tab's session: Reader, because the article's pictures need the tab's
// sign-ins, its route to the network and Private's walls. So that page and the files it names, and no other file on
// this computer, are still handed out. They are read here by name, never by following the address.
const fs=require('node:fs'),path=require('node:path'),{fileURLToPath}=require('node:url');
// reader.html and what it loads. test/session-files.test.cjs fails when the page names a file that is not here.
const OWN=['reader.html','reader.css','platform.js','locales.js','reader-locales.js','surface-ui.js','reader.js'];
const TYPES={'.html':'text/html','.css':'text/css','.js':'text/javascript'};
const same=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
// The file an address stands for when it is one of Reader's own, '' for everything else.
function ownFile(address,dir=__dirname){let url;try{url=new URL(String(address));}catch{return '';}
 if(url.protocol!=='file:')return '';url.search='';url.hash='';
 let asked='';try{asked=fileURLToPath(url);}catch{return '';}
 const name=OWN.find(n=>same(path.join(dir,n),asked));return name?path.join(dir,name):'';}
async function answer(request,dir=__dirname){const file=ownFile(request?.url,dir);
 if(!file||!/^(GET|HEAD)$/.test(request.method||'GET'))return Response.error();
 try{const body=await fs.promises.readFile(file);
  return new Response(request.method==='HEAD'?null:body,{headers:{'content-type':TYPES[path.extname(file)]+'; charset=utf-8','content-length':String(body.length),'cache-control':'no-store','x-content-type-options':'nosniff'}});}
 catch{return Response.error();}}
function refuseFiles(ses){try{ses.protocol.handle('file',request=>answer(request));}catch(error){console.error('file addresses',error?.message||error);}}
module.exports={refuseFiles,ownFile,answer,OWN};
