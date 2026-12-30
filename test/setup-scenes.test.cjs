// The small Prism in setup: every feature a setup can point out has a scene (src/setup-scenes.js), and every site it can
// offer has a drawn icon (src/setup-icons.js), so the page never shows an empty stage or a letter tile.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../src/setup-presets.js'),S=require('../src/setup-scenes.js'),I=require('../src/setup-icons.js');
test('every feature has a scene, and so has every page',()=>{for(const key of [...Object.keys(P.FEATURES),'import','start','search'])assert.ok(S.KEYS.includes(key),key);
 const ui=fs.readFileSync(path.join(__dirname,'../src/onboarding.js'),'utf8');for(const [,list] of ui.matchAll(/scenes:\[([^\]]+)\]/g))for(const key of list.match(/[a-z-]+/g))assert.ok(S.KEYS.includes(key),key);});
test('every site and search engine has an icon that is a self-contained picture',()=>{for(const key of [...Object.keys(P.SITES),'bing','duckduckgo','brave','ecosia']){const src=I.src(key);assert.match(src,/^data:image\/svg\+xml,/,key);const svg=decodeURIComponent(src.slice(19));assert.doesNotMatch(svg,/href='(?!#)|<script|url\((?!#)/i,key);}assert.equal(I.src('nope'),'');});
