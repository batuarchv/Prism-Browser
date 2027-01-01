const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createReleaseKey,SERVICE}=require('../scripts/release-key.cjs');
const pair=()=>{const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');return {key:Buffer.from(privateKey.export({type:'pkcs8',format:'pem'})),expected:publicKey.export({type:'spki',format:'pem'})};};
// A Keychain that holds one item and remembers how it was asked.
function keychain({lose=false,refuse=false}={}){let value=null;const calls=[];
 const run=args=>{calls.push(args);const [command]=args;
  if(command==='find-generic-password'){if(value===null||refuse)throw Error('The specified item could not be found in the keychain.');return (lose?Buffer.from('something else').toString('base64'):value)+'\n';}
  if(command==='delete-generic-password'){if(value===null)throw Error('not found');value=null;return '';}
  if(command==='add-generic-password'){value=args[args.indexOf('-w')+1];return '';}
  throw Error('unexpected '+command);};
 return {run,calls,get value(){return value;}};}
const temp=()=>path.join(fs.mkdtempSync(path.join(os.tmpdir(),'release-key-')),'key.pem');
test('the key moves from its file into the Keychain, and the file goes only after it came back the same',()=>{const {key,expected}=pair(),file=temp(),chain=keychain(),said=[];fs.writeFileSync(file,key);
 const keys=createReleaseKey({run:chain.run,file,expected,log:m=>said.push(m)});
 assert.ok(keys.read().equals(key),'the file still works before the move');assert.match(said[0],/release-key\.cjs move/);
 assert.equal(keys.move(),'moved');assert.equal(fs.existsSync(file),false);assert.ok(keys.read().equals(key));assert.equal(said.length,1,'no reminder once it is in the Keychain');
 const add=chain.calls.find(a=>a[0]==='add-generic-password');assert.deepEqual(add.slice(add.indexOf('-T'),add.indexOf('-T')+2),['-T',''],'no program is trusted with it, so macOS asks');assert.ok(add.includes(SERVICE));
 assert.doesNotMatch(chain.value,/PRIVATE KEY/,'one line, not the PEM itself');assert.equal(keys.move(),'already');assert.doesNotMatch(said.join(' '),/PRIVATE KEY/);});
test('the file stays when the Keychain does not give the key back, or was not allowed',()=>{for(const trouble of [{lose:true},{refuse:true}]){const {key,expected}=pair(),file=temp();fs.writeFileSync(file,key);
  const keys=createReleaseKey({run:keychain(trouble).run,file,expected,log(){}});assert.throws(()=>keys.move(),/still where it was/);assert.ok(fs.readFileSync(file).equals(key));}});
test('a key other than the one installed copies trust is never stored or used',()=>{const {key}=pair(),{expected}=pair(),file=temp(),chain=keychain();fs.writeFileSync(file,key);
 const keys=createReleaseKey({run:chain.run,file,expected,log(){}});assert.throws(()=>keys.read(),/does not match/);assert.throws(()=>keys.move(),/does not match/);assert.equal(chain.value,null);assert.ok(fs.existsSync(file));
 assert.throws(()=>createReleaseKey({run:chain.run,file:temp(),expected,log(){}}).read(),/No release key/);});
test('asking can be turned off, and publishing takes the key from here',()=>{const {key,expected}=pair(),file=temp(),chain=keychain();fs.writeFileSync(file,key);
 createReleaseKey({run:chain.run,file,expected,log(){}}).move({ask:false});assert.equal(chain.calls.find(a=>a[0]==='add-generic-password').includes('-T'),false);
 const publish=fs.readFileSync(path.join(__dirname,'../scripts/publish-local.cjs'),'utf8');assert.match(publish,/require\('\.\/release-key\.cjs'\)\.createReleaseKey\(\{expected:config\.publicKey\}\)\.read\(\)/);assert.doesNotMatch(publish,/\.pem/);
 assert.match(fs.readFileSync(path.join(__dirname,'../.gitignore'),'utf8'),/\.prism-release-key\.pem/);});
