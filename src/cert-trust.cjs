// Certificate errors (0.1 Beta). A site whose certificate can't be verified used to end in "This site can't be
// reached" with nowhere to go. Now the page says what is wrong with the certificate in one sentence, shows who it was
// issued to and by under Details, and offers "Visit this site anyway", which holds for that site and that exact
// certificate until Prism quits. A site that told browsers to insist on a valid certificate (HSTS) or whose
// certificate was revoked gets no way through, as in Safari and Chrome.
// Nothing is written to disk: an exception made by mistake is gone with the next launch.
const KINDS={ERR_CERT_DATE_INVALID:'date',ERR_CERT_COMMON_NAME_INVALID:'name',ERR_CERT_AUTHORITY_INVALID:'authority',ERR_CERT_REVOKED:'revoked',ERR_CERT_UNABLE_TO_CHECK_REVOCATION:'other',ERR_CERT_WEAK_SIGNATURE_ALGORITHM:'other',ERR_CERT_WEAK_KEY:'other',ERR_CERT_INVALID:'other',ERR_CERTIFICATE_TRANSPARENCY_REQUIRED:'other',ERR_CERT_SYMANTEC_LEGACY:'other',ERR_CERT_KNOWN_INTERCEPTION_BLOCKED:'revoked',ERR_SSL_PINNED_KEY_NOT_IN_CERT_CHAIN:'revoked'};
const errorName=error=>String(error||'').replace(/^net::/,'');
const isCertCode=code=>Number.isInteger(code)&&code<=-200&&code>-220;
// sha256/<base64> as Electron gives it → AB:CD:… as Keychain Access and other browsers show it.
function fingerprint(value){const m=/^sha256\/(.+)$/.exec(String(value||''));if(!m)return String(value||'');try{return Buffer.from(m[1],'base64').toString('hex').toUpperCase().match(/.{2}/g).join(':');}catch{return String(value||'');}}
const who=(principal,fallback)=>String(principal?.commonName||principal?.organizations?.[0]||fallback||'').slice(0,120);
// What the page needs to say about a certificate: which sentence, and the four lines under Details.
function describe(error,certificate={},now=Date.now()){
 const name=errorName(error),start=Number(certificate.validStart)*1000,end=Number(certificate.validExpiry)*1000;let kind=KINDS[name]||'other';
 if(kind==='date')kind=Number.isFinite(start)&&now<start?'early':'expired';
 if(kind==='authority'&&certificate.subjectName&&certificate.subjectName===certificate.issuerName)kind='self';
 return {kind,error:name,issuedTo:who(certificate.subject,certificate.subjectName),issuedBy:who(certificate.issuer,certificate.issuerName),validFrom:Number.isFinite(start)?start:null,validUntil:Number.isFinite(end)?end:null,fingerprint:fingerprint(certificate.fingerprint)};
}
const hostOf=url=>{try{return new URL(url).host.toLowerCase();}catch{return '';}};
function createTrust({now=Date.now}={}){
 const exceptions=new Map(),seen=new Map();
 return {
  // The error Chromium reported for a page, kept until the page that failed asks for it.
  note(id,url,error,certificate){const host=hostOf(url);if(!host)return;seen.set(id+'|'+host,{...describe(error,certificate,now()),raw:String(certificate?.fingerprint||''),at:now()});if(seen.size>200)seen.delete(seen.keys().next().value);},
  noted(id,url){const found=seen.get(id+'|'+hostOf(url));return found&&now()-found.at<60000?found:null;},
  forget(id){for(const key of [...seen.keys()])if(key.startsWith(id+'|'))seen.delete(key);},
  // An exception is the site and the certificate it showed: another certificate on the same site asks again.
  allow(url,raw){const host=hostOf(url);if(host&&raw)exceptions.set(host,String(raw));},
  allowed(url,raw){const host=hostOf(url);return !!host&&!!raw&&exceptions.get(host)===String(raw);},
  // True while the page at this address is one the person went through a warning for.
  unverified(url){try{const u=new URL(url);return u.protocol==='https:'&&exceptions.has(u.host.toLowerCase());}catch{return false;}},
  clear(){exceptions.clear();seen.clear();}
 };
}
// A way through is never offered for a revoked certificate, or for a site that asked browsers to refuse (HSTS).
const canProceed=(info,strict=false)=>!!info&&info.kind!=='revoked'&&!strict;
module.exports={createTrust,describe,fingerprint,isCertCode,canProceed,errorName};
