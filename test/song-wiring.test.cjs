// 0.63.1: in 0.63.0 the Downloads hooks Save song as MP3 needs were written in services.cjs but not returned, and the
// error was swallowed, so the command silently did nothing. These checks keep the wiring in place.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');
test('services returns the hooks Save song as MP3 uses',()=>{
 const s=src('services.cjs'),ret=s.slice(s.lastIndexOf('return {'));
 assert.match(s,/function external\(/);assert.match(ret,/\bexternal\b/);assert.match(ret,/setSongRetry:/);
});
test('main shows a failed song save instead of hiding it',()=>{
 const m=src('main.cjs'),start=m.indexOf('function saveSong('),body=m.slice(start,m.indexOf('\n',m.indexOf('.start(',start)));
 assert.ok(start>0);assert.doesNotMatch(body,/\.catch\(\(\)=>\{\}\)/);assert.match(body,/feedback\('note'/);
 assert.match(m,/\.external\(o\)/);assert.match(m,/setSongRetry\?\.\(/);
});
