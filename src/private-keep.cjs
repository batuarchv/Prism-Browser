// Stay signed in from Private (0.63). Private forgets everything when it ends, so a site you only use there (Discord,
// say) asks for your password every time. A site you choose here gets its own lasting storage: its Private tabs use the
// "persist:private-kept" session, which keeps cookies and local storage on this Mac but shares nothing with Personal,
// Work or ordinary Private tabs. A chosen site brings its companion domains, as in the bypass (discord.com also covers
// discord.gg and discordapp.com), so its sign-in holds while it moves between them.
const {COMPANIONS,clean,within}=require('./site-bypass.cjs');
const PARTITION='persist:private-kept';
// The site a host belongs to: a known companion's owner, else its registrable domain (autofill.cjs siteKey), so one
// person's page on github.io never shares its storage with another's.
function base(value){const host=clean(value);if(!host)return '';if(/^\d+(\.\d+){3}$/.test(host))return host;for(const [site,list] of Object.entries(COMPANIONS))if(within(host,[site,...list]))return site;return require('./autofill.cjs').siteKey(host);}
function hostOf(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.hostname.toLowerCase():'';}catch{return '';}}
function privateKeep({settings,saveSettings=()=>{},changed=()=>{}}){
 const sites=()=>[...new Set((settings.privateKeepSites||[]).map(clean).filter(Boolean))];
 const domainsOf=site=>[site,...(COMPANIONS[site]||[])];
 const domains=()=>sites().flatMap(domainsOf);
 const keeps=url=>{const host=hostOf(url);return !!host&&within(host,domains());};
 // Turns a site on or off; changed(site,on,domains) lets main.cjs clear a site it forgets and move open tabs.
 function set(url,on){const host=hostOf(url)||clean(url),site=base(host);if(!site)return '';
  // A wider name saved by an older Prism (github.io) goes too when the page is turned off.
  if(!on)for(const wide of sites())if(wide!==site&&within(host,[wide]))forget(wide);const list=sites().filter(s=>s!==site);if(on)list.push(site);settings.privateKeepSites=list.slice(-100);saveSettings();changed(site,!!on,domainsOf(site));return site;}
 // Settings → Private network removes a listed site by its exact name.
 function forget(site){if(!sites().includes(site))return '';settings.privateKeepSites=sites().filter(s=>s!==site);saveSettings();changed(site,false,domainsOf(site));return site;}
 return {sites,keeps,set,forget,domainsOf};
}
module.exports={privateKeep,base,hostOf,PARTITION};
