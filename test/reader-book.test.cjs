// Reader as a book in Lens (0.63.1): appearance choices, what Apple Intelligence sees, and how its answer is trusted.
const test=require('node:test'),assert=require('node:assert/strict');
const {prefsOf,tidyOf,blocksOf,FONTS,THEMES}=require('../src/reader.cjs');
test('prefs keep old choices and add Books themes, faces, layout and the tidy-up switch',()=>{
 assert.deepEqual(prefsOf({}),{font:'newyork',size:19,theme:'auto',width:'normal',layout:'pages',ai:true});
 assert.deepEqual(prefsOf({font:'charter',theme:'sepia',size:40,layout:'scroll',ai:false}),{font:'charter',size:30,theme:'sepia',width:'normal',layout:'scroll',ai:false});
 for(const v of ['paper','focus','bold'])assert.ok(THEMES.includes(v));for(const v of ['athelas','palatino','seravek','georgia'])assert.ok(FONTS.includes(v));
 assert.equal(prefsOf({theme:'neon',font:'comic',layout:'x'}).theme,'auto');});
test('the model sees numbered plain-text blocks, short enough for the on-device model',()=>{
 const tree=[['p',{},'Hello ',['a',{href:'https://x'},'world']],['figure',{},['img',{src:'https://i',alt:'A prism'}]],...Array.from({length:200},()=>['p',{},'x'.repeat(900)])];
 const blocks=blocksOf({tree});assert.equal(blocks[0].text,'Hello world');assert.equal(blocks[1].text,'[image: A prism]');assert.equal(blocks.length,120);
 assert.ok(JSON.stringify(blocks).length<12000,'fits the model');});
test('the tidy-up never hides headings, the opening or more than a third',()=>{
 const tree=[['h1',{},'T'],['p',{},'a'],['p',{},'b'],['h2',{},'c'],...Array.from({length:8},(_,i)=>['p',{},'p'+i])];
 assert.deepEqual(tidyOf({tree},{remove:[0,1,2,3,4,'5',99,-1,4.5],summary:'  A  b '}),{remove:[4,5],summary:'A b'});
 assert.equal(tidyOf({tree},{remove:[4,5,6,7,8,9,10,11]}).remove.length,4);
 assert.deepEqual(tidyOf({tree},null),{remove:[],summary:''});});
