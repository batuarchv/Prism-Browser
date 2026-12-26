// 0.1 Beta: owner check without Touch ID, passkey log, update signature rule, CRX signatures, camera/microphone names.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('owner check: Touch ID, then the Mac password window, then the dialog only when macOS cannot check',async()=>{
 const {confirmOwner}=require('../src/owner-check.cjs');let asked=0;const ask=async()=>{asked++;return true;};
 const finger=(can,ok)=>({canPromptTouchID:()=>can,promptTouchID:async()=>{if(!ok)throw Error('cancelled');}}),native=answer=>({authenticate:(_reason,done)=>setImmediate(done,answer)});
 assert.equal(await confirmOwner({reason:'x',touchID:finger(true,true),native:native('denied'),ask}),true);
 assert.equal(await confirmOwner({reason:'x',touchID:finger(true,false),native:native('ok'),ask}),false,'a refused Touch ID is final');
 assert.equal(await confirmOwner({reason:'x',touchID:finger(false),native:native('ok'),ask}),true);
 assert.equal(await confirmOwner({reason:'x',touchID:finger(false),native:native('denied'),ask}),false);assert.equal(asked,0);
 assert.equal(await confirmOwner({reason:'x',touchID:finger(false),native:native('unavailable'),ask}),true);
 assert.equal(await confirmOwner({reason:'x',touchID:finger(false),native:{authenticate(){throw Error('no');}},ask}),true);
 assert.equal(await confirmOwner({reason:'x',touchID:finger(false),native:{start(){}},ask}),true,'an older helper without authenticate');assert.equal(asked,3);});

test('passkey log: nothing is written by default and an old log is removed',()=>{
 const {createPasskeyLog}=require('../src/passkey-log.cjs'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-log-')),file=path.join(dir,'passkey-requests.log');
 try{fs.writeFileSync(file,'old');createPasskeyLog({file})({rpId:'example.com'});assert.equal(fs.existsSync(file),false);
  createPasskeyLog({file,on:true})({rpId:'example.com'});assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).rpId,'example.com');}finally{fs.rmSync(dir,{recursive:true,force:true});}
 assert.doesNotMatch(read('src/main.cjs'),/Documents\/Codex/);});

test('updates: a Developer ID copy only takes a Developer ID update',()=>{
 const {verifyArgs}=require('../src/local-updater.cjs');assert.deepEqual(verifyArgs('/x/Prism.app',false),['--verify','--deep','--strict','/x/Prism.app']);
 const args=verifyArgs('/x/Prism.app',true);assert.equal(args.at(-1),'/x/Prism.app');assert.equal(args[3],'-R');assert.match(args[4],/^=anchor apple generic and /);});

// A minimal CRX3 file: protobuf header (RSA proof + signed id) in front of the zip bytes.
function crx({tamper=false,version=3}={}){
 const varint=n=>{const out=[];while(n>127){out.push(n&127|128);n>>>=7;}out.push(n);return Buffer.from(out);},field=(tag,body)=>Buffer.concat([varint(tag<<3|2),varint(body.length),body]);
 const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),der=publicKey.export({type:'spki',format:'der'}),id=crypto.createHash('sha256').update(der).digest().subarray(0,16);
 const signed=field(1,id),zip=Buffer.from('PK zip bytes'),size=Buffer.alloc(4);size.writeUInt32LE(signed.length);
 const signature=crypto.sign('sha256',Buffer.concat([Buffer.from('CRX3 SignedData\0'),size,signed,zip]),privateKey);
 const header=Buffer.concat([field(2,Buffer.concat([field(1,der),field(2,signature)])),field(10000,signed)]),head=Buffer.alloc(12);head.write('Cr24');head.writeUInt32LE(version,4);head.writeUInt32LE(header.length,8);
 return Buffer.concat([head,header,tamper?Buffer.from('PK evil bytes'):zip]);}
let library=null;try{library=require.resolve('electron-chrome-web-store');}catch{}
test('extensions: a CRX whose contents were changed after signing is refused',{skip:!library&&'dependencies are not installed'},()=>{
 const {patch}=require('../scripts/crx-signature.cjs'),source=patch(fs.readFileSync(library,'utf8'));assert.equal(patch(source),source,'patching twice changes nothing');
 const local=require('node:module').createRequire(library),module={exports:{}};
 vm.runInThisContext('(function(require,module,exports,__dirname){'+source+'\nmodule.exports.parseCrx=parseCrx;})')(name=>name==='electron'?{app:{},ipcMain:{},session:{}}:local(name),module,module.exports,path.dirname(library));
 const {parseCrx}=module.exports;assert.match(parseCrx(crx()).extensionId,/^[a-p]{32}$/);
 assert.throws(()=>parseCrx(crx({tamper:true})),/Invalid CRX signature/);assert.throws(()=>parseCrx(crx({version:2})),/Unsupported CRX version/);});

test('camera and microphone names stay hidden until the site is allowed',async()=>{
 const code=read('src/page-preload.cjs').match(/executeJavaScript\(`(\(\(states\)=>\{[\s\S]*?\}\)\()\$\{JSON\.stringify\(states\)\}\)`/)[1];
 class Device{constructor(kind,n){this.raw={kind,deviceId:kind+n,label:'Studio '+kind+n,groupId:'g'};}get kind(){return this.raw.kind;}get deviceId(){return this.raw.deviceId;}get label(){return this.raw.label;}get groupId(){return this.raw.groupId;}}
 const devices=[new Device('videoinput',1),new Device('videoinput',2),new Device('audioinput',1),new Device('audiooutput',1)];
 class MediaDevices{async enumerateDevices(){return devices;}async getUserMedia(c){return {getTracks:()=>[...(c.video?[{kind:'video'}]:[]),...(c.audio?[{kind:'audio'}]:[])]};}}
 class Navigator{}const run=states=>{class Media extends MediaDevices{}Object.defineProperties(Media.prototype,Object.getOwnPropertyDescriptors(MediaDevices.prototype));delete Media.prototype.constructor;
  const window={MediaDevices:Media};vm.runInNewContext(code+JSON.stringify(states)+')',{window,MediaDevices:Media,Navigator,navigator:{},Object,Set});return new Media();};
 const media=run({}),before=await media.enumerateDevices();assert.deepEqual(before.map(d=>[d.kind,d.label,d.deviceId]),[['videoinput','',''],['audioinput','',''],['audiooutput','','']]);assert(before[0] instanceof Device);
 await media.getUserMedia({video:true});const after=await media.enumerateDevices();assert.deepEqual(after.map(d=>d.label),['Studio videoinput1','Studio videoinput2','','']);
 assert.equal((await run({camera:'allow',microphone:'allow'}).enumerateDevices()).filter(d=>d.label).length,4);});
