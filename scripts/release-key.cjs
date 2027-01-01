#!/usr/bin/env node
'use strict';
// The key that signs Prism's update feed. It used to be a file beside the project folder; now it is an item in the
// Mac's login Keychain, which a program that can only read folders can't get at, and where macOS can ask the person
// before every use. publish-local.cjs takes it from here.
//   node scripts/release-key.cjs move    once: puts the old file into the Keychain, checks it, removes the file
//   node scripts/release-key.cjs check   says whether the key is there and is the one Prism trusts
// The key itself is never printed. In the Keychain it is the PEM as one line of base64.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const SERVICE='Prism release key',ACCOUNT='prism',SECURITY='/usr/bin/security',OLD_FILE=path.resolve(__dirname,'../../../.prism-release-key.pem');
const publicOf=key=>crypto.createPublicKey(key).export({type:'spki',format:'pem'});
function createReleaseKey({run=args=>execFileSync(SECURITY,args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}),file=OLD_FILE,expected=require('../src/local-update-config.json').publicKey,log=console.warn}={}){
 const check=key=>{let mine;try{mine=publicOf(key);}catch{throw Error('That is not a private key.');}if(mine!==expected)throw Error('Release key does not match the installed trust key.');return key;};
 // null when there is no such item, or the person did not allow it.
 function stored(){let text;try{text=String(run(['find-generic-password','-a',ACCOUNT,'-s',SERVICE,'-w'])).trim();}catch{return null;}
  const key=Buffer.from(text,'base64');return /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(key.toString('latin1'))?key:null;}
 // What publishing signs with. Until the old file is moved it still works, with a reminder.
 function read(){const key=stored();if(key)return check(key);
  if(fs.existsSync(file)){log('The release key is still a file. Move it into the Keychain with: node scripts/release-key.cjs move');return check(fs.readFileSync(file));}
  throw Error('No release key: the Keychain has no “'+SERVICE+'” item, or it was not allowed.');}
 // -T "" trusts no program with the item, so macOS asks for the Mac's password at every use. Without it the security
 // tool may read it unasked, which lets a build publish with nobody at the Mac, and lets any program that runs as
 // this user do the same. The value goes by the command line, where other programs could see it for an instant.
 function store(key,{ask=true}={}){check(key);try{run(['delete-generic-password','-a',ACCOUNT,'-s',SERVICE]);}catch{}
  run(['add-generic-password','-a',ACCOUNT,'-s',SERVICE,'-l',SERVICE,'-j','Signs Prism’s update feed (scripts/publish-local.cjs).',...(ask?['-T','']:[]),'-w',Buffer.from(key).toString('base64')]);}
 // The file goes only after the Keychain has given the very same key back.
 function move({ask=true}={}){
  if(!fs.existsSync(file)){if(stored())return 'already';throw Error('There is no key file at '+file+' and no key in the Keychain.');}
  const key=fs.readFileSync(file);store(key,{ask});const back=stored();
  if(!back||!back.equals(key))throw Error('The Keychain did not give the same key back, so the file is still where it was.');
  try{fs.writeFileSync(file,crypto.randomBytes(key.length));}catch{}fs.rmSync(file,{force:true});return 'moved';}
 return {read,store,move,stored,file};}
async function main(){const [command,...flags]=process.argv.slice(2),keys=createReleaseKey();
 if(command==='check'){keys.read();console.log('The release key is there and is the one Prism trusts.');return;}
 if(command!=='move'){console.log('node scripts/release-key.cjs move | check');process.exit(command?2:0);}
 if(process.platform!=='darwin')throw Error('The Keychain is on the Mac: run this there.');
 let ask=!flags.includes('--no-ask');
 if(ask&&!flags.includes('--ask')&&process.stdin.isTTY){const readline=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
  const answer=(await readline.question('Should macOS ask for your Mac password every time an update is published?\nSafer, but someone has to be at the Mac for each build. [Y/n] ')).trim().toLowerCase();readline.close();ask=!/^n/.test(answer);}
 if(ask)console.log('macOS will now ask for your Mac password once, to check the key. Choose Allow (Always Allow would stop it asking).');
 const done=keys.move({ask});
 console.log(done==='already'?'The key is already in the Keychain, and there is no file left.':'Moved. The key is in your login Keychain as “'+SERVICE+'”, and the file '+keys.file+' is gone.');
 if(done==='moved')console.log('Copies in backups (Time Machine, old folder copies) are not touched by this.');}
if(require.main===module)main().catch(error=>{console.error(String(error?.message||error));process.exit(1);});
module.exports={createReleaseKey,SERVICE,ACCOUNT};
