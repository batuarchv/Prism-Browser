'use strict';
// On-device labels for the reference archive (0.70). On a Mac, prism-vision (src/native/prism-vision.swift, Apple's
// Vision framework) gives each saved picture labels ("poster", "flower"…), the text written in it and a feature print
// that "similar to this" compares. One picture at a time, in the background, nothing sent anywhere. Elsewhere, or when
// the helper isn't built, the board window works out colours and a shape hash itself (moodboard.js), which is enough
// for colour searches and a rougher "similar".
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process');
function createVision({helper=path.join(__dirname,'native','prism-vision'),run=null,onResult=()=>{},timeout=30000}={}){
 const queue=[];let busy=false,missing=null;
 const exists=()=>{if(missing===null)missing=!(process.platform==='darwin'&&fs.existsSync(helper));return !missing;};
 const call=file=>run?run(file):new Promise((resolve,reject)=>{execFile(helper,[file],{timeout,maxBuffer:1<<20},(error,out)=>{if(error)return reject(error);try{resolve(JSON.parse(out));}catch(e){reject(e);}});});
 async function drain(){if(busy)return;const job=queue.shift();if(!job)return;busy=true;
  try{const r=await call(job.file);if(r&&!r.error)onResult(job.id,{labels:Array.isArray(r.labels)?r.labels:[],text:typeof r.text==='string'?r.text:'',print:typeof r.print==='string'?r.print:'',aesthetic:Number.isFinite(r.aesthetic)?r.aesthetic:null,utility:r.utility===true,focus:r.focus&&Number.isFinite(r.focus.x)&&Number.isFinite(r.focus.y)?{x:r.focus.x,y:r.focus.y}:null});}
  catch{}finally{busy=false;if(queue.length){const t=setTimeout(drain,50);t.unref?.();}}}
 return {available:()=>!!run||exists(),
  // Adds a picture to the queue (once).
  add(id,file){if(!run&&!exists())return false;if(queue.some(j=>j.id===id))return true;queue.push({id,file});drain();return true;},
  pending:()=>queue.length+(busy?1:0)};}
module.exports={createVision};
