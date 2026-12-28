'use strict';
// A stand-in iPhone for tests: the phone's side of src/phone-link.cjs, as in ios/Prism/Continuity/MacLink.swift.
const assert=require('node:assert/strict'),net=require('node:net');
const {seal,open,frame}=require('../src/phone-link.cjs'),raw=s=>Buffer.from(s,'base64url');
function ask(port,id,key,message,{tamper}={}){return new Promise((resolve,reject)=>{
 const s=net.connect(port,'127.0.0.1');let got=Buffer.alloc(0),challenge=null,tag=null;s.on('error',reject);s.on('close',()=>reject(Error('closed')));
 s.on('data',d=>{got=Buffer.concat([got,d]);
  if(!challenge){if(got.length<21)return;assert.equal(got.subarray(0,5).toString(),'PRSM1');challenge=got.subarray(5,21);got=got.subarray(21);
   let body=typeof tamper==='function'?tamper(challenge):seal(key,Buffer.concat([Buffer.from('phone'),challenge]),message);tag=body.subarray(-16);s.write(frame(Buffer.concat([id,body])));if(!got.length)return;}
  if(got.length<4)return;const n=got.readUInt32BE(0);if(!n)return resolve(null);if(got.length<n+4)return;
  resolve(open(key,Buffer.concat([Buffer.from('mac'),challenge,tag]),got.subarray(4,n+4)));});});}
// The code as the phone's camera reads it, without decoding the picture.
async function readCode(show){const qr=require('../src/qr.cjs'),svg=qr.svg;let text='';qr.svg=(t,o)=>{text=t;return svg(t,o);};
 try{assert.match((await show()).svg,/^<svg/);}finally{qr.svg=svg;}return Object.fromEntries(new URL(text).searchParams);}
module.exports={ask,readCode,raw};
