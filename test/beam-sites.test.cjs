const test=require('node:test'),assert=require('node:assert/strict');
const {siteFor,searchAddress}=require('../src/beam-sites.cjs');const {rank}=require('../src/command-bar.cjs');
test('shortcuts open sites',()=>{for(const [q,n] of [['yt','YouTube'],['ig','Instagram'],['gh','GitHub'],['YT','YouTube'],['ekşi','Ekşi Sözlük'],['maps','Google Maps']])assert.equal(siteFor(q)?.site.name,n,q);});
test('a word after a shortcut searches that site',()=>{const h=siteFor('yt lofi girl');assert.equal(h.query,'lofi girl');assert.equal(searchAddress(h.site,h.query),'https://www.youtube.com/results?search_query=lofi%20girl');
 assert.equal(siteFor('wiki İstanbul').query,'İstanbul');assert.equal(siteFor('amz kulaklık','tr').site.url,'https://www.amazon.com.tr');});
test('ordinary words are not shortcuts',()=>{for(const q of ['be careful','hello','no','what is yt','ig'.repeat(3)])assert.equal(siteFor(q),null,q);});
test('the start of a name is offered under the search row',()=>{assert.equal(siteFor('youtu').prefix,true);assert.equal(siteFor('yo'),null);});
test('a shortcut row comes before searching for the letters',()=>{const rows=rank('yt',[{id:'go',kind:'go',title:'Search for “yt”',icon:'search'},{id:'ai',kind:'ai',title:'Ask'},{id:'site:https://www.youtube.com',kind:'site',title:'YouTube',detail:'https://www.youtube.com'}]);assert.equal(rows[0].kind,'site');
 const pre=rank('youtu',[{id:'go',kind:'go',title:'Search for “youtu”',icon:'search'},{id:'site:https://www.youtube.com',kind:'site',boost:-60,title:'YouTube',detail:'https://www.youtube.com'}]);assert.equal(pre[0].kind,'go');assert.equal(pre[1].kind,'site');});
test('a page picked twice for the same word becomes that word’s shortcut, and forgetting it ends it',()=>{const {remember,shortcuts,rank}=require('../src/command-bar.cjs');
 let picks=null;const now=Date.now();picks=remember(picks,'hbr','news.example.com',now-2000);assert.deepEqual(shortcuts(picks),[]);picks=remember(picks,'hbr','news.example.com',now-1000);
 assert.deepEqual(shortcuts(picks).map(x=>[x.typed,x.key]),[['hbr','news.example.com']]);
 const entries=[{id:'go',kind:'go',title:'Search for “hbr”',icon:'search'},{id:'history:https://news.example.com/',kind:'history',title:'Daily News',detail:'https://news.example.com/',visits:1,visitedAt:now-9e8}];
 assert.equal(rank('hbr',entries,9,now,picks)[0].kind,'history');delete picks.hbr;assert.equal(rank('hbr',entries,9,now,picks)[0].kind,'go');
 picks=remember(picks,'hbr','other.example.com',now);assert.deepEqual(shortcuts(picks),[],'one pick is not a habit yet');});
// batu, 2026-12-26: typing "google" put an old search ("hello my name is - Google Search") first; Google itself should.
const {isSearchPage,onSite,SITES}=require('../src/beam-sites.cjs');
test('"google" is Google itself, not Google Maps, and "google translate" stays a search',()=>{
 assert.equal(siteFor('google')?.site.name,'Google');assert.equal(siteFor('goo')?.site.name,'Google');assert.equal(siteFor('goo')?.prefix,true);assert.equal(siteFor('google translate'),null);assert.equal(siteFor('maps')?.site.name,'Google Maps');});
test('search result pages are told apart from the sites',()=>{
 for(const u of ['https://www.google.com/search?sca_esv=1a5&q=hello+my+name+is','https://www.youtube.com/results?search_query=lofi','https://duckduckgo.com/?q=x','https://www.bing.com/search?q=x','https://www.amazon.com.tr/s?k=kulaklik','https://mail.google.com/mail/u/0/#search/abc'])assert.equal(isSearchPage(u),true,u);
 for(const u of ['https://www.google.com/','https://www.youtube.com/watch?v=abc','https://www.google.com/maps/place/x','https://drive.google.com/drive/u/0/?ogss=1','https://mail.google.com/mail/u/0/#inbox','not a url'])assert.equal(isSearchPage(u),false,u);});
test('an open tab counts for a site only if it is that site, and a search engine\'s results page is not the engine',()=>{const G=SITES.find(s=>s.name==='Google'),M=SITES.find(s=>s.name==='Google Maps'),D=SITES.find(s=>s.name==='Discord');
 assert.equal(onSite('https://www.google.com/',G),true);assert.equal(onSite('https://www.google.com/search?q=x',G),false);assert.equal(onSite('https://www.google.com/maps/place/x',G),false);assert.equal(onSite('https://www.google.com/maps/place/x',M),true);
 assert.equal(onSite('https://discord.com/channels/1/2',D),true,'one site on the host: any page of it');assert.equal(onSite('https://www.youtube.com/results?search_query=lofi',SITES.find(s=>s.name==='YouTube')),true,'a site\'s own search page is still that site');assert.equal(onSite('https://example.com/',G),false);});
test('Beam puts the site above a past search page that matches the typed text',()=>{const now=Date.now(),hour=36e5;
 const entries=[{id:'go',kind:'go',title:'Search for “google”',icon:'search'},{id:'site:https://www.google.com',kind:'site',title:'Google',detail:'https://www.google.com',hint:'Open'},
  {id:'history:s',kind:'history',title:'hello my name is - Google Search',detail:'https://www.google.com/search?sca_esv=1a5&q=hello+my+name+is',visits:9,visitedAt:now-hour},
  {id:'history:m',kind:'history',title:'Google Maps',detail:'https://www.google.com/maps',visits:3,visitedAt:now-30*hour},
  {id:'history:d',kind:'history',title:'Google Drive',detail:'https://drive.google.com/drive/u/0/?ogss=1',visits:4,visitedAt:now-5*hour}];
 const rows=rank('google',entries,9,now);assert.equal(rows[0].id,'site:https://www.google.com');assert.ok(!rows[0].completion);
 assert.ok(rows.findIndex(r=>r.id==='history:s')>rows.findIndex(r=>r.id==='history:m'),'the search page comes after the pages');
 // Without a site row a search page still never completes (it has a query in its address).
 const plain=rank('google',entries.filter(e=>e.kind!=='site'),9,now);assert.notEqual(plain[0].id,'history:s');assert.ok(!plain.some(r=>r.completion&&r.id==='history:s'));
 // Your own shortcut for the text (picked twice, and last time) still goes above the site.
 const picks={google:{'google.com/maps':{n:3,at:now}}};assert.equal(rank('google',entries,9,now,picks)[0].id,'history:m');});
