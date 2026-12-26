'use strict';
// When the sidebar gets wider or narrower and another number of favorites fits in a row, the tiles glide to their new
// places one after the other, and what is below them follows, instead of everything jumping. Runs only at the moment the
// number of columns changes, on transforms (`translate`), so a drag keeps its frame rate.
(()=>{
 const grid=document.getElementById('favorites'),scroll=grid?.closest('.sidebar-scroll');if(!grid||!scroll||new URLSearchParams(location.search).has('tool'))return;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||!!state?.settings?.reduceMotion;
 const STEP=16,LAST=190;let was=null;const moving=new WeakMap();
 function measure(){const style=getComputedStyle(grid),columns=style.gridTemplateColumns.split(' ').map(parseFloat).filter(n=>n>0);
  return {n:columns.length,step:(columns[0]||0)+(parseFloat(style.columnGap)||0),height:grid.offsetHeight};}
 const now=el=>getComputedStyle(el).translate.split(' ').map(parseFloat).concat(0).slice(0,2).map(v=>v||0);
 function glide(el,x,y,delay,duration){const old=moving.get(el);if(Math.abs(x)<.5&&Math.abs(y)<.5){old?.cancel();return;}
  const a=el.animate([{translate:`${x}px ${y}px`},{translate:'0px 0px'}],{duration,delay,easing:window.prismMotion?.flip||'ease-out',fill:'backwards'});moving.set(el,a);old?.cancel();
  a.onfinish=a.oncancel=()=>{if(moving.get(el)===a)moving.delete(el);};}
 new ResizeObserver(()=>{const to=measure(),from=was;was=to;
  if(!from||!from.n||!to.n||from.n===to.n||!grid.offsetParent||reduced()||window.favoritesDragging||window.tabsDragging||scroll.classList.contains('paging'))return;
  const tiles=[...grid.querySelectorAll(':scope>.favorite')];if(!tiles.length)return;
  const row=(tiles[0].offsetHeight||44)+(parseFloat(getComputedStyle(grid).rowGap)||0),at=(i,m)=>[(i%m.n)*m.step,Math.floor(i/m.n)*row];
  // Read every place first, then start the glides.
  const plan=tiles.map((el,i)=>{const [x,y]=now(el),a=at(i,from),b=at(i,to);return [el,a[0]-b[0]+x,a[1]-b[1]+y];}),movers=plan.filter(([,x,y])=>Math.abs(x)>=.5||Math.abs(y)>=.5).length,step=Math.min(STEP,LAST/Math.max(1,movers));
  const below=[...scroll.children].filter(el=>el!==grid),drop=from.height-to.height,rest=below.map(el=>[el,now(el)[1]+drop]);
  // Getting narrower, the tiles at the right edge leave first, before the edge reaches them; wider, they fill up in order.
  const order=to.n<from.n?plan.map((p,i)=>[p,i%from.n,i]).sort((a,b)=>b[1]-a[1]||a[2]-b[2]).map(p=>p[0]):plan;
  let turn=0;for(const [el,x,y]of order)glide(el,x,y,Math.abs(x)<.5&&Math.abs(y)<.5?0:step*turn++,360);
  if(drop)for(const [el,y]of rest)glide(el,0,y,0,360);
 }).observe(grid);
})();
