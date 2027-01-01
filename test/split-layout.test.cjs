// Split view with three or four pages (split-layout.cjs): cells, dividers, resizing, adding and removing pages.
const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../src/split-layout.cjs');
const area={x:200,y:52,width:1200,height:800};
const inside=(r,a)=>r.x>=a.x&&r.y>=a.y&&r.x+r.width<=a.x+a.width&&r.y+r.height<=a.y+a.height;
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
for(const n of [3,4])for(const mode of L.LAYOUTS[n])test(`${n} pages, ${mode}: cells fill the area without overlapping`,()=>{
 const g=L.multiPanes(area,mode,n,{});assert.equal(g.cells.length,n);assert.equal(g.panes.length,n);
 for(const [i,c] of g.cells.entries()){assert.ok(inside(c,area),`cell ${i} inside`);assert.equal(g.panes[i].y,c.y+L.HEAD);assert.equal(g.panes[i].height,c.height-L.HEAD);
  for(const [j,d] of g.cells.entries())if(i!==j)assert.ok(!overlap(c,d),`${i} and ${j} apart`);}
 const covered=g.cells.reduce((s,c)=>s+c.width*c.height,0)+g.dividers.reduce((s,d)=>s+d.rect.width*d.rect.height,0);
 assert.ok(covered<=area.width*area.height&&covered>area.width*area.height*.97,'nothing but 8 pt gaps between pages');
 for(const d of g.dividers)assert.equal(d.axis==='x'?d.rect.width:d.rect.height,L.GAP);});
test('three columns are even, the grid lines up',()=>{
 const c=L.multiPanes(area,'columns',3,{});const w=c.cells.map(x=>x.width);assert.ok(Math.max(...w)-Math.min(...w)<=2);
 const g=L.multiPanes(area,'grid',4,{});assert.equal(g.cells[0].x,g.cells[2].x);assert.equal(g.cells[1].x,g.cells[3].x);assert.equal(g.cells[0].y,g.cells[1].y);
 assert.equal(g.dividers.filter(d=>d.key==='g').length,2,'one grid line drawn in both rows');});
test('one large page is wider than the stacked ones',()=>{const g=L.multiPanes(area,'main',3,{});assert.ok(g.cells[0].width>g.cells[1].width);assert.equal(g.cells[1].x,g.cells[2].x);assert.ok(g.cells[2].y>g.cells[1].y);});
test('dragging a divider gives room to one page and takes it from its neighbour only',()=>{
 const g=L.multiPanes(area,'columns',3,{}),d=g.dividers[0];const sizes=L.resize({},g,'r',0,d.rect.x+d.rect.width/2+120);
 const next=L.multiPanes(area,'columns',3,sizes);assert.ok(Math.abs(next.cells[0].width-(g.cells[0].width+120))<=2);assert.ok(Math.abs(next.cells[2].width-g.cells[2].width)<=2);
 const tight=L.multiPanes(area,'columns',3,L.resize({},g,'r',0,area.x));assert.ok(tight.cells[0].width>=L.MIN.x-1,'never under the minimum');
 const wide=L.multiPanes(area,'columns',3,L.resize({},g,'r',0,area.x+area.width));assert.ok(wide.cells[1].width>=L.MIN.x-1);
 const grid=L.multiPanes(area,'grid',4,{}),line=grid.dividers.find(x=>x.key==='g');const moved=L.multiPanes(area,'grid',4,L.resize({},grid,'g',0,line.rect.x+200));assert.equal(moved.cells[0].width,moved.cells[2].width,'both rows move together');
 assert.deepEqual(L.even(sizes,'r'),{});});
test('a page dropped on an edge goes beside that page',()=>{
 const two={ids:[1,2],mode:'vertical',ratio:.5};assert.deepEqual(L.insert(two,2,'right',3,1500),{ids:[1,2,3],mode:'columns',sizes:{}});
 assert.deepEqual(L.insert(two,1,'left',3,1500).ids,[3,1,2]);assert.equal(L.insert(two,2,'bottom',3,1500).mode,'columns');assert.equal(L.insert(two,2,'bottom',3,900).mode,'main');
 assert.equal(L.insert({ids:[1,2],mode:'horizontal'},2,'bottom',3).mode,'rows');
 const three={ids:[1,2,3],mode:'columns',sizes:{}};assert.equal(L.insert(three,3,'bottom',4).mode,'grid');assert.equal(L.insert(three,3,'right',4).mode,'columns');
 assert.equal(L.insert({ids:[1,2,3,4],mode:'grid'},4,'right',5),null,'four is the most');
 assert.deepEqual(L.insert(three,1,'right',3).ids,[1,3,2],'a shown page can be moved');
 // In the grid the dropped page stays beside its target.
 const g=(ids,cells)=>{const at=id=>ids.indexOf(id);return {col:id=>at(id)%2,row:id=>at(id)>>1};};
 for(const [mode,target,side] of [['columns',2,'bottom'],['columns',1,'bottom'],['columns',3,'top'],['rows',2,'right'],['rows',1,'left'],['main',1,'top']]){const r=L.insert({ids:[1,2,3],mode},target,side,9,1500);if(r.mode!=='grid')continue;const p=g(r.ids);
  if(side==='top'||side==='bottom'){assert.equal(p.col(9),p.col(target),mode+' '+side);assert.equal(p.row(9),side==='top'?0:1);}else{assert.equal(p.row(9),p.row(target),mode+' '+side);assert.equal(p.col(9),side==='left'?0:1);}}
 assert.deepEqual(L.insert({ids:[1,2,3],mode:'main'},3,'bottom',9,1500),{ids:[1,2,3,9],mode:'main',sizes:{}},'joins the stack');});
test('closing pages steps back down to the two-page split',()=>{
 const four={ids:[1,2,3,4],mode:'grid',sizes:{g:[.7,.3]}};const three=L.withoutPage(four,2);assert.deepEqual(three.ids,[1,3,4]);assert.ok(L.fits(three.mode,3));assert.deepEqual(three.sizes,{});
 assert.deepEqual(L.withoutPage({ids:[1,2,3],mode:'rows',sizes:{}},1),{ids:[2,3],mode:'horizontal',ratio:.5});
 assert.equal(L.withoutPage({ids:[1,2],mode:'vertical'},1),null);assert.equal(L.withoutPage(four,9),four);});
test('menu names are Title Case and every layout has one',()=>{for(const [n,modes] of Object.entries(L.LAYOUTS))for(const m of modes){const name=L.layoutName(m,Number(n));assert.ok(name);for(const w of name.split(/[\s,]+/).filter(w=>w&&!['by','and'].includes(w)))assert.match(w,/^[A-Z]/);}});
test('every split string has a translation',()=>{const add=require('../src/split-locales.js');for(const [k,v] of Object.entries(add))for(const l of ['tr','es','pt','fr','uk'])assert.ok(v[l],k+' '+l);
 for(const [n,modes] of Object.entries(L.LAYOUTS))for(const m of modes)assert.ok(add[L.layoutName(m,Number(n))],'translated: '+L.layoutName(m,Number(n)));});
