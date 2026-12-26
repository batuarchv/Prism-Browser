'use strict';
const fs=require('node:fs');
// Notes passkey requests for debugging only when asked to. Otherwise nothing is written, and an old log is deleted.
function createPasskeyLog({file,on=false}){
 if(!on){try{fs.rmSync(file,{force:true});}catch{}return ()=>{};}
 return entry=>{try{fs.appendFileSync(file,JSON.stringify({at:new Date().toISOString(),...entry})+'\n',{mode:0o600});}catch{}};}
module.exports={createPasskeyLog};
