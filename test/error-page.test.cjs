// 0.1 Beta: the page shown when a site can't be reached (src/error-page.cjs).
const test=require('node:test'),assert=require('node:assert/strict');const page=require('../src/error-page.cjs');
test('aborted loads, Shield blocks and downloads are not shown as errors',()=>{for(const code of [-3,-20,-27])assert.equal(page.quiet(code),true);assert.equal(page.quiet(-105),false);});
test('each kind of failure gets a plain reason',()=>{
 assert.match(page.reason(-105),/typo/);assert.match(page.reason(-106),/offline/);assert.match(page.reason(-7),/too long/);
 assert.match(page.reason(-102),/refused/);assert.match(page.reason(-202),/secure/);assert.match(page.reason(-999),/Something went wrong/);});
test('the page is translated and escapes the address',()=>{
 const tr=page.render({code:-105,description:'ERR_NAME_NOT_RESOLVED',url:'https://gogle.comm/',lang:'tr'});
 assert.match(tr,/Bu siteye ulaşılamıyor/);assert.match(tr,/Tekrar Dene/);assert.match(tr,/gogle\.comm/);
 const evil=page.render({code:-105,description:'<b>x</b>',url:'https://a.com/"><script>',lang:'en'});assert.doesNotMatch(evil,/<script>|<b>x/);});
test('Try Again goes back to the address that failed',()=>{const s=page.script({code:-105,description:'',url:'https://example.org/a?b=1'});assert.match(s,/location\.replace\("https:\/\/example\.org\/a\?b=1"\)/);new Function(s);});
