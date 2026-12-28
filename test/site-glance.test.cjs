const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../src/site-glance.cjs');
test('glance (0.71) knows its four sites and nothing else',()=>{
 assert.equal(g.glanceKind('https://calendar.google.com/calendar/u/0/r'),'calendar');assert.equal(g.glanceKind('https://www.notion.so/x'),'notion');
 assert.equal(g.glanceKind('https://www.figma.com/files/recents'),'figma');assert.equal(g.glanceKind('https://github.com/notifications'),'github');
 for(const u of ['http://github.com/','https://gist.github.com/','https://github.com:8443/','https://evil.com/github.com','notaurl'])assert.equal(g.glanceKind(u),null,u);});
test('glance items are cleaned, kept on the same site and capped at eight',()=>{
 const items=[{title:'  Fix  sidebar ',detail:'batuarchv/Prism-Browser #88',url:'https://github.com/batuarchv/Prism-Browser/pull/88',state:'merged'},{title:'dup',url:'https://github.com/batuarchv/Prism-Browser/pull/88'},
  {title:'Off site',url:'https://evil.com/x'},{title:''},null,{title:'Weird state',state:'hacked'},...Array.from({length:12},(_,i)=>({title:'Item '+i,url:'https://github.com/a/b/issues/'+i}))];
 const out=g.cleanGlance('github',{items,count:3,account:'batu'});
 assert.equal(out.items.length,8);assert.deepEqual(out.items[0],{title:'Fix sidebar',detail:'batuarchv/Prism-Browser #88',time:'',url:'https://github.com/batuarchv/Prism-Browser/pull/88',state:'merged'});
 assert.ok(!out.items.some(i=>i.title==='Off site'),'an item that leaves the site is dropped');assert.equal(out.items[1].title,'Weird state');assert.equal(out.items[1].state,'');assert.equal(out.count,3);assert.equal(out.label,'Issues and pull requests');
 assert.equal(g.cleanGlance('github',{}),null);assert.equal(g.cleanGlance('nope',{items:[]}),null);
 assert.equal(g.itemURL('notion','https://notion.so/Page-0123456789abcdef0123456789abcdef'),'https://notion.so/Page-0123456789abcdef0123456789abcdef');assert.equal(g.itemURL('notion','https://user:pw@notion.so/x'),'');});
