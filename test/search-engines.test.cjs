const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/search-engines.cjs'),{normalizeAddress}=require('../src/policy.cjs'),{normalizeSettings}=require('../src/settings.cjs'),{pageMenu}=require('../src/page-menu.cjs');
test('typed searches go to the chosen engine; addresses are untouched',()=>{
 assert.equal(normalizeAddress('a & b'),'https://www.google.com/search?q=a%20%26%20b');
 assert.equal(normalizeAddress('a & b','duckduckgo'),'https://duckduckgo.com/?q=a%20%26%20b');
 assert.equal(normalizeAddress('kedi','yandex'),'https://yandex.com/search/?text=kedi');
 assert.equal(normalizeAddress('example.com','bing'),'https://example.com/');
 assert.equal(normalizeAddress('x','nope'),'https://www.google.com/search?q=x');
 for(const id of E.IDS){const url=normalizeAddress('hello world',id);assert.ok(E.isSearchURL(url),id);assert.ok(url.startsWith('https://'),id);}
 assert.equal(E.isSearchURL('https://example.com/?q=a'),false);
});
test('suggestions come only from the chosen engine',()=>{
 assert.match(E.suggestURL('a b','google','tr'),/^https:\/\/suggestqueries\.google\.com\/.*hl=tr.*q=a%20b$/);
 assert.match(E.suggestURL('a b','duckduckgo'),/^https:\/\/duckduckgo\.com\/ac\/.*q=a%20b$/);
 for(const id of ['startpage','kagi','perplexity'])assert.equal(E.suggestURL('a',id),null);
});
test('the setting defaults to Google and rejects unknown engines',()=>{
 assert.equal(normalizeSettings({}).searchEngine,'google');
 assert.equal(normalizeSettings({searchEngine:'brave'}).searchEngine,'brave');
 assert.equal(normalizeSettings({searchEngine:'evil'}).searchEngine,'google');
});
test('every engine is offered in Settings',()=>{
 const html=require('fs').readFileSync(require('path').join(__dirname,'../src/index.html'),'utf8');
 const offered=[...html.match(/data-setting="searchEngine">(.*?)<\/select>/)[1].matchAll(/value="([a-z]+)"/g)].map(m=>m[1]);
 assert.deepEqual([...offered].sort(),[...E.IDS].sort());
});
test('the page menu searches the selection with the chosen engine',()=>{
 const opened=[];const wc={isDestroyed:()=>false,navigationHistory:{canGoBack:()=>false,canGoForward:()=>false}};
 const items=pageMenu({wc,params:{selectionText:'red fox',editFlags:{}},searchEngine:'ecosia',clipboard:{writeText(){}},openTab:u=>opened.push(u)});
 const row=items.find(i=>/^Search /.test(i.label||''));assert.equal(row.label,'Search Ecosia for “red fox”');row.click();
 assert.deepEqual(opened,['https://www.ecosia.org/search?q=red%20fox']);
});
