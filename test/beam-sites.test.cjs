const test=require('node:test'),assert=require('node:assert/strict');
const {siteFor,searchAddress}=require('../src/beam-sites.cjs');const {rank}=require('../src/command-bar.cjs');
test('shortcuts open sites',()=>{for(const [q,n] of [['yt','YouTube'],['ig','Instagram'],['gh','GitHub'],['YT','YouTube'],['ekşi','Ekşi Sözlük'],['maps','Google Maps']])assert.equal(siteFor(q)?.site.name,n,q);});
test('a word after a shortcut searches that site',()=>{const h=siteFor('yt lofi girl');assert.equal(h.query,'lofi girl');assert.equal(searchAddress(h.site,h.query),'https://www.youtube.com/results?search_query=lofi%20girl');
 assert.equal(siteFor('wiki İstanbul').query,'İstanbul');assert.equal(siteFor('amz kulaklık','tr').site.url,'https://www.amazon.com.tr');});
test('ordinary words are not shortcuts',()=>{for(const q of ['be careful','hello','no','what is yt','ig'.repeat(3)])assert.equal(siteFor(q),null,q);});
test('the start of a name is offered under the search row',()=>{assert.equal(siteFor('youtu').prefix,true);assert.equal(siteFor('yo'),null);});
test('a shortcut row comes before searching for the letters',()=>{const rows=rank('yt',[{id:'go',kind:'go',title:'Search for “yt”',icon:'search'},{id:'ai',kind:'ai',title:'Ask'},{id:'site:https://www.youtube.com',kind:'site',title:'YouTube',detail:'https://www.youtube.com'}]);assert.equal(rows[0].kind,'site');
 const pre=rank('youtu',[{id:'go',kind:'go',title:'Search for “youtu”',icon:'search'},{id:'site:https://www.youtube.com',kind:'site',boost:-60,title:'YouTube',detail:'https://www.youtube.com'}]);assert.equal(pre[0].kind,'go');assert.equal(pre[1].kind,'site');});
