// The site a host belongs to (0.72): its registrable domain, so a password saved on login.example.com is offered on
// www.example.com too. Two-part country suffixes (co.uk, com.tr) and hosting domains where every subdomain belongs to
// someone else (github.io, vercel.app…) keep one more label. IP addresses and single labels match only themselves.
// One file for the Mac (autofill.cjs) and the iPhone (Passwords.swift runs it as it is), so both give the same answer.
const SHARED=new Set([
 'github.io','gitlab.io','vercel.app','netlify.app','pages.dev','workers.dev','herokuapp.com','web.app',
 'firebaseapp.com','appspot.com','blogspot.com','azurewebsites.net','cloudfront.net','amazonaws.com','glitch.me',
 'onrender.com','fly.dev','wixsite.com','myshopify.com','ngrok.io','ngrok-free.app','surge.sh','neocities.org',
 'wordpress.com','substack.com','notion.site','webflow.io','framer.app','framer.website','carrd.co','translate.goog',
 'replit.app','repl.co','deno.dev','railway.app','bitbucket.io','readthedocs.io','sharepoint.com','my.salesforce.com',
 'zendesk.com','atlassian.net','herokuapp.com','tumblr.com','weebly.com','squarespace.com','duckdns.org','dyndns.org',
 'no-ip.org','ddns.net']);
// The Public Suffix List (tldts) knows many more of both; the narrower answer counts. On the Mac it comes with the ad
// blocker; the iPhone app carries the same file (ios/Prism/Support/tldts-experimental.js).
const suffixes=(()=>{for(const name of ['tldts-experimental','tldts-experimental.js'])try{const found=require(name);if(typeof found?.getDomain==='function')return found;}catch{}return null;})();
const SECOND=/^(co|com|net|org|gov|edu|ac|gen|biz|info|k12|ltd|plc|me|nhs|web|bel|av|tv|nom|or|ne|go|mil|sch|police|tel|pol|dr|bbs)$/;
function siteKey(host){host=String(host||'').toLowerCase().replace(/\.$/,'');if(!host||/^[\d.]+$/.test(host)||host.includes(':')||!host.includes('.'))return host;const parts=host.split('.');
 let keep=2;const two=parts.slice(-2).join('.'),three=parts.slice(-3).join('.');
 if(SHARED.has(two)||SHARED.has(three)&&parts.length>3)keep=SHARED.has(three)?4:3;else if(parts.at(-1).length===2&&SECOND.test(parts.at(-2)))keep=3;
 const own=parts.slice(-keep).join('.');let listed=null;try{listed=suffixes?.getDomain(host,{allowPrivateDomains:true});}catch{}return listed&&listed.length>own.length?listed:own;}
// A name other people register their own names under (com, co.uk, github.io): no site of its own, so nothing that
// belongs to one site, like a passkey, may be made out in its name. A single label counts too.
function publicSuffix(host){host=String(host||'').toLowerCase().replace(/\.$/,'');if(!host||/^[\d.]+$/.test(host)||host.includes(':'))return false;
 try{const listed=suffixes?.getPublicSuffix(host,{allowPrivateDomains:true});if(listed)return listed===host;}catch{}
 const parts=host.split('.');return parts.length===1||SHARED.has(host)||parts.length===2&&parts[1].length===2&&SECOND.test(parts[0]);}
module.exports={siteKey,publicSuffix,SHARED,listed:!!suffixes};
