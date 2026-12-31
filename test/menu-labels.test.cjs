// The menu bar, the Keyboard page and Beam name a command the same way, in the title case macOS menus use, and the
// other languages still find their words when only the capitals differ.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {COMMANDS}=require('../src/shortcut-keys.js'),{translate,catalog}=require('../src/locales.js');
const main=fs.readFileSync(path.join(__dirname,'..','src','main.cjs'),'utf8');
const SMALL=new Set(['a','an','the','and','or','as','at','by','for','from','in','of','on','to','with','into','px']);

test('commands are written in title case',()=>{for(const c of COMMANDS){const words=c.label.split(/\s+/);words.forEach((w,i)=>{if(i&&SMALL.has(w))return;assert.ok(!/^[a-z]/.test(w)||/^[a-z][A-Z]/.test(w),`${c.label}: "${w}"`);});}});
test('the menu bar takes its names from the commands',()=>{const used=[...main.matchAll(/\{?\.\.\.C\('([\w-]+)'\)/g)].map(m=>m[1]);assert.ok(used.length>=30,String(used.length));for(const id of used)assert.ok(COMMANDS.some(c=>c.id===id),id);});
test('translations ignore capitals',()=>{assert.ok(catalog);
 
 const own=Object.keys(catalog).filter(k=>/^[A-Z][a-z]+ [a-z]+ [a-z]+$/.test(k)),upper=k=>k.replace(/(^| )([a-z])/g,(_,s,c)=>s+c.toUpperCase());many=Object.keys(catalog).reduce((m,k)=>m.set(k.toLowerCase(),(m.get(k.toLowerCase())||0)+1),new Map());let seen=0;
 for(const k of own){if(many.get(k.toLowerCase())>1)continue;seen++;assert.equal(translate('tr',upper(k)),translate('tr',k),k);}assert.ok(seen>20,String(seen));
 assert.equal(translate('en','Reopen Closed Tab'),'Reopen Closed Tab');assert.equal(translate('tr','A Page Title Nobody Translated'),'A Page Title Nobody Translated');});
