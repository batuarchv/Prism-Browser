// Import from Firefox and the browsers built on it (Zen, LibreWolf), 0.70: bookmarks, history and saved passwords.
// Like browser-migrate.cjs it only reads: places.sqlite is opened from a private copy, logins.json and key4.db are read
// as they are, and nothing is written back. Firefox keeps its password key in key4.db, protected by the Primary
// Password. When there is none (Firefox's default) the key opens with an empty password, so no macOS prompt is needed;
// with a Primary Password Prism can't read passwords and imports the rest.
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const {bookmark,webURL}=require('./library.cjs');const {credential}=require('./password-data.cjs');

// id, name, data folder under ~/Library/Application Support, app bundle, bundle id, download page.
const GECKO=[
 ['firefox','Firefox','Firefox','Firefox.app','org.mozilla.firefox','https://www.mozilla.org/firefox/'],
 ['zen','Zen','zen','Zen.app','app.zen-browser.zen','https://zen-browser.app/'],
 ['librewolf','LibreWolf','librewolf','LibreWolf.app','io.gitlab.librewolf-community','https://librewolf.net/']
];
const HISTORY_LIMIT=2000;
const exists=file=>{try{fs.accessSync(file,fs.constants.R_OK);return true;}catch{return false;}};
const support=home=>path.join(home,'Library','Application Support');
const isGecko=id=>GECKO.some(b=>b[0]===id);

// profiles.ini: [ProfileN] sections with Name, Path and IsRelative, and [Install…] sections whose Default is the
// profile that copy of Firefox really opens. That one comes first.
function parseIni(text){const out=[];let cur=null;for(const raw of String(text).split(/\r?\n/)){const line=raw.trim();if(!line||line[0]===';'||line[0]==='#')continue;
 const head=line.match(/^\[(.+)\]$/);if(head){cur={section:head[1],values:{}};out.push(cur);continue;}const eq=line.indexOf('=');if(cur&&eq>0)cur.values[line.slice(0,eq).trim()]=line.slice(eq+1).trim();}return out;}
function geckoProfiles(root){
 let ini=[];try{ini=parseIni(fs.readFileSync(path.join(root,'profiles.ini'),'utf8'));}catch{return [];}
 const used=new Set(ini.filter(s=>/^Install/i.test(s.section)&&s.values.Default).map(s=>s.values.Default));
 const list=[];
 for(const s of ini){if(!/^Profile\d+$/i.test(s.section)||!s.values.Path)continue;const rel=s.values.IsRelative!=='0';const dir=rel?path.join(root,s.values.Path):s.values.Path;
  if(rel&&path.relative(root,dir).startsWith('..'))continue;
  const p={id:s.values.Path.slice(0,300),name:String(s.values.Name||path.basename(dir)).slice(0,80),dir,bookmarks:exists(path.join(dir,'places.sqlite')),history:exists(path.join(dir,'places.sqlite')),passwords:exists(path.join(dir,'logins.json'))&&exists(path.join(dir,'key4.db')),cards:false,addresses:false,used:used.has(s.values.Path)||s.values.Default==='1'};
  if(p.bookmarks||p.passwords)list.push(p);}
 return list.sort((a,b)=>Number(b.used)-Number(a.used)).slice(0,12).map(({used:_,...p})=>p);
}
// The browsers found, in the shape browser-migrate.detect() uses. The profile folder stays here (dir is left out).
function detect({home,app}){const found=[],missing=[];
 for(const [id,name,folder,bundle] of GECKO){const profiles=geckoProfiles(path.join(support(home),folder)).map(({dir:_,...p})=>p);
  if(profiles.length)found.push({id,name,app:app(bundle),gecko:true,profiles});else missing.push({id,name,app:app(bundle),installed:!!app(bundle)});}
 return {found,missing};}
function profileDir(browser,profile,home){const entry=GECKO.find(b=>b[0]===browser);if(!entry)throw Error('Unknown browser.');
 const found=geckoProfiles(path.join(support(home),entry[2])).find(p=>p.id===profile)||null;if(!found)throw Error(entry[1]+' profile was not found.');return found.dir;}

// ---- places.sqlite
const ROOTS={'menu________':'','toolbar_____':'Bookmarks Toolbar','unfiled_____':'Other Bookmarks','mobile______':'Mobile Bookmarks'};
function placesBookmarks(db,source){
 const rows=db.prepare('SELECT b.id,b.type,b.parent,b.title,b.guid,b.position,p.url FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id=b.fk ORDER BY b.parent,b.position').all();
 const children=new Map();for(const r of rows){if(!children.has(r.parent))children.set(r.parent,[]);children.get(r.parent).push(r);}
 const result=[];const walk=(id,folders,depth)=>{if(depth>40)return;for(const r of children.get(id)||[]){if(result.length>=20000)return;
  if(r.type===1){const url=webURL(r.url);if(url)result.push({...bookmark({url,title:r.title||url,folder:folders.join(' / ').slice(0,200)}),source});}
  else if(r.type===2&&r.guid!=='tags________'){const name=r.guid in ROOTS?ROOTS[r.guid]:String(r.title||'');walk(r.id,name?[...folders,name]:folders,depth+1);}}};
 const root=rows.find(r=>r.guid==='root________');if(root)walk(root.id,[],0);
 return result;
}
function placesHistory(db){return db.prepare("SELECT url,title,CAST(last_visit_date AS TEXT) AS t FROM moz_places WHERE hidden=0 AND last_visit_date IS NOT NULL AND (url LIKE 'https://%' OR url LIKE 'http://%') ORDER BY last_visit_date DESC LIMIT "+HISTORY_LIMIT).all().map(r=>({url:r.url,title:r.title,visitedAt:Math.round(Number(r.t)/1000)}));}

// ---- NSS (key4.db) and logins.json
// A small DER reader: enough for the PKCS#5 structures NSS stores.
function der(buf,at=0){const tag=buf[at];let len=buf[at+1],head=2;if(len&0x80){const n=len&0x7f;if(n>4)throw Error('bad DER');len=0;for(let i=0;i<n;i++)len=len*256+buf[at+2+i];head=2+n;}
 const start=at+head,end=start+len;if(end>buf.length)throw Error('bad DER');const node={tag,value:buf.subarray(start,end),end};
 if(tag===0x30){node.items=[];for(let i=start;i<end;){const c=der(buf,i);node.items.push(c);i=c.end;}}return node;}
function oid(bytes){const out=[Math.floor(bytes[0]/40),bytes[0]%40];let n=0;for(let i=1;i<bytes.length;i++){n=n*128+(bytes[i]&0x7f);if(!(bytes[i]&0x80)){out.push(n);n=0;}}return out.join('.');}
const int=bytes=>{let n=0;for(const b of bytes)n=n*256+b;return n;};
const PBES2='1.2.840.113549.1.5.13',PBE_3DES='1.2.840.113549.1.12.5.1.3',AES256='2.16.840.1.101.3.4.1.42',DES3='1.2.840.113549.3.7';
const HMAC={'1.2.840.113549.2.7':'sha1','1.2.840.113549.2.9':'sha256','1.2.840.113549.2.11':'sha512'};
// Decrypts an NSS "encrypted with a password" blob: SEQUENCE { AlgorithmIdentifier, OCTET STRING }.
function pbeDecrypt(blob,globalSalt,password=''){
 const top=der(blob),[algo,data]=top.items,id=oid(algo.items[0].value),params=algo.items[1],cipher=data.value;
 if(id===PBES2){const [kdf,enc]=params.items,[salt,iterations,...rest]=kdf.items[1].items;
  const keyLength=rest.find(n=>n.tag===0x02)?int(rest.find(n=>n.tag===0x02).value):32,prf=rest.find(n=>n.tag===0x30),hash=prf?HMAC[oid(prf.items[0].value)]||'sha256':'sha1';
  const iter=int(iterations.value);if(iter<1||iter>10_000_000)throw Error('bad iterations');
  const k=crypto.createHash('sha1').update(globalSalt).update(password).digest();const key=crypto.pbkdf2Sync(k,salt.value,iter,keyLength,hash);
  const ivRaw=enc.items[1].value,iv=ivRaw.length===14?Buffer.concat([Buffer.from([4,14]),ivRaw]):ivRaw;
  const d=crypto.createDecipheriv('aes-256-cbc',key,iv);return Buffer.concat([d.update(cipher),d.final()]);}
 if(id===PBE_3DES){const entrySalt=params.items[0].value;
  const hp=crypto.createHash('sha1').update(globalSalt).update(password).digest(),pes=Buffer.concat([entrySalt,Buffer.alloc(Math.max(0,20-entrySalt.length))]);
  const chp=crypto.createHash('sha1').update(hp).update(entrySalt).digest(),hmac=data=>crypto.createHmac('sha1',chp).update(data).digest();
  const k1=hmac(Buffer.concat([pes,entrySalt])),tk=hmac(pes),k2=hmac(Buffer.concat([tk,entrySalt])),k=Buffer.concat([k1,k2]);
  const d=crypto.createDecipheriv('des-ede3-cbc',k.subarray(0,24),k.subarray(32,40));return Buffer.concat([d.update(cipher),d.final()]);}
 throw Error('Unknown key format');
}
// Firefox's password key. Throws {primaryPassword:true} when a Primary Password protects it.
function geckoKey(dir){
 // A private copy, as with places.sqlite: a running Firefox keeps key4.db open in WAL mode.
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'prism-import-'));fs.chmodSync(tmp,0o700);const copy=path.join(tmp,'db');
 fs.copyFileSync(path.join(dir,'key4.db'),copy);for(const suffix of ['-wal','-journal'])if(exists(path.join(dir,'key4.db'+suffix)))fs.copyFileSync(path.join(dir,'key4.db'+suffix),copy+suffix);
 const {DatabaseSync}=require('node:sqlite');let db;
 try{db=new DatabaseSync(copy);const meta=db.prepare("SELECT item1,item2 FROM metaData WHERE id='password'").get();if(!meta)throw Error('Firefox’s password key wasn’t found.');
  const salt=Buffer.from(meta.item1);let check;try{check=pbeDecrypt(Buffer.from(meta.item2),salt);}catch{check=null;}
  if(!check||!check.toString('latin1').startsWith('password-check'))throw Object.assign(Error('Firefox’s passwords are locked with a Primary Password.'),{primaryPassword:true});
  for(const row of db.prepare('SELECT a11,a102 FROM nssPrivate').all()){if(!row.a11)continue;try{const key=pbeDecrypt(Buffer.from(row.a11),salt);if(key.length>=24)return key;}catch{}}
  throw Error('Firefox’s password key couldn’t be read.');
 }finally{try{db?.close();}catch{}fs.rmSync(tmp,{recursive:true,force:true});}
}
// One logins.json value: base64 of SEQUENCE { OCTET STRING keyId, SEQUENCE { OID, OCTET STRING iv }, OCTET STRING data }.
function sdrDecrypt(b64,key){const top=der(Buffer.from(String(b64),'base64')),[,algo,data]=top.items,id=oid(algo.items[0].value),iv=algo.items[1].value;
 const d=id===AES256?crypto.createDecipheriv('aes-256-cbc',key.subarray(0,32),iv):id===DES3?crypto.createDecipheriv('des-ede3-cbc',key.subarray(0,24),iv):null;if(!d)throw Error('Unknown cipher');
 return Buffer.concat([d.update(data.value),d.final()]).toString('utf8');}

function loginRows(dir){let data;try{data=JSON.parse(fs.readFileSync(path.join(dir,'logins.json'),'utf8'));}catch{return [];}
 return (Array.isArray(data?.logins)?data.logins:[]).slice(0,20000).filter(l=>typeof l?.hostname==='string'&&l.encryptedPassword).map(l=>({origin_url:l.hostname,username_value:l.encryptedUsername||'',password_value:l.encryptedPassword}));}
function decryptLogins(rows,key){const credentials=[];let skipped=0;
 for(const row of rows){try{const item=credential({origin:new URL(row.origin_url).origin,username:row.username_value?sdrDecrypt(row.username_value,key):'',password:sdrDecrypt(row.password_value,key)});if(item)credentials.push(item);else skipped++;}catch{skipped++;}}
 return {credentials,skipped};}

// Reads one profile. Passwords stay encrypted until decrypt() runs after the person confirms; locked is set when a
// Primary Password keeps them out of reach.
async function collect({browser,profile,kinds,home,withCopy,cleanHistory}){
 const dir=profileDir(browser,profile,home),source=GECKO.find(b=>b[0]===browser)[1];
 const out={bookmarks:[],history:[],logins:[],cards:[],addresses:[],skipped:0,locked:false};
 if(kinds.bookmarks||kinds.history)await withCopy(path.join(dir,'places.sqlite'),db=>{if(kinds.bookmarks)out.bookmarks=placesBookmarks(db,source);if(kinds.history)out.history=cleanHistory(placesHistory(db));});
 if(kinds.passwords){const rows=loginRows(dir);if(rows.length)try{geckoKey(dir).fill(0);out.logins=rows;}catch(error){if(error.primaryPassword)out.locked=true;else throw error;}}
 return out;
}
function decrypt({browser,profile,rows,home}){const key=geckoKey(profileDir(browser,profile,home));try{return decryptLogins(rows,key);}finally{key.fill(0);}}
module.exports={GECKO,isGecko,detect,collect,decrypt,geckoProfiles,parseIni,placesBookmarks,placesHistory,pbeDecrypt,sdrDecrypt,der,oid,loginRows,decryptLogins};
