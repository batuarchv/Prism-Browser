// Firefox import (firefox-import.cjs): a synthetic profile with places.sqlite, logins.json and a key4.db made the way
// NSS makes them (PBES2 + AES-256 key, AES-256 logins; the older 3DES layout too). No real Firefox data is used.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const crypto=require('node:crypto');
const ff=require('../src/firefox-import.cjs');const migrate=require('../src/browser-migrate.cjs');

const {makeProfile}=require('./firefox-fixture.cjs');
const home=()=>{const h=fs.mkdtempSync(path.join(os.tmpdir(),'prism-ff-'));return {h,root:path.join(h,'Library','Application Support','Firefox')};};

test('profiles.ini: the profile Firefox really opens comes first, missing ones are skipped',()=>{
 const {h,root}=home();makeProfile(root);const list=ff.geckoProfiles(root);
 assert.equal(list.length,1);assert.equal(list[0].id,'Profiles/abcd.default-release');assert.equal(list[0].passwords,true);assert.equal(list[0].cards,false);
 const found=migrate.detect({home:h,applications:[]});const firefox=found.find(b=>b.id==='firefox');assert.ok(firefox?.gecko);assert.equal(firefox.profiles[0].dir,undefined);
 assert.ok(found.missing.some(b=>b.id==='zen'));
});

for(const aes of [true,false])test('bookmarks, history and passwords come over ('+(aes?'AES':'3DES')+' key)',async()=>{
 const {h,root}=home();makeProfile(root,{aes});
 const data=await migrate.collect({browser:'firefox',profile:'Profiles/abcd.default-release',kinds:{bookmarks:true,history:true,passwords:true},home:h});
 const titles=Object.fromEntries(data.bookmarks.map(b=>[b.title,b.folder]));
 assert.deepEqual(titles,{'Example A':'Bookmarks Toolbar','News':'Bookmarks Toolbar / Work','Old':'Other Bookmarks'},'place: links and tags are skipped');
 assert.equal(data.bookmarks[0].source,'Firefox');
 assert.deepEqual(data.history.map(r=>r.url),['https://example.com/a','https://news.example.org/','http://old.example/']);assert.ok(Math.abs(data.history[0].visitedAt-Date.now())<60000);
 assert.equal(data.locked,false);assert.equal(data.logins.length,2);assert.ok(!JSON.stringify(data.logins).includes('fixture-pass'),'still encrypted after collect');
 const {credentials,skipped}=migrate.geckoDecrypt({browser:'firefox',profile:'Profiles/abcd.default-release',rows:data.logins,home:h});
 assert.deepEqual(credentials,[{origin:'https://accounts.example.com',username:'ada@example.com',password:'fixture-pass-1'}]);assert.equal(skipped,1,'HTTP logins are not kept');
});

test('a Primary Password keeps passwords out but lets the rest through',async()=>{
 const {h,root}=home();makeProfile(root,{primary:'secret'});
 const data=await migrate.collect({browser:'firefox',profile:'Profiles/abcd.default-release',kinds:{bookmarks:true,history:false,passwords:true},home:h});
 assert.equal(data.locked,true);assert.equal(data.logins.length,0);assert.equal(data.bookmarks.length,3);
 assert.throws(()=>migrate.geckoDecrypt({browser:'firefox',profile:'Profiles/abcd.default-release',rows:[],home:h}),e=>e.primaryPassword===true);
});

test('a profile path that leaves the data folder is ignored',()=>{
 const {root}=home();fs.mkdirSync(root,{recursive:true});fs.writeFileSync(path.join(root,'profiles.ini'),'[Profile0]\nName=x\nIsRelative=1\nPath=../../../../etc\n');
 assert.deepEqual(ff.geckoProfiles(root),[]);
});
