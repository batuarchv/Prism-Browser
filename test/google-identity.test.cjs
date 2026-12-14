const test=require('node:test'),assert=require('node:assert/strict');
const {createGoogleIdentity,isSignInHost}=require('../src/google-identity.cjs');
const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Prism/0.61.0 Chrome/156.0.8078.96 Electron/45.2.1 Safari/537.36';
test('only Google sign-in hosts over https',()=>{
 assert.ok(isSignInHost('https://accounts.google.com/v3/signin/identifier?x=1'));assert.ok(isSignInHost('https://accounts.youtube.com/accounts/SetSID'));
 for(const u of ['http://accounts.google.com/','https://mail.google.com/','https://accounts.google.com.evil.test/','https://evil.test/?accounts.google.com','nonsense'])assert.ok(!isSignInHost(u),u);});
test('sign-in requests carry Electron\'s own user agent, others are untouched',()=>{
 const id=createGoogleIdentity({electronUA:UA,enabled:()=>true});
 const h=id.headers({url:'https://accounts.google.com/v3/signin/identifier',requestHeaders:{'user-agent':'Chrome-shaped','Accept':'*/*'}});
 assert.deepEqual(h,{'Accept':'*/*','User-Agent':UA});
 assert.equal(id.headers({url:'https://www.google.com/',requestHeaders:{'User-Agent':'x'}}),null);});
test('off switch and a user agent without Electron leave requests alone',()=>{
 assert.equal(createGoogleIdentity({electronUA:UA,enabled:()=>false}).headers({url:'https://accounts.google.com/',requestHeaders:{}}),null);
 assert.equal(createGoogleIdentity({electronUA:'Mozilla/5.0 Chrome/156',enabled:()=>true}).headers({url:'https://accounts.google.com/',requestHeaders:{}}),null);});
