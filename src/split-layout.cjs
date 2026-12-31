// Split view with three or four pages (0.1 Beta). Two pages keep workspace.cjs's splitBounds/splitPanes, with one bar of
// names above both. From three on, every page has its own name strip on top of its cell, and the cells come from a small
// tree: a node lays its children along x or y, and the 8 pt gap between two children is a divider. Both rows of the grid
// share one key, so its middle divider is one straight line. Nothing here touches Electron; main.cjs keeps the state.
const GAP=8,HEAD=34,MIN={x:240,y:150};
const LAYOUTS={2:['vertical','horizontal'],3:['columns','main','rows'],4:['grid','columns','main']};
// Native menus use Title Case (prism-controls); the Settings pane and the bar use the same words in sentence case.
const NAMES={vertical:'Side by Side',horizontal:'Top and Bottom',columns:n=>n===4?'Four Columns':'Three Columns',rows:'Three Rows',main:n=>n===4?'One Large, Three Stacked':'One Large, Two Stacked',grid:'Grid'};
const layoutName=(mode,n)=>{const v=NAMES[mode];return typeof v==='function'?v(n):v||'';};
const range=(a,b)=>Array.from({length:b-a},(_,i)=>a+i);
function tree(mode,n){
 if(mode==='rows')return {key:'r',axis:'y',kids:range(0,n)};
 if(mode==='main')return {key:'r',axis:'x',kids:[0,{key:'s',axis:'y',kids:range(1,n)}]};
 if(mode==='grid'&&n===4)return {key:'r',axis:'y',kids:[{key:'g',axis:'x',kids:[0,1]},{key:'g',axis:'x',kids:[2,3]}]};
 return {key:'r',axis:'x',kids:range(0,n)};}
const fits=(mode,n)=>(LAYOUTS[n]||[]).includes(mode);
// Three pages read best as columns on a wide window; on a laptop one large page with two beside it.
const defaultLayout=(n,width=1440)=>n===4?'grid':n===3?(width>=1150?'columns':'main'):'vertical';
function fractions(node,sizes){const k=node.kids.length,f=sizes?.[node.key];
 if(Array.isArray(f)&&f.length===k&&f.every(x=>Number.isFinite(x)&&x>0)){const sum=f.reduce((a,b)=>a+b,0);return f.map(x=>x/sum);}
 if(node.key==='r'&&node.kids.length===2&&typeof node.kids[1]==='object'&&node.axis==='x')return [.56,.44];
 return Array(k).fill(1/k);}
// Cells (header + page), the page rect under each header, and dividers with what resize() needs to move them.
function multiPanes(area,mode,n,sizes){const cells=[],panes=[],dividers=[];
 const place=(node,r)=>{const axis=node.axis,size=axis==='x'?'width':'height',k=node.kids.length,length=Math.max(1,r[size]-GAP*(k-1)),f=fractions(node,sizes);
  let at=r[axis],used=0;
  node.kids.forEach((kid,i)=>{const px=i===k-1?length-used:Math.max(1,Math.floor(length*f[i]));const cell={...r,[axis]:at,[size]:px};
   if(typeof kid==='number'){cells[kid]=cell;panes[kid]={...cell,y:cell.y+HEAD,height:Math.max(1,cell.height-HEAD)};}else place(kid,cell);
   used+=px;at+=px;
   if(i<k-1){dividers.push({key:node.key,i,axis,k,start:r[axis],length,rect:axis==='x'?{x:at,y:r.y,width:GAP,height:r.height}:{x:r.x,y:at,width:r.width,height:GAP},at:f.slice(0,i+1).reduce((a,b)=>a+b,0)});at+=GAP;}});};
 place(tree(mode,n),area);return {cells,panes,dividers};}
// Moves divider i of node `key` to pos (window points along its axis). The two pages beside it share their room; neither
// gets smaller than MIN. The grid's two rows share the key, so they move as one.
function resize(sizes,geometry,key,i,pos){const d=geometry?.dividers?.find(x=>x.key===key&&x.i===i);if(!d||!Number.isFinite(pos))return sizes;
 const f=sizes?.[key]&&sizes[key].length===d.k?sizes[key].slice():Array.from({length:d.k},(_,j)=>{const a=j?geometry.dividers.find(x=>x.key===key&&x.i===j-1).at:0,b=j<d.k-1?geometry.dividers.find(x=>x.key===key&&x.i===j).at:1;return b-a;});
 const sum=f.reduce((a,b)=>a+b,0);for(let j=0;j<f.length;j++)f[j]/=sum;
 const before=f.slice(0,i).reduce((a,b)=>a+b,0),pair=f[i]+f[i+1],min=Math.min(pair/2,MIN[d.axis]/d.length),t=(pos-d.start-GAP*i-GAP/2)/d.length;
 f[i]=Math.max(min,Math.min(pair-min,t-before));f[i+1]=pair-f[i];return {...sizes,[key]:f};}
// Even sizes again for one node (double-click on its divider), or for all.
const even=(sizes,key)=>{if(!key)return {};const next={...sizes};delete next[key];return next;};
// Where a page dropped on another page's edge goes: before it (left, top) or after it (right, bottom). Lines of pages stay
// lines; otherwise three pages make one large and two stacked, four make the grid.
function insert(split,target,side,id,width){const ids=split.ids.filter(x=>x!==id),at=ids.indexOf(target);if(at<0||ids.length>=4)return null;
 const before=side==='left'||side==='top',across=side==='left'||side==='right';ids.splice(before?at:at+1,0,id);const n=ids.length;
 const line=['vertical','columns'].includes(split.mode)&&across?'columns':['horizontal','rows'].includes(split.mode)&&!across&&n===3?'rows':null;
 if(line&&fits(line,n))return {ids,mode:line,sizes:{}};
 // Into a stack that is already there: one large page with three beside it.
 if(split.mode==='main'&&!across&&at>0&&n===4)return {ids,mode:'main',sizes:{}};
 const mode=defaultLayout(n,width);
 // The grid keeps the dropped page right beside its target: they share a column (dropped above or below) or a row
 // (left or right), and the other two pages make the other one.
 if(mode==='grid'){const pair=before?[id,target]:[target,id],rest=ids.filter(x=>x!==id&&x!==target),first=split.ids.indexOf(target)===0;
  const cols=first?[pair,rest]:[rest,pair];return {ids:across?[...cols[0],...cols[1]]:[cols[0][0],cols[1][0],cols[0][1],cols[1][1]],mode,sizes:{}};}
 return {ids,mode,sizes:{}};}
// Back to two: the old bar and ratio take over again.
function toPair(split,ids){return {ids,mode:['rows','horizontal'].includes(split.mode)?'horizontal':'vertical',ratio:.5};}
function withoutPage(split,id){if(!split)return null;const ids=split.ids.filter(x=>x!==id);if(ids.length===split.ids.length)return split;if(ids.length<2)return null;
 if(ids.length===2)return toPair(split,ids);return {...split,ids,mode:fits(split.mode,ids.length)?split.mode:defaultLayout(ids.length),sizes:{}};}
const isMulti=split=>!!split&&split.ids.length>2;
module.exports={GAP,HEAD,MIN,LAYOUTS,layoutName,tree,fits,defaultLayout,multiPanes,resize,even,insert,withoutPage,toPair,isMulti};
