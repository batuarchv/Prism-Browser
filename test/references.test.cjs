// Reference archive (0.70): licences, the facts inside files, credit lines, search, similar and the store.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const R=require('../src/references.cjs');

// A 1×1 JPEG with an APP1 XMP packet and an APP13 IPTC block, built by hand.
function jpegWith({xmp='',iptc=[]}={}){const parts=[Buffer.from([0xff,0xd8])];
 if(xmp){const body=Buffer.concat([Buffer.from('http://ns.adobe.com/xap/1.0/\0'),Buffer.from(xmp,'utf8')]);const len=Buffer.alloc(2);len.writeUInt16BE(body.length+2);parts.push(Buffer.from([0xff,0xe1]),len,body);}
 if(iptc.length){const recs=Buffer.concat(iptc.map(([ds,v])=>{const b=Buffer.from(v,'utf8'),h=Buffer.from([0x1c,2,ds,0,0]);h.writeUInt16BE(b.length,3);return Buffer.concat([h,b]);}));
  const size=Buffer.alloc(4);size.writeUInt32BE(recs.length);const block=Buffer.concat([Buffer.from('Photoshop 3.0\0'),Buffer.from('8BIM\x04\x04','latin1'),Buffer.from([0,0]),size,recs]);const len=Buffer.alloc(2);len.writeUInt16BE(block.length+2);parts.push(Buffer.from([0xff,0xed]),len,block);}
 // A comment (real files are never this small), SOF0 for a 4×3 picture, then the end.
 parts.push(Buffer.from([0xff,0xfe,0,18]),Buffer.from('made by a test.!'),Buffer.from([0xff,0xc0,0,11,8,0,3,0,4,1,1,0x11,0]),Buffer.from([0xff,0xd9]));return Buffer.concat(parts);}
const png=(w=8,h=6)=>{const b=Buffer.alloc(33);b.writeUInt32BE(0x89504e47,0);b.writeUInt32BE(0x0d0a1a0a,4);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;};

test('licences are read from addresses and words',()=>{
 assert.equal(R.licenseFrom('https://creativecommons.org/licenses/by-sa/4.0/deed.en').name,'CC BY-SA 4.0');
 assert.equal(R.licenseFrom('CC BY-NC 2.0').id,'cc-by-nc');
 assert.equal(R.licenseFrom('Creative Commons Attribution-ShareAlike 3.0').id,'cc-by-sa');
 assert.equal(R.licenseFrom('https://creativecommons.org/publicdomain/zero/1.0/').id,'cc0');
 assert.equal(R.licenseFrom('Public domain').id,'pd');
 assert.equal(R.licenseFrom('© 2024 Jane. All rights reserved.').id,'arr');
 assert.equal(R.licenseFrom('Tüm hakları saklıdır').id,'arr');
 assert.equal(R.licenseFrom('https://unsplash.com/license').id,'unsplash');
 assert.equal(R.licenseFrom('nice photo'),null);
 assert.equal(R.siteLicense('https://www.pexels.com/photo/123/').id,'pexels');
 assert.equal(R.usage(R.licenseById('cc-by-nc')),'credit-nc');assert.equal(R.usage(null),'unknown');assert.equal(R.usage(R.licenseById('cc0')),'free');assert.equal(R.usage(R.licenseById('arr')),'ask');
});
test('XMP and IPTC inside a picture give the artist, rights and licence',()=>{
 const xmp='<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmpRights:WebStatement="https://creativecommons.org/licenses/by/4.0/"><dc:creator><rdf:Seq><rdf:li>Ayşe Yılmaz</rdf:li></rdf:Seq></dc:creator><dc:title><rdf:Alt><rdf:li xml:lang="x-default">Kırmızı Afiş</rdf:li></rdf:Alt></dc:title><dc:rights><rdf:Alt><rdf:li>© Ayşe Yılmaz &amp; Co</rdf:li></rdf:Alt></dc:rights></rdf:Description></rdf:RDF></x:xmpmeta>';
 const m=R.fileMeta(jpegWith({xmp}));
 assert.equal(m.artist,'Ayşe Yılmaz');assert.equal(m.title,'Kırmızı Afiş');assert.equal(m.rights,'© Ayşe Yılmaz & Co');assert.equal(m.license.name,'CC BY 4.0');
 const i=R.fileMeta(jpegWith({iptc:[[80,'Jon Doe'],[110,'Agency'],[116,'© Jon Doe']]}));
 assert.equal(i.artist,'Jon Doe');assert.equal(i.credit,'Agency');assert.equal(i.rights,'© Jon Doe');
 assert.deepEqual(R.fileMeta(png()),{});
});
test('credit text next to pictures names the artist',()=>{
 assert.equal(R.artistFromText('Photo by Jane Doe on Unsplash'),'Jane Doe');
 assert.equal(R.artistFromText('Illustration: Mert Kaya'),'Mert Kaya');
 assert.equal(R.artistFromText('© 2023 Studio Nord. All rights reserved'),'Studio Nord');
 assert.equal(R.artistFromText('Fotoğraf: Zeynep Ak'),'Zeynep Ak');
 assert.equal(R.artistFromText('Weather today'),'');
});
test('Wikimedia Commons file records become facts',()=>{
 assert.equal(R.commonsFile('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Red_Poster.jpg/800px-Red_Poster.jpg'),'File:Red_Poster.jpg');
 assert.equal(R.commonsFile('https://commons.wikimedia.org/wiki/File:Blue%20Sky.png'),'File:Blue Sky.png');
 const meta=R.commonsMeta({query:{pages:{1:{title:'File:Red_Poster.jpg',imageinfo:[{descriptionurl:'https://commons.wikimedia.org/wiki/File:Red_Poster.jpg',extmetadata:{Artist:{value:'<a href="//x">Ana Lima</a>'},LicenseShortName:{value:'CC BY-SA 4.0'},LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0'},ObjectName:{value:'Red poster'}}}]}}}});
 assert.equal(meta.artist,'Ana Lima');assert.equal(meta.license.name,'CC BY-SA 4.0');assert.equal(meta.site,'Wikimedia Commons');assert.equal(meta.title,'Red poster');
});
test('the picture’s own facts beat the page’s, and a site’s licence fills the gap',()=>{
 const a=R.mergeCredit({page:{image:{creator:'Image Author',license:'https://creativecommons.org/licenses/by/2.0/',alt:'A cat'},page:{author:'Page Writer',siteName:'Blog'}},imageUrl:'https://cdn.example/x.jpg',pageUrl:'https://blog.example/post'});
 assert.equal(a.artist,'Image Author');assert.equal(a.license.name,'CC BY 2.0');assert.equal(a.site,'Blog');assert.equal(a.page,'https://blog.example/post');
 const b=R.mergeCredit({page:{nearby:'Photo by Ali Can on Unsplash'},pageUrl:'https://unsplash.com/photos/abc'});
 assert.equal(b.artist,'Ali Can');assert.equal(b.license.id,'unsplash');assert.equal(b.site,'Unsplash');
 const c=R.mergeCredit({file:{rights:'© Someone'},pageUrl:'https://x.example/'});assert.equal(c.license.id,'arr');
});
test('credit lines follow the TASL form in each language',()=>{
 const ref={title:'Red Poster',artist:'Ana Lima',site:'Wikimedia Commons',page:'https://commons.wikimedia.org/wiki/File:Red.jpg',license:R.licenseById('cc-by-sa','4.0')};
 assert.equal(R.creditLine(ref),'“Red Poster” by Ana Lima, via Wikimedia Commons (CC BY-SA 4.0)');
 assert.equal(R.creditLine(ref,{language:'tr'}),'“Red Poster”, Ana Lima, Wikimedia Commons üzerinden (CC BY-SA 4.0)');
 assert.equal(R.creditLine(ref,{format:'html'}),'<a href="https://commons.wikimedia.org/wiki/File:Red.jpg">“Red Poster”</a> by Ana Lima, via Wikimedia Commons (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>)');
 assert.equal(R.creditLine(ref,{format:'markdown'}),'[“Red Poster”](https://commons.wikimedia.org/wiki/File:Red.jpg) by Ana Lima, via Wikimedia Commons ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/))');
 assert.equal(R.creditLine({artist:'Jo',site:'Unsplash',license:R.licenseById('unsplash')}),'Jo, via Unsplash (Unsplash License)');
 assert.equal(R.creditLine({credit:'Courtesy of the artist'}),'Courtesy of the artist');
 assert.equal(R.creditLine({title:'<b>',artist:'A&B'},{format:'html'}),'“&lt;b&gt;” by A&amp;B');
});
test('search finds words, colours and labels in English and Turkish',()=>{
 const list=[
  {id:'a',at:3,title:'Concert poster',artist:'Ana',labels:[{t:'poster',c:.8},{t:'text',c:.7}],text:'LIVE AT THE HALL TONIGHT',colors:[{hex:'#d22b2b',w:.6},{hex:'#ffffff',w:.3}]},
  {id:'b',at:2,title:'Forest',labels:[{t:'tree',c:.9},{t:'nature',c:.8}],colors:[{hex:'#2e7d32',w:.7}]},
  {id:'c',at:1,title:'Blue room',labels:[{t:'interior_room',c:.6}],colors:[{hex:'#1e63d6',w:.5}]}];
 const ids=q=>R.searchReferences(list,q).map(r=>r.id);
 assert.deepEqual(ids('kırmızı tipografik poster'),['a']);
 assert.deepEqual(ids('red poster'),['a']);
 assert.deepEqual(ids('doğa'),['b']);assert.deepEqual(ids('yeşil'),['b']);assert.deepEqual(ids('mavi iç mekan'),['c']);
 assert.deepEqual(ids('posterler'),['a']);
 assert.deepEqual(ids('ana'),['a']);assert.deepEqual(ids('nothing here'),[]);
 assert.deepEqual(ids(''),['a','b','c']);
 // Labels Apple Intelligence gives for a query count when nothing else matches.
 assert.deepEqual(R.searchReferences(list,'orman',{extra:['tree']}).map(r=>r.id),['b']);
 assert.equal(R.colorFamily('#f5f5dc'),'beige');assert.equal(R.colorFamily('#0b1a3a'),'navy');assert.equal(R.colorFamily('#808080'),'gray');
});
test('similar uses Vision feature prints when both have one, otherwise colours, shape and labels',()=>{
 const v=a=>Buffer.from(new Float32Array(a).buffer).toString('base64');
 const list=[{id:'a',labels:[]},{id:'b',labels:[]},{id:'c',labels:[]}];
 assert.deepEqual(R.similarReferences(list,'a',{features:{a:v([0,0,1]),b:v([0,.1,1]),c:v([1,1,0])}}).map(r=>r.id),['b','c']);
 const h=(...n)=>{const a=new Array(15).fill(0);n.forEach(i=>a[i]=1/n.length);return a;};
 const basic=[{id:'a',fp:{hist:h(0,1),hash:'ffff0000ffff0000'},labels:[{t:'poster'}]},{id:'b',fp:{hist:h(6),hash:'0000ffff0000ffff'},labels:[]},{id:'c',fp:{hist:h(0,1),hash:'ffff0000ffff0001'},labels:[{t:'poster'}]}];
 assert.deepEqual(R.similarReferences(basic,'a').map(r=>r.id),['c','b']);
 assert.equal(R.hamming('ffff0000ffff0000','ffff0000ffff0001'),1);
});
test('the store keeps one copy per picture, edits facts, and removes files',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-refs-'));const analysed=[];
 const store=R.createReferences({dir,thumb:()=>Buffer.from([0xff,0xd8,0xff,0xd9]),analyze:r=>analysed.push(r.id)});
 const first=store.add(jpegWith(),{title:'One',url:'https://x.example/a.jpg',page:'https://x.example/',space:'personal'});
 assert.equal(first.existed,false);assert.equal(first.ref.width,4);assert.equal(first.ref.height,3);assert.equal(first.ref.mime,'image/jpeg');assert.ok(fs.existsSync(store.filePath(first.ref)));assert.ok(first.ref.thumb);
 const again=store.add(jpegWith(),{artist:'Filled later'});assert.equal(again.existed,true);assert.equal(again.ref.id,first.ref.id);assert.equal(again.ref.artist,'Filled later');assert.equal(store.load().length,1);
 assert.deepEqual(analysed,[first.ref.id]);
 store.update(first.ref.id,{artist:'Edited',license:{id:'cc-by',version:'4.0'},labels:[{t:'nope',c:1}]});
 assert.equal(store.get(first.ref.id).artist,'Edited');assert.equal(store.get(first.ref.id).license.name,'CC BY 4.0');assert.deepEqual(store.get(first.ref.id).labels,[],'labels only come from the analysers');
 store.update(first.ref.id,{labels:[{t:'Poster',c:.9}],colors:[{hex:'#FF0000',w:.5}],vision:'basic'},{analysis:true});assert.deepEqual(store.get(first.ref.id).labels,[{t:'poster',c:.9}]);assert.equal(store.get(first.ref.id).colors[0].hex,'#ff0000');
 assert.throws(()=>store.add(Buffer.from('not a picture')),/isn’t a picture/);
 const two=store.add(png(),{title:'Two'}).ref;store.setFeatures(two.id,Buffer.from(new Float32Array([1,2]).buffer).toString('base64'));store.flush();
 const reopened=R.createReferences({dir});assert.equal(reopened.load().length,2);assert.equal(reopened.load()[0].id,two.id);
 assert.equal(reopened.remove([first.ref.id]),1);reopened.flush();assert.equal(fs.existsSync(path.join(dir,first.ref.file)),false);assert.equal(R.createReferences({dir}).load().length,1);
 assert.equal(R.normalizeRef({id:'../x',file:'a.jpg'}),null);assert.equal(R.normalizeRef({id:'abc123-ab12',file:'../../etc/passwd'}),null);
});
test('the biggest version of a picture is fetched and kept',async()=>{
 const small=png(10,10),big=png(2000,1500);const asked=[];
 const fetch=async url=>{asked.push(url);const b=/name=orig/.test(url)?big:/small/.test(url)?small:null;return b?{ok:true,headers:{get:()=>String(b.length)},arrayBuffer:async()=>b}:{ok:false};};
 const got=await R.fetchBest(['https://pbs.twimg.com/media/small.png?name=small'],{fetch});
 assert.ok(got);assert.equal(got.buf.readUInt32BE(16),2000);assert.ok(asked.some(u=>/name=orig/.test(u)));
});
