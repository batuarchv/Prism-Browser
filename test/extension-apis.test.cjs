// Pure parts of src/extension-apis.cjs (0.57): match patterns, declarativeNetRequest rules, file names, shortcuts.
const test=require('node:test'),assert=require('node:assert');
const Module=require('node:module'),load=Module._load;
Module._load=function(request,...rest){if(request==='electron')return {BrowserWindow:class{},ipcMain:{on(){},handle(){}}};return load.call(this,request,...rest);};
const A=require('../src/extension-apis.cjs');Module._load=load;

test('match patterns follow Chrome',()=>{
 assert.ok(A.matchPattern('https://*.claude.ai/*','https://claude.ai/new'));
 assert.ok(A.matchPattern('https://*.claude.ai/*','https://www.claude.ai/x?y=1'));
 assert.ok(A.matchPattern('https://claude.ai/*','https://claude.ai/'));
 assert.ok(!A.matchPattern('https://claude.ai/*','https://evilclaude.ai/'));
 assert.ok(!A.matchPattern('https://*.claude.ai/*','https://claude.ai.evil.com/'));
 assert.ok(!A.matchPattern('https://claude.ai/*','http://claude.ai/'));
 assert.ok(A.matchPattern('<all_urls>','https://example.com/'));
 assert.ok(!A.matchPattern('<all_urls>','chrome-extension://abc/x'));
 assert.ok(A.matchPattern('*://*/*','http://a.b/'));
});

test('urlFilter anchors and wildcards',()=>{
 assert.ok(A.urlFilterMatches('https://api.anthropic.com/*','https://api.anthropic.com/v1/messages'));
 assert.ok(!A.urlFilterMatches('|https://api.anthropic.com/','https://evil.com/?https://api.anthropic.com/'));
 assert.ok(A.urlFilterMatches('||anthropic.com^','https://api.anthropic.com/v1'));
 assert.ok(!A.urlFilterMatches('||anthropic.com^','https://anthropic.com.evil.io/'));
 assert.ok(A.urlFilterMatches('abc','https://x.com/abc'));
 assert.ok(A.urlFilterMatches(undefined,'https://x.com/'));
});

test('session rules set and remove request headers',()=>{
 const rule={id:1,priority:1,action:{type:'modifyHeaders',requestHeaders:[{header:'anthropic-client-platform',operation:'set',value:'chrome_extension'},{header:'Origin',operation:'remove'}]},condition:{urlFilter:'https://api.anthropic.com/*',resourceTypes:['xmlhttprequest','other']}};
 assert.ok(A.ruleMatches(rule,{url:'https://api.anthropic.com/v1/x',resourceType:'xhr',method:'POST'}));
 assert.ok(!A.ruleMatches(rule,{url:'https://api.anthropic.com/v1/x',resourceType:'image'}));
 assert.ok(!A.ruleMatches(rule,{url:'https://example.com/',resourceType:'xhr'}));
 const out=A.applyHeaderRules([rule],{origin:'https://x',Accept:'*/*'});
 assert.deepStrictEqual(out,{Accept:'*/*','anthropic-client-platform':'chrome_extension'});
 assert.deepStrictEqual(A.applyHeaderRules([{id:2,action:{type:'modifyHeaders',requestHeaders:[{header:'bad header',operation:'set',value:'x'}]}}],{}),{});
});

test('download names stay inside the folder',()=>{
 assert.strictEqual(A.safeFileName('../../etc/passwd'),'passwd');
 assert.strictEqual(A.safeFileName('.hidden'),'hidden');
 assert.strictEqual(A.safeFileName(''),'download');
 assert.strictEqual(A.safeFileName('a/b\\c:d.gif'),'c_d.gif');
 const d=A.parseDataURL('data:image/gif;base64,R0lGOA==');assert.strictEqual(d.mime,'image/gif');assert.strictEqual(d.data.toString('latin1'),'GIF8');
 assert.strictEqual(A.parseDataURL('data:,hello%20you').data.toString(),'hello you');
 assert.strictEqual(A.parseDataURL('https://x'),null);
});

test('extension shortcuts',()=>{
 const claude={id:'fcoeoabgfenejglbffodgkkbkcdhcgfn',manifest:{commands:{'toggle-side-panel':{suggested_key:{default:'Ctrl+E',mac:'Command+E'}}}}};
 assert.deepStrictEqual(A.commandFor([claude],{type:'keyDown',key:'e',meta:true},true),{extensionId:claude.id,name:'toggle-side-panel'});
 assert.strictEqual(A.commandFor([claude],{type:'keyDown',key:'e',meta:true,shift:true},true),null);
 assert.strictEqual(A.commandFor([claude],{type:'keyDown',key:'e',control:true},true),null);
 assert.deepStrictEqual(A.commandFor([claude],{type:'keyDown',key:'e',control:true},false),{extensionId:claude.id,name:'toggle-side-panel'});
 assert.strictEqual(A.commandFor([claude],{type:'keyUp',key:'e',meta:true},true),null);
 assert.strictEqual(A.parseShortcut('E'),null);// a shortcut needs a modifier
 assert.ok(A.shortcutMatches(A.parseShortcut('Alt+Shift+Comma',true),{type:'keyDown',key:',',alt:true,shift:true}));
});
