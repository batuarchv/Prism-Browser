// The user agent Prism shows websites. Since 0.1 Beta Prism says what it is: Electron's own user agent (Chrome/…,
// Electron/…, Prism/…), which matches the client hints Chromium sends (no "Google Chrome" brand). A Chrome-shaped
// user agent without Chrome's client hints made sign-in checks distrust Prism: Google refused it, and Apple locked an
// Apple Account after a correctly typed password. PRISM_UA=chrome brings back the old Chrome-shaped one (for comparing).
function chromeShaped(ua){return String(ua).replace(/ Electron\/\S+/,'').replace(/ Prism\/\S+/i,'');}
function siteUserAgent(fallback,env=process.env){return env.PRISM_UA==='chrome'?chromeShaped(fallback):fallback;}
module.exports={siteUserAgent,chromeShaped};
