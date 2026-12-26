'use strict';
// Is it the Mac's owner? Touch ID when it can be used; otherwise macOS's own password window (LocalAuthentication, in
// native/prism-script.mm). Prism never sees the password. Only when macOS can't check at all does ask() decide.
function systemCheck(native,reason){return new Promise(resolve=>{try{native.authenticate(reason,resolve);}catch{resolve('unavailable');}});}
async function confirmOwner({reason,touchID,native,ask}){
 try{if(touchID?.canPromptTouchID?.()){await touchID.promptTouchID(reason);return true;}}catch{return false;}
 if(typeof native?.authenticate==='function'){const answer=await systemCheck(native,reason);if(answer!=='unavailable')return answer==='ok';}
 return ask();}
module.exports={confirmOwner};
