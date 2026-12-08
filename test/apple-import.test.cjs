const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {createPasswords}=require('../src/passwords.cjs');

const APPLE='Title,URL,Username,Password,Notes,OTPAuth\nExample,https://example.com,alice,secret,,\nBank,https://bank.example,bob,hunter2,,\n';

// Build a passwords module over a temp "downloads" folder with stubbed dialogs, vault and trash.
function harness({dialogResponses=[],openResult={canceled:true}}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apple-import-'));
 let vault=[];const calls={messages:[],trashed:[],openApple:0,opened:[]};
 const dialogs={
  showMessageBox:async(_w,opts)=>{calls.messages.push(opts);const r=dialogResponses.shift();return {response:r??0};},
  showOpenDialog:async()=>{calls.opened.push(true);return openResult;},
 };
 const passwords=createPasswords({
  app:{getPath:key=>key==='downloads'?dir:path.join(dir,key)},
  window:()=>null,settings:{},
  readVault:()=>vault,writeVault:e=>{vault=e;return true;},importVault:e=>{vault=e;return true;},
  activeTab:()=>({space:'personal'}),emit:()=>{},dialogs,
  openApple:async()=>{calls.openApple++;},
  trash:async file=>{calls.trashed.push(file);await fs.promises.rm(file,{force:true});},
 });
 return {passwords,dir,calls,getVault:()=>vault};
}

test('findExport picks a fresh passwords CSV and skips old / unrelated ones',async()=>{
 const {passwords,dir}=harness();
 fs.writeFileSync(path.join(dir,'notes.csv'),'a,b,c\n1,2,3\n'); // not a password export
 const old=path.join(dir,'old-passwords.csv');fs.writeFileSync(old,APPLE);fs.utimesSync(old,new Date(Date.now()-3600000),new Date(Date.now()-3600000));
 fs.writeFileSync(path.join(dir,'Passwords.csv'),APPLE); // the fresh export
 const hit=await passwords.findExport(Date.now()-60000);
 assert.ok(hit,'should find an export');
 assert.equal(path.basename(hit.file),'Passwords.csv');
});

test('importCSV with a preset file imports and offers to trash the readable copy',async()=>{
 const {passwords,dir,calls,getVault}=harness({dialogResponses:[1,1]}); // Import, then Move to Trash
 const file=path.join(dir,'Passwords.csv');fs.writeFileSync(file,APPLE);
 const res=await passwords.importCSV({file,name:'Passwords.csv'});
 assert.match(res.message,/Imported 2 logins/);
 assert.equal(getVault().length,2);
 assert.deepEqual(calls.trashed,[file]);
 assert.equal(fs.existsSync(file),false,'file moved to trash');
});

test('importCSV keeps the file when the person declines cleanup',async()=>{
 const {passwords,dir,calls}=harness({dialogResponses:[1,0]}); // Import, then Keep file
 const file=path.join(dir,'Passwords.csv');fs.writeFileSync(file,APPLE);
 await passwords.importCSV({file,name:'Passwords.csv'});
 assert.deepEqual(calls.trashed,[]);
 assert.equal(fs.existsSync(file),true);
});

test('guided import opens Passwords, finds the export, imports it',async()=>{
 const {passwords,dir,calls,getVault}=harness({dialogResponses:[2,1,1]}); // Continue, Import, Move to Trash
 fs.writeFileSync(path.join(dir,'Passwords.csv'),APPLE);
 const res=await passwords.importApplePasswords();
 assert.equal(calls.openApple,1,'opened the Passwords app');
 assert.match(res.message,/Imported 2 logins/);
 assert.equal(getVault().length,2);
});

test('guided import falls back to the file picker when nothing is found',async()=>{
 const {passwords,calls}=harness({dialogResponses:[2,1],openResult:{canceled:true}}); // Continue, then Choose file myself on the "not found" prompt
 const res=await passwords.importApplePasswords();
 assert.equal(calls.opened.length,1,'opened the file picker as a fallback');
 assert.equal(res,undefined);
});
