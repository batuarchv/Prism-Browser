const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const Module=require('node:module'),realLoad=Module._load;Module._load=function(req,...rest){if(req==='electron')return {dialog:{},app:{}};return realLoad.call(this,req,...rest);};
const {createPasswords}=require('../src/passwords.cjs');Module._load=realLoad;
const entries=[{origin:'https://github.com',username:'batu',password:'p,a"ss'},{origin:'https://evil.example',username:'=cmd()',password:'x'}];
function make(answers,file){return createPasswords({app:{getPath:()=>os.tmpdir()},window:()=>null,settings:{},readVault:()=>entries,writeVault:()=>true,activeTab:()=>null,emit(){},
 dialogs:{showMessageBox:async()=>({response:answers.shift()}),showSaveDialog:async()=>({canceled:!file,filePath:file})}});}
test('CSV uses Chrome columns, quotes commas and quotes, and keeps every value as it is',()=>{const csv=make([]).toCSV(entries).split('\n');
 assert.strictEqual(csv[0],'name,url,username,password,note');assert.strictEqual(csv[1],'github.com,https://github.com,batu,"p,a""ss",');assert.strictEqual(csv[2],'evil.example,https://evil.example,"=cmd()",x,');
 assert.deepStrictEqual(require('../src/password-data.cjs').importRows(make([]).toCSV(entries)).entries,entries,'what comes out goes back in unchanged');});
test('export writes the file only after both confirmations',async()=>{const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'pe-')),'out.csv');
 assert.deepStrictEqual(await make([0],file).exportCSV(),{cancelled:true});assert.ok(!fs.existsSync(file));
 const r=await make([1],file).exportCSV();assert.strictEqual(r.exported,2);assert.match(fs.readFileSync(file,'utf8'),/github\.com,https:\/\/github\.com,batu/);assert.strictEqual(fs.statSync(file).mode&0o777,0o600);});
