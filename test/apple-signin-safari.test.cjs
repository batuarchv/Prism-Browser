// Apple sign-in from Safari: reads Safari's Cookies.binarycookies and keeps only Apple's cookies.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const apple=require('../src/apple-signin.cjs');
// Writes a Safari cookie file the way Safari lays it out (one page).
function record({domain,name,path:p='/',value,flags=0,expires}){
 const strings=[domain,name,p,value].map(s=>Buffer.from(s+'\0','utf8'));const head=56;const offsets=[];let at=head;for(const s of strings){offsets.push(at);at+=s.length;}
 const r=Buffer.alloc(at);r.writeUInt32LE(at,0);r.writeUInt32LE(0,4);r.writeUInt32LE(flags,8);r.writeUInt32LE(0,12);offsets.forEach((o,i)=>r.writeUInt32LE(o,16+i*4));
 r.writeDoubleLE(expires-978307200,40);r.writeDoubleLE(0,48);let o=head;for(const s of strings){s.copy(r,o);o+=s.length;}return r;}
function file(cookies){const recs=cookies.map(record);const headLen=8+4*recs.length+4;const offsets=[];let at=headLen;for(const r of recs){offsets.push(at);at+=r.length;}
 const page=Buffer.alloc(at);page.writeUInt32BE(0x100,0);page.writeUInt32LE(recs.length,4);offsets.forEach((o,i)=>page.writeUInt32LE(o,8+i*4));let o=headLen;for(const r of recs){r.copy(page,o);o+=r.length;}
 const head=Buffer.alloc(12);head.write('cook',0,'latin1');head.writeUInt32BE(1,4);head.writeUInt32BE(page.length,8);return Buffer.concat([head,page]);}
const later=Math.floor(Date.now()/1000)+86400;
const sample=[{domain:'.apple.com',name:'myacinfo',value:'secret-a',flags:5,expires:later},{domain:'.music.apple.com',name:'media-user-token',value:'secret-b',flags:1,expires:later},
 {domain:'.example.com',name:'sid',value:'other',expires:later},{domain:'.apple.com',name:'old',value:'x',expires:Math.floor(Date.now()/1000)-10},{domain:'www.icloud.com',name:'X-APPLE-WEBAUTH-USER',value:'v',flags:1,expires:later}];

test('parses Safari cookie records',()=>{const c=apple.parse(file(sample));assert.equal(c.length,5);
 assert.deepEqual({...c[0],expires:Math.round(c[0].expires)},{domain:'.apple.com',name:'myacinfo',path:'/',value:'secret-a',secure:true,httpOnly:true,expires:later});
 assert.throws(()=>apple.parse(Buffer.from('nope0000')),/not a Safari cookie file/);});

test('keeps only unexpired apple.com and icloud.com cookies, as Electron cookies',()=>{
 const list=apple.parse(file(sample)).filter(c=>apple.isAppleHost(c.domain));assert.equal(list.length,4);assert.ok(apple.signedIn(list));
 const {cookies,skipped}=apple.toCookies(list);assert.equal(skipped,1);
 assert.deepEqual(cookies.map(c=>[c.url,c.name,c.domain,c.secure,c.httpOnly]),[['https://apple.com/','myacinfo','.apple.com',true,true],['https://music.apple.com/','media-user-token','.music.apple.com',true,false],['https://www.icloud.com/','X-APPLE-WEBAUTH-USER',undefined,true,false]]);
 for(const h of ['notapple.com','apple.com.evil.test'])assert.ok(!apple.isAppleHost(h),h);});

test('bring copies the sign-in into the session, and says when Safari is signed out',async()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'prism-safari-'));
 try{const dir=path.join(home,'Library','Containers','com.apple.Safari','Data','Library','Cookies');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'Cookies.binarycookies'),file(sample));const set=[];let flushed=false;
  const ses={cookies:{set:async c=>{set.push(c.name);},flushStore:async()=>{flushed=true;}}};
  assert.deepEqual(await apple.bring({ses,home}),{cookies:3});assert.deepEqual(set,['myacinfo','media-user-token','X-APPLE-WEBAUTH-USER']);assert.ok(flushed);
  fs.writeFileSync(path.join(dir,'Cookies.binarycookies'),file(sample.slice(2)));await assert.rejects(apple.bring({ses,home}),/aren’t signed in/);}
 finally{fs.rmSync(home,{recursive:true,force:true});}});

test('offered on Apple\'s sign-in frame and from the File menu',()=>{
 assert.ok(apple.isSignInFrame('https://idmsa.apple.com/appleauth/auth/authorize/signin?x=1'));assert.ok(!apple.isSignInFrame('https://music.apple.com/tr/browse'));
 const main=fs.readFileSync(path.join(__dirname,'..','src','main.cjs'),'utf8');assert.match(main,/did-frame-navigate',\(_event,url\)=>\{if\(!isPrivate&&appleSignin\.isSignInFrame\(url\)\)offerAppleSignin\(t\)/);assert.match(main,/label:'Apple Sign-In from Safari…'/);});

test('without Full Disk Access, Safari\'s open Apple Music tab hands over the sign-in',async()=>{
 const reply=obj=>async()=>({stdout:JSON.stringify(obj)});
 const page={cookie:'media-user-token=abc; itua=TR',storage:{'music.ampwebplay.media-user-token':'abc','other':'x'}};
 const data=await apple.readSafariTab({exec:reply({result:JSON.stringify(page)})});
 assert.deepEqual(data.cookies,[{name:'media-user-token',value:'abc'},{name:'itua',value:'TR'}]);assert.equal(data.storage['music.ampwebplay.media-user-token'],'abc');
 await assert.rejects(apple.readSafariTab({exec:reply({error:'notab'})}),/Open music\.apple\.com in Safari/);
 await assert.rejects(apple.readSafariTab({exec:reply({error:'javascript',message:'You must enable the "Allow JavaScript from Apple Events" option'})}),/Develop → Allow JavaScript from Apple Events/);
 await assert.rejects(apple.readSafariTab({exec:async()=>{throw Object.assign(Error('x'),{stderr:'Not authorized to send Apple events to Safari. (-1743)'});}}),/Automation/);
 await assert.rejects(apple.readSafariTab({exec:reply({result:JSON.stringify({cookie:'a=b',storage:{}})})}),/aren’t signed in/);
 const set=[];let script='';const wc={executeJavaScript:async c=>{script=c;return true;}};
 const r=await apple.applySafariTab({ses:{cookies:{set:async c=>set.push(c),flushStore:async()=>{}}},wc,data});
 assert.deepEqual(r,{cookies:2,storage:2});assert.equal(set[0].domain,'.apple.com');assert.match(script,/localStorage\.setItem/);assert.match(script,/music\.ampwebplay\.media-user-token/);});
