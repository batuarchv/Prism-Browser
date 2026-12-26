const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {cornersFor,INSET}=require('../src/corners.cjs');const src=path.join(__dirname,'../src'),read=f=>fs.readFileSync(path.join(src,f),'utf8');
test('Windows take the corner macOS gives them, and what lies inside follows it',()=>{
 assert.deepEqual(cornersFor('darwin','27.1'),{window:16,page:13,inner:10});assert.deepEqual(cornersFor('darwin','26.0.1'),{window:16,page:13,inner:10});
 assert.deepEqual(cornersFor('darwin','15.6'),{window:10,page:7,inner:6});assert.deepEqual(cornersFor('win32','10.0.22631'),{window:16,page:13,inner:10});
 assert.deepEqual(cornersFor('darwin',''),{window:16,page:13,inner:10},'an unknown version counts as current');});
test('The pages use the same corners as the browser',()=>{const css=read('corners.css'),now=cornersFor('darwin','27.0');
 assert.match(css,new RegExp(`--window-radius:${now.window}px`));assert.match(css,new RegExp(`--page-radius:${now.page}px`));assert.match(css,new RegExp(`--inner-radius:${now.inner}px`));assert.equal(now.window-now.inner,INSET);
 for(const page of fs.readdirSync(src).filter(f=>f.endsWith('.html'))){const html=read(page);if(html.includes('surface.css')||html.includes('style.css'))assert.ok(html.includes('corners.css'),page+' loads corners.css');}});
test('No view or glass is rounded by a number of its own',()=>{
 for(const file of fs.readdirSync(src).filter(f=>f.endsWith('.cjs'))){const code=read(file);assert.doesNotMatch(code,/setBorderRadius\(\d*[1-9]\d*\)/,file);assert.doesNotMatch(code,/surfaceGlass\(\w+,\d/,file);}});
