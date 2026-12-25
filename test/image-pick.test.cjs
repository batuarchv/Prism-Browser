const test=require('node:test'),assert=require('node:assert/strict');
const p=require('../src/image-pick.cjs');

test('knows the bigger versions well-known image hosts serve',()=>{
 assert.equal(p.upgrades('https://pbs.twimg.com/media/GabcXYZ?format=jpg&name=small')[0],'https://pbs.twimg.com/media/GabcXYZ?format=jpg&name=orig');
 assert.equal(p.upgrades('https://pbs.twimg.com/media/GabcXYZ.png:large')[0],'https://pbs.twimg.com/media/GabcXYZ?format=png&name=orig');
 assert.equal(p.upgrades('https://i.pinimg.com/236x/aa/bb/cc/aabbcc.jpg')[0],'https://i.pinimg.com/originals/aa/bb/cc/aabbcc.jpg');
 assert.equal(p.upgrades('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Cat.jpg/220px-Cat.jpg')[0],'https://upload.wikimedia.org/wikipedia/commons/a/ab/Cat.jpg');
 assert.equal(p.upgrades('https://preview.redd.it/abc.jpg?width=640&auto=webp&s=1')[0],'https://i.redd.it/abc.jpg');
 assert.equal(p.upgrades('https://lh3.googleusercontent.com/abc=w400-h300-c')[0],'https://lh3.googleusercontent.com/abc=s0');
 assert.equal(p.upgrades('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg?sqp=1')[0],'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg');
 assert.equal(p.upgrades('https://m.media-amazon.com/images/I/71abc._AC_SX300_SY300_.jpg')[0],'https://m.media-amazon.com/images/I/71abc.jpg');
 assert.equal(p.upgrades('https://cdn.shopify.com/s/files/1/products/shoe_600x.jpg?v=1')[0],'https://cdn.shopify.com/s/files/1/products/shoe.jpg?v=1');
 assert.equal(p.upgrades('https://images.unsplash.com/photo-1?w=400&q=80&fit=crop')[0],'https://images.unsplash.com/photo-1');
 assert.equal(p.upgrades('https://blog.example/wp-content/uploads/2024/01/photo-300x200.jpg')[0],'https://blog.example/wp-content/uploads/2024/01/photo.jpg');
 assert.equal(p.upgrades('https://cdn.example/img/x.jpg?width=320&v=2')[0],'https://cdn.example/img/x.jpg?v=2');
 assert.deepEqual(p.upgrades('https://example.com/a.jpg'),[]);assert.deepEqual(p.upgrades('data:image/png;base64,AA'),[]);
});

test('reads sizes from image headers',()=>{
 const png=Buffer.alloc(32);png.writeUInt32BE(0x89504e47,0);png.writeUInt32BE(1920,16);png.writeUInt32BE(1080,20);assert.deepEqual(p.imageSize(png),{width:1920,height:1080,type:'png'});
 const gif=Buffer.from('GIF89a\x10\x00\x20\x00'+'\0'.repeat(20),'latin1');assert.deepEqual(p.imageSize(gif),{width:16,height:32,type:'gif'});
 const jpg=Buffer.from([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc0,0,17,8,0x04,0x38,0x07,0x80,3,...Array(20).fill(0)]);assert.deepEqual(p.imageSize(jpg),{width:1920,height:1080,type:'jpeg'});
 const webp=Buffer.alloc(32);webp.write('RIFF',0);webp.write('WEBPVP8X',8);webp.writeUIntLE(3999,24,3);webp.writeUIntLE(2999,27,3);assert.deepEqual(p.imageSize(webp),{width:4000,height:3000,type:'webp'});
 assert.equal(p.imageSize(Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>')).type,'svg');
 assert.equal(p.imageSize(Buffer.from('<html><body>not an image</body></html>')),null);
});

test('keeps the candidate with the most pixels, skipping pages that are not images',async()=>{
 const png=(w,h)=>{const b=Buffer.alloc(40);b.writeUInt32BE(0x89504e47,0);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;};
 const files={'https://pbs.twimg.com/media/A?format=jpg&name=orig':png(4096,2048),'https://pbs.twimg.com/media/A?format=jpg&name=small':png(680,340),'https://site/x-large.jpg':Buffer.from('<html>login</html>')};
 const fetch=async url=>{const b=files[url];if(!b)return {ok:false};return {ok:true,headers:new Map([['content-type',url.includes('site')?'text/html':'image/png']]),arrayBuffer:async()=>b};};
 const pick={candidates:[{url:'https://pbs.twimg.com/media/A?format=jpg&name=small',w:680},{url:'https://site/x-large.jpg',w:1e6}]};
 const got=await p.best(pick,{fetch});assert.equal(got.url,'https://pbs.twimg.com/media/A?format=jpg&name=orig');assert.equal(got.width,4096);
 assert.equal(await p.best({candidates:[]},{fetch}),null);
 const d=await p.best({candidates:[{url:'data:image/png;base64,'+png(5,6).toString('base64'),w:5}]},{fetch});assert.equal(d.width,5);
});
