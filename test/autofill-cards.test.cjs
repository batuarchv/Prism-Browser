// 0.56 AutoFill: the card and contact store, Chromium Web Data import, and the in-page field finder's script.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createWallet,card,validCard,brandOf,cardLabel,address}=require('../src/wallet.cjs');
const migrate=require('../src/browser-migrate.cjs');const {fillScript,probeScript}=require('../src/autofill-fields.cjs');
const store=()=>{let rows=[],addr=[];return {wallet:createWallet({read:()=>structuredClone(rows),write:v=>{rows=v;},readAddresses:()=>structuredClone(addr),writeAddresses:v=>{addr=v;}}),rows:()=>rows,addr:()=>addr};};
const year=new Date().getFullYear()+3;
test('cards: brand, masked list, no security code, saving a number twice updates it',()=>{const s=store();
 s.wallet.save({name:'Ada',number:'4111 1111 1111 1111',month:8,year,cvc:'123'});s.wallet.save({name:'Ada L',number:'4111111111111111',month:9,year,nickname:'Travel'});
 assert.equal(s.rows().length,1);assert.equal(s.rows()[0].cvc,undefined);assert.equal(s.rows()[0].month,9);
 const [row]=s.wallet.list();assert.equal(row.brand,'visa');assert.equal(row.last4,'1111');assert(!JSON.stringify(s.wallet.list()).includes('4111111111111111'));
 assert.equal(cardLabel(row),'Travel •••• 1111');assert.equal(brandOf('5555555555554444').id,'mastercard');assert.equal(brandOf('378282246310005').id,'amex');assert.equal(brandOf('9792000000000001').id,'troy');
 assert.throws(()=>card({name:'x',number:'4111111111111112',month:1,year}),/Check the card number/);assert.throws(()=>card({name:'x',number:'4111111111111111',month:1,year:2020}),/expired|valid expiry/);
 s.wallet.update(row.id,{nickname:'',month:2});assert.equal(s.rows()[0].nickname,undefined);assert.equal(s.rows()[0].month,2);assert.equal(s.rows()[0].number,'4111111111111111');
 assert.deepEqual(s.wallet.known({number:'4111111111111111',month:2,year}),{state:'same',id:row.id});assert.equal(s.wallet.known({number:'4111111111111111',month:3,year}).state,'newer');assert.equal(s.wallet.known({number:'5555555555554444',month:3,year}),null);});
test('imports keep saved cards, take a later expiry, skip expired and broken ones',()=>{const s=store();s.wallet.save({name:'Mine',number:'4111111111111111',month:1,year,nickname:'Mine'});
 const r=s.wallet.mergeCards([{name:'Other',number:'4111111111111111',month:6,year},{name:'Old',number:'5555555555554444',month:1,year:2019},{name:'Bad',number:'1234',month:1,year},{name:'New',number:'378282246310005',month:2,year}],'Chrome');
 assert.deepEqual([r.added,r.updated,r.skipped],[1,1,2]);const mine=r.next.find(c=>c.number==='4111111111111111');assert.equal(mine.name,'Mine');assert.equal(mine.month,6);assert.equal(r.next.find(c=>c.number==='378282246310005').source,'Chrome');});
test('contacts: one identifying field, dedupe on import, no control characters',()=>{const s=store();assert.throws(()=>address({city:'Istanbul'}));
 s.wallet.saveAddress({name:'Ada‮ Lovelace',email:'ada@example.com',street:'1 Main\nApt 2'});const r=s.wallet.mergeAddresses([{name:'Ada Lovelace',email:'ada@example.com',street:'1 Main\nApt 2',city:'London'},{given:'Grace',family:'Hopper'}],'Arc');
 assert.equal(r.added,1);assert.equal(r.next[0].city,'London');assert.equal(r.next[1].name,'Grace Hopper');assert(!JSON.stringify(s.addr()).includes('‮'));});
test('Chromium Web Data: cards decrypt with the browser key, addresses from token tables',async t=>{
 let DatabaseSync;try{({DatabaseSync}=require('node:sqlite'));}catch{return t.skip('node:sqlite unavailable');}
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'prism-webdata-'));try{
  const dir=path.join(home,'Library/Application Support/Google/Chrome/Default');fs.mkdirSync(dir,{recursive:true});
  const key=crypto.pbkdf2Sync('fixture','saltysalt',1003,16,'sha1');const enc=text=>{const c=crypto.createCipheriv('aes-128-cbc',key,Buffer.alloc(16,32));return Buffer.concat([Buffer.from('v10'),c.update(text),c.final()]);};
  const db=new DatabaseSync(path.join(dir,'Web Data'));
  db.exec('CREATE TABLE credit_cards(guid,name_on_card,expiration_month,expiration_year,card_number_encrypted BLOB,date_modified);CREATE TABLE masked_credit_cards(id,last_four);CREATE TABLE addresses(guid,record_type);CREATE TABLE address_type_tokens(guid,type,value,verification_status)');
  db.prepare('INSERT INTO credit_cards VALUES(?,?,?,?,?,0)').run('g1','Ada',8,year,enc('4111111111111111'));
  db.exec("INSERT INTO addresses VALUES('a1',0)");const tok=db.prepare('INSERT INTO address_type_tokens VALUES(?,?,?,0)');for(const [k,v] of [[7,'Ada L'],[9,'ada@example.com'],[77,'1 Main\nApt 2'],[33,'Istanbul'],[35,'34000'],[36,'TR'],[999,'ignored']])tok.run('a1',k,v);db.close();
  const profile=migrate.detect({home,applications:[]}).find(b=>b.id==='chrome').profiles[0];assert.equal(profile.cards,true);
  const out=await migrate.collect({browser:'chrome',profile:'Default',kinds:{cards:true,addresses:true},home});
  assert.equal(out.cards.length,1);assert(!JSON.stringify(out.cards).includes('4111111111111111'),'numbers stay encrypted until decryptCards');
  const {cards}=migrate.decryptCards(out.cards,key);assert.equal(cards[0].number,'4111111111111111');assert.equal(cards[0].nickname,'');
  assert.equal(migrate.decryptCards(out.cards,crypto.randomBytes(16)).cards.filter(c=>/^\d{12,19}$/.test(c.number)&&c.number==='4111111111111111').length,0,'a wrong key never yields the card');
  assert.deepEqual({name:out.addresses[0].name,street:out.addresses[0].street,city:out.addresses[0].city,country:out.addresses[0].country},{name:'Ada L',street:'1 Main\nApt 2',city:'Istanbul',country:'TR'});
 }finally{fs.rmSync(home,{recursive:true,force:true});}});
test('the in-page fill script is self-contained and only fills what it was given',()=>{
 const script=fillScript({kind:'card',allowNumber:false,data:{name:'Ada',number:'4111111111111111',month:8,year}});assert.doesNotThrow(()=>new Function(script));assert.doesNotThrow(()=>new Function(probeScript));
 assert(!probeScript.includes('4111'));});
