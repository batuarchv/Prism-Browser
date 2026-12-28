const test=require('node:test'),assert=require('node:assert/strict');
const look=require('../src/site-look.cjs');
test('site look (0.71) keeps only valid choices',()=>{
 assert.deepEqual(look.normalizeLook({dark:'on',font:'serif',tint:'#AABBCC',css:'  a{color:red}  ',extra:1}),{dark:'on',font:'serif',tint:'#aabbcc',css:'  a{color:red}  '});
 assert.equal(look.normalizeLook({dark:'maybe',font:'Comic"};x',tint:'red',css:'   '}),null);
 assert.equal(look.font('family:Inter'),'family:Inter');assert.equal(look.font('family:Bad";}'),'');
 assert.deepEqual(look.normalizeLooks({'https://a.com':{dark:'auto'},'https://a.com/x':{dark:'on'},'file:///x':{dark:'on'},'https://b.com':{}}),{'https://a.com':{dark:'auto'}});
 assert.deepEqual(look.patchLook({dark:'on'},'dark',''),null);assert.deepEqual(look.patchLook(null,'tint','#112233'),{tint:'#112233'});
 assert.equal(look.normalizeLook({css:'x'.repeat(30000)}).css.length,20000);});
test('site look CSS: dark mode follows the Mac in auto and skips sites that are dark already',()=>{
 assert.equal(look.lookCSS(null),'');
 assert.match(look.lookCSS({dark:'on'},false),/html:not\(\[data-prism-dark-site\]\)\{filter:invert/);
 assert.equal(look.lookCSS({dark:'auto'},false),'');assert.match(look.lookCSS({dark:'auto'},true),/invert/);
 const css=look.lookCSS({font:'family:Inter',tint:'#ff0000',css:'p{margin:0}'});
 assert.match(css,/font-family:"Inter",-apple-system/);assert.match(css,/mix-blend-mode:color/);assert.ok(css.endsWith('p{margin:0}'));
 assert.match(look.lookCSS({font:'mono'}),/ui-monospace/);});
