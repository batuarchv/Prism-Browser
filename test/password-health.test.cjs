const test=require('node:test'),assert=require('node:assert/strict');
const {strength,reuseCounts,leakCounts,report,createPasswordHealth,changePasswordURL,sha1,RANGE}=require('../src/password-health.cjs');
const stub=require('./hibp-stub.cjs');
// Synthetic logins only; none of these is anyone's real password.
const rows=()=>[
 {origin:'https://mail.example',username:'ada',password:'fixture-leaked-password'},
 {origin:'https://shop.example',username:'ada',password:'Same-Fixture-7#Qx'},
 {origin:'https://bank.example',username:'ada@example.com',password:'Same-Fixture-7#Qx'},
 {origin:'https://forum.example',username:'ada',password:'sunshine1'},
 {origin:'https://notes.example',username:'ada',password:'k7Lp-q2Wz-9vRt'}];
test('weak passwords: common, short, patterns, personal words, simple words with digits',()=>{
 for(const [p,reason] of [['password1','common'],['Sunshine2024!','common'],['Fenerbahce1907','common'],['aaaaaaaa','common'],['12.05.1998','common'],['xK9#m','short'],['abcdefgh1','pattern'],['poiuytrewq9','pattern'],['abcabcabc','pattern'],['Bluebird99','simple']])assert.equal(strength(p).reason,reason,p);
 assert.equal(strength('Netflix2023x',{origin:'https://www.netflix.com'}).reason,'personal');
 assert.equal(strength('adalovelace!',{username:'adalovelace@example.com'}).reason,'personal');
 for(const p of ['k7Lp-q2Wz-9vRt','Tr0ub4dor&3','correcthorsebatterystaple','xK9#mPq2'])assert.equal(strength(p).weak,false,p);});
test('reuse counts other logins with the very same password',()=>{assert.deepEqual(reuseCounts(rows()),[0,1,1,0,0]);});
test('leak check sends only the 5-character hash prefix and ignores padded rows',async()=>{
 stub.calls.length=0;const passwords=rows().map(r=>r.password);const {counts,failed}=await leakCounts(passwords,{fetch:stub});
 assert.equal(failed,0);assert.deepEqual(counts,[42,0,0,0,0]);
 assert.equal(stub.calls.length,new Set(passwords.map(p=>sha1(p).slice(0,5))).size,'one request per distinct prefix');
 for(const c of stub.calls){assert.match(c.url,new RegExp('^'+RANGE.replace(/\./g,'\\.')+'[0-9A-F]{5}$'));assert.equal(c.headers['Add-Padding'],'true');}
 const sent=JSON.stringify(stub.calls);for(const p of passwords){assert.ok(!sent.includes(p));assert.ok(!sent.includes(sha1(p)));assert.ok(!sent.includes(sha1(p).slice(5)));}
 assert.ok(!sent.includes('example'),'no website is sent');});
test('the report carries findings, never passwords, and sorts leaked first',()=>{
 const r=report(rows());const text=JSON.stringify(r);for(const e of rows())assert.ok(!text.includes(e.password));
 assert.deepEqual(r.counts,{leaked:0,reused:2,weak:1,unchecked:5});assert.equal(r.total,5);
 assert.deepEqual(r.issues.map(i=>i.origin),['https://bank.example','https://shop.example','https://forum.example']);});
test('a check finds the leak, keeps it in memory, and drops it once the password changes',async()=>{
 let vault=rows(),clock=1000;const h=createPasswordHealth({read:()=>vault,fetch:stub,now:()=>clock});
 assert.equal(h.summary().checkedAt,null);const r=await h.check();
 assert.equal(r.counts.leaked,1);assert.equal(r.issues[0].origin,'https://mail.example');assert.equal(r.issues[0].leaked,42);assert.equal(r.checkedAt,1000);assert.equal(r.counts.unchecked,0);
 vault=vault.map(e=>e.origin==='https://mail.example'?{...e,password:'New-Fixture-3$Lm9'}:e);
 const after=h.summary();assert.equal(after.counts.leaked,0);assert.equal(after.issues.find(i=>i.origin==='https://mail.example'),undefined);assert.equal(after.counts.unchecked,1);});
test('offline and partial failures are reported, not mistaken for "no leaks"',async()=>{
 const vault=rows();const offline=createPasswordHealth({read:()=>vault,fetch:async()=>{throw Error('offline');}});
 const r=await offline.check();assert.equal(r.error,'offline');assert.equal(r.checkedAt,null);assert.ok(r.issues.every(i=>i.leaked===null));
 let n=0;const flaky=createPasswordHealth({read:()=>vault,fetch:async(url,o)=>{if(n++===0)return {ok:false,status:503,text:async()=>''};return stub(url,o);}});
 assert.equal((await flaky.check()).error,'partial');});
test('concurrent checks share one run',async()=>{let calls=0;const h=createPasswordHealth({read:rows,fetch:async(u,o)=>{calls++;return stub(u,o);}});await Promise.all([h.check(),h.check()]);assert.equal(calls,new Set(rows().map(r=>sha1(r.password).slice(0,5))).size);});
test('change-password links use the well-known address on HTTPS only',()=>{assert.equal(changePasswordURL('https://mail.example'),'https://mail.example/.well-known/change-password');assert.equal(changePasswordURL('http://mail.example'),null);assert.equal(changePasswordURL('nope'),null);});
