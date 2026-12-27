// Google sign-in identity (0.61). Prism shows sites a plain Chrome user agent. Google's sign-in check holds a browser
// that says "Chrome" to everything real Google Chrome also sends (the "Google Chrome" client-hint brand, Sec-CH-UA
// headers), finds them missing and answers "Couldn't sign you in. This browser or app may not be secure". A browser
// that says what it is, an Electron (Chromium) app, isn't held to that claim and gets through: measured by other
// Electron browsers on Electron 43 and 45.2.1 (Orca PR #36519, Freedom issue #1326), header alone is enough.
// So only requests to Google's two sign-in hosts carry Electron's own user agent; every other site keeps the
// Chrome-shaped one. PRISM_GOOGLE_UA=chrome turns it off (for comparing).
// Since 0.1 Beta every site gets Electron's own user agent (src/user-agent.cjs), so this only matters with PRISM_UA=chrome.
const HOSTS=new Set(['accounts.google.com','accounts.youtube.com']);
function isSignInHost(url){try{const u=new URL(url);return u.protocol==='https:'&&HOSTS.has(u.hostname);}catch{return false;}}
function createGoogleIdentity({electronUA,enabled=()=>process.env.PRISM_GOOGLE_UA!=='chrome'}){
 const usable=typeof electronUA==='string'&&/Electron\//.test(electronUA);
 // Returns the request headers to send instead, or null to leave the request alone.
 function headers(details){if(!usable||!enabled()||!isSignInHost(details?.url))return null;
  const next={};for(const [k,v] of Object.entries(details.requestHeaders||{}))if(k.toLowerCase()!=='user-agent')next[k]=v;next['User-Agent']=electronUA;return next;}
 return {headers,userAgent:()=>usable?electronUA:null};
}
module.exports={createGoogleIdentity,isSignInHost};
