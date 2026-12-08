'use strict';
// Protected video and music (0.54.0). Prism runs on castLabs' Electron for Content Security, which carries Google's
// Widevine CDM as a component: Spotify, Netflix, Apple Music, Disney+ and other DRM sites need it. The CDM is fetched
// and kept up to date by the component updater; a page that asks for Widevine before it is installed gets nothing,
// so Prism waits for it at launch, but never longer than a moment (after the first launch it is already there).
let pending=null,state={available:false,reason:'still installing'};
const components=()=>{try{return require('electron').components||null;}catch{return null;}};
function snapshot(c=components()){if(!c)return {};try{return c.status?.()||{};}catch{return {};}}
function start(){if(pending)return pending;const c=components();
 if(!c){state={available:false,reason:'This Electron has no Widevine (stock Electron, not castLabs).'};return pending=Promise.resolve(state);}
 try{c.start?.();}catch{}
 const t0=Date.now();
 pending=Promise.resolve().then(()=>c.whenReady()).then(()=>state={available:true,ms:Date.now()-t0,status:snapshot(c)},error=>state={available:false,ms:Date.now()-t0,reason:String(error?.message||error),status:snapshot(c)});
 return pending;}
// Resolves with the state once Widevine is ready, or after `ms` with the state so far (it keeps installing).
function ready(ms=2500){const p=start();return Promise.race([p,new Promise(r=>setTimeout(()=>r(state),ms).unref?.())]);}
module.exports={start,ready,state:()=>state};
