// One corner for every window-like surface, taken from macOS itself.
// The system rounds each window it frames, also the borderless ones Prism uses for popovers, Beam and Lens. Anything
// Prism draws or puts glass behind must use the same number: a rounder shape leaves the system's outline showing as a
// thin dark line past each corner. macOS 26 and later round a window without a toolbar at 16 pt (measured on macOS 27
// from Prism's own window, its popovers and another app's window), earlier versions at 10 pt.
// Surfaces laid inside a window sit INSET from its edge, so their corner is smaller by that much and follows it.
// The same numbers for the pages are in corners.css.
const INSET=6;
function cornersFor(platform,version=''){
 const major=parseInt(version,10)||0,old=platform==='darwin'&&major>0&&major<26,frame=old?10:16;
 return {window:frame,page:Math.max(6,frame-INSET)};}
const corners=cornersFor(process.platform,process.getSystemVersion?.());
// corners.css holds the current macOS values; an older macOS gets its own ones in every Prism page.
function followSystem(app){if(corners.window===16)return;
 app.on('web-contents-created',(_event,wc)=>wc.on('dom-ready',()=>{if(wc.getURL().startsWith('file:'))wc.insertCSS(`:root{--window-radius:${corners.window}px!important;--page-radius:${corners.page}px!important}`).catch(()=>{});}));}
module.exports={INSET,corners,cornersFor,followSystem};
