// A picture on the clipboard. Electron 45 gave the clipboard the web's shape: writeImage is gone and pictures go in as
// a ClipboardItem. Works with either; answers false when the picture did not get there.
async function copyImage(image,clipboard=require('electron').clipboard){
 try{if(!image||image.isEmpty?.())return false;if(typeof clipboard.writeImage==='function'){clipboard.writeImage(image);return true;}
  const {ClipboardItem}=require('electron');await clipboard.write([new ClipboardItem({'image/png':new Blob([image.toPNG()],{type:'image/png'})})]);return true;}catch(error){console.warn('[Prism] picture not copied: '+error.message);return false;}}
module.exports={copyImage};
