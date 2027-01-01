const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {siteKey,listed}=require('../src/site-key.cjs');
test('a site is its registrable domain, and a shared hosting name is not a site',()=>{
 for(const [host,site] of [['login.example.com','example.com'],['www.example.com','example.com'],['example.com','example.com'],['EXAMPLE.com.','example.com'],['shop.example.com.tr','example.com.tr'],['www.bbc.co.uk','bbc.co.uk'],
  ['ada.github.io','ada.github.io'],['pages.ada.github.io','ada.github.io'],['one.vercel.app','one.vercel.app'],['bucket.s3.amazonaws.com','bucket.s3.amazonaws.com'],['localhost','localhost'],['127.0.0.1','127.0.0.1'],['[::1]','[::1]'],['',''],['intranet','intranet']])assert.equal(siteKey(host),site,host);
 assert.notEqual(siteKey('ada.github.io'),siteKey('bob.github.io'));assert.equal(require('../src/autofill.cjs').siteKey,siteKey,'the Mac’s AutoFill uses this rule');});
test('the Public Suffix List is a dependency of its own and the iPhone carries the same file',()=>{
 const pkg=require('../package.json'),version=pkg.dependencies['tldts-experimental'];assert.match(version||'',/^\d+\.\d+\.\d+$/,'pinned in package.json');
 assert.equal(listed,true);assert.equal(require('tldts-experimental/package.json').version,version);
 const own=fs.readFileSync(path.join(__dirname,'../ios/Prism/Support/tldts-experimental.js'),'utf8'),theirs=fs.readFileSync(require.resolve('tldts-experimental/dist/index.cjs.min.js'),'utf8');
 assert.equal(own,theirs,'copy node_modules/tldts-experimental/dist/index.cjs.min.js to ios/Prism/Support/tldts-experimental.js when the version changes');});
