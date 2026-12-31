// A synthetic Firefox profile made the way Firefox and NSS make one (places.sqlite, logins.json, key4.db), for
// firefox-import.test.cjs and privacy-basics-flow.cjs. No real Firefox data.
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
// ---- a tiny DER writer
const len=n=>n<128?Buffer.from([n]):n<256?Buffer.from([0x81,n]):Buffer.from([0x82,n>>8,n&255]);
const tlv=(tag,body)=>Buffer.concat([Buffer.from([tag]),len(body.length),body]);
const seq=(...items)=>tlv(0x30,Buffer.concat(items));const oct=b=>tlv(0x04,b);
const intg=n=>{const bytes=[];do{bytes.unshift(n&255);n>>=8;}while(n);if(bytes[0]&0x80)bytes.unshift(0);return tlv(0x02,Buffer.from(bytes));};
const oid=s=>{const p=s.split('.').map(Number),out=[p[0]*40+p[1]];for(const n of p.slice(2)){const b=[n&127];let v=n>>7;while(v){b.unshift((v&127)|128);v>>=7;}out.push(...b);}return tlv(0x06,Buffer.from(out));};
function pbes2(plain,globalSalt,password=''){const salt=crypto.randomBytes(32),iv=crypto.randomBytes(14),iter=1000;
 const k=crypto.createHash('sha1').update(globalSalt).update(password).digest(),key=crypto.pbkdf2Sync(k,salt,iter,32,'sha256');
 const c=crypto.createCipheriv('aes-256-cbc',key,Buffer.concat([Buffer.from([4,14]),iv])),data=Buffer.concat([c.update(plain),c.final()]);
 return seq(seq(oid('1.2.840.113549.1.5.13'),seq(seq(oid('1.2.840.113549.1.5.12'),seq(oct(salt),intg(iter),intg(32),seq(oid('1.2.840.113549.2.9')))),seq(oid('2.16.840.1.101.3.4.1.42'),oct(iv)))),oct(data));}
function pbe3des(plain,globalSalt,password=''){const entrySalt=crypto.randomBytes(20);
 const hp=crypto.createHash('sha1').update(globalSalt).update(password).digest(),pes=entrySalt,chp=crypto.createHash('sha1').update(hp).update(entrySalt).digest(),h=d=>crypto.createHmac('sha1',chp).update(d).digest();
 const k=Buffer.concat([h(Buffer.concat([pes,entrySalt])),h(Buffer.concat([h(pes),entrySalt]))]);const c=crypto.createCipheriv('des-ede3-cbc',k.subarray(0,24),k.subarray(32,40));
 return seq(seq(oid('1.2.840.113549.1.12.5.1.3'),seq(oct(entrySalt),intg(1))),oct(Buffer.concat([c.update(plain),c.final()])));}
function sdr(text,key,aes=true){const iv=crypto.randomBytes(aes?16:8),c=crypto.createCipheriv(aes?'aes-256-cbc':'des-ede3-cbc',key.subarray(0,aes?32:24),iv);
 return seq(oct(Buffer.from('f8000000000000000000000000000001','hex')),seq(oid(aes?'2.16.840.1.101.3.4.1.42':'1.2.840.113549.3.7'),oct(iv)),oct(Buffer.concat([c.update(text),c.final()]))).toString('base64');}

function makeProfile(root,{aes=true,primary=''}={}){
 const dir=path.join(root,'Profiles','abcd.default-release');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(root,'profiles.ini'),'[Install4F96D1932A9F858E]\nDefault=Profiles/abcd.default-release\nLocked=1\n\n[Profile1]\nName=old\nIsRelative=1\nPath=Profiles/zzzz.default\n\n[Profile0]\nName=default-release\nIsRelative=1\nPath=Profiles/abcd.default-release\n\n[General]\nStartWithLastProfile=1\nVersion=2\n');
 const places=new DatabaseSync(path.join(dir,'places.sqlite'));
 places.exec("CREATE TABLE moz_places(id INTEGER PRIMARY KEY,url TEXT,title TEXT,hidden INTEGER DEFAULT 0,last_visit_date INTEGER);CREATE TABLE moz_bookmarks(id INTEGER PRIMARY KEY,type INTEGER,fk INTEGER,parent INTEGER,position INTEGER,title TEXT,guid TEXT);");
 const now=Date.now()*1000;
 places.exec(`INSERT INTO moz_places VALUES(1,'https://example.com/a','Example A',0,${now}),(2,'https://news.example.org/','News',0,${now-5e6}),(3,'place:sort=8','Recent',0,NULL),(4,'https://hidden.example/','Hidden',1,${now}),(5,'http://old.example/','Old',0,${now-9e9})`);
 places.exec(`INSERT INTO moz_bookmarks VALUES(1,2,NULL,0,0,'','root________'),(2,2,NULL,1,0,'menu','menu________'),(3,2,NULL,1,1,'toolbar','toolbar_____'),(4,2,NULL,1,2,'tags','tags________'),(5,2,NULL,1,3,'unfiled','unfiled_____'),
  (10,1,1,3,0,'Example A','x1'),(11,2,NULL,3,1,'Work','x2'),(12,1,2,11,0,'News','x3'),(13,1,3,2,0,'Recent','x4'),(14,1,2,4,0,'tagged','x5'),(15,1,5,5,0,'Old','x6')`);
 places.close();
 const globalSalt=crypto.randomBytes(20),key=crypto.randomBytes(aes?32:24),wrap=aes?pbes2:pbe3des;
 const k4=new DatabaseSync(path.join(dir,'key4.db'));k4.exec('CREATE TABLE metaData(id TEXT PRIMARY KEY,item1,item2);CREATE TABLE nssPrivate(id INTEGER PRIMARY KEY,a11,a102)');
 k4.prepare('INSERT INTO metaData VALUES(?,?,?)').run('password',globalSalt,wrap(Buffer.from('password-check\x02\x02','latin1'),globalSalt,primary));
 k4.prepare('INSERT INTO nssPrivate(a11,a102) VALUES(?,?)').run(wrap(key,globalSalt,primary),Buffer.from('f8000000000000000000000000000001','hex'));k4.close();
 fs.writeFileSync(path.join(dir,'logins.json'),JSON.stringify({nextId:3,logins:[{id:1,hostname:'https://accounts.example.com',encryptedUsername:sdr('ada@example.com',key,aes),encryptedPassword:sdr('fixture-pass-1',key,aes)},{id:2,hostname:'http://insecure.example',encryptedUsername:sdr('bob',key,aes),encryptedPassword:sdr('fixture-pass-2',key,aes)}]}));
 return dir;
}
module.exports={makeProfile};
