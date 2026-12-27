const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {siteUserAgent,chromeShaped}=require('../src/user-agent.cjs');
const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Prism/0.70.0 Chrome/156.0.8078.96 Electron/45.5.0 Safari/537.36';
test('sites see Electron\'s own user agent by default',()=>{assert.equal(siteUserAgent(UA,{}),UA);});
test('PRISM_UA=chrome brings back the Chrome-shaped one',()=>{
 assert.equal(siteUserAgent(UA,{PRISM_UA:'chrome'}),'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.96 Safari/537.36');
 assert.equal(chromeShaped(UA),siteUserAgent(UA,{PRISM_UA:'chrome'}));});
test('Prism and its web apps both use it',()=>{for(const f of ['src/main.cjs','src/web-app.cjs']){const s=fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 assert.match(s,/userAgentFallback=require\('\.\/user-agent\.cjs'\)\.siteUserAgent\(app\.userAgentFallback\)/,f);assert.doesNotMatch(s,/userAgentFallback\.replace\(/,f);}});
