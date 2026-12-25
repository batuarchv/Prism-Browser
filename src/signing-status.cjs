'use strict';
// Is this Prism signed with a Developer ID? Features that Apple ties to a Team ID (Handoff, 1Password's browser check,
// CloudKit, iCloud Keychain) stay hidden until it is. Asked once, in the background, from `codesign`.
// PRISM_TEST_SIGNED=TEAMID pretends to be signed (tests); PRISM_TEST_SIGNED=0 pretends not to be.
const {execFile}=require('node:child_process'),path=require('node:path');
function parse(text){const team=/^TeamIdentifier=(\S+)/m.exec(text)?.[1];const authority=/^Authority=(Developer ID Application:.+)$/m.exec(text)?.[1]||'';
 const adhoc=/^Signature=adhoc/m.test(text)||/flags=0x[0-9a-f]*\(adhoc/.test(text);
 return {signed:!!team&&team!=='not'&&!adhoc&&!!authority,team:team&&team!=='not'?team:'',authority};}
function bundlePath(exe=process.execPath){const i=exe.indexOf('.app/Contents/');return i>0?exe.slice(0,i+4):null;}
function createSigningStatus({platform=process.platform,exe=process.execPath,env=process.env,run=execFile}={}){
 let result=null,pending=null;
 function check(){
  if(result)return Promise.resolve(result);if(pending)return pending;
  const forced=env.PRISM_TEST_SIGNED;if(forced!==undefined){result=forced==='0'?{signed:false,team:'',authority:''}:{signed:true,team:forced,authority:'Developer ID Application: Test ('+forced+')'};return Promise.resolve(result);}
  const bundle=bundlePath(exe);if(platform!=='darwin'||!bundle){result={signed:false,team:'',authority:''};return Promise.resolve(result);}
  pending=new Promise(resolve=>run('/usr/bin/codesign',['-dv','--verbose=2',bundle],{timeout:10000},(_e,stdout,stderr)=>{result=parse(String(stderr||'')+String(stdout||''));pending=null;resolve(result);}));
  return pending;}
 return {check,current:()=>result||{signed:false,team:'',authority:''}};}
module.exports={createSigningStatus,parse,bundlePath};
