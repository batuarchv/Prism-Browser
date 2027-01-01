// A small pen: takes plain shapes and returns them drawn by one slightly unsteady hand, as static SVG paths.
// Front things are drawn first; a shape marked solid hides what is drawn later behind it (no fills are needed).
function rng(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;};}
const inside=(p,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[a,b]=poly[i],[d,e]=poly[j];if(b>p[1]!==e>p[1]&&p[0]<(d-a)*(p[1]-b)/(e-b)+a)c=!c;}return c;};
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
class Pen{
 constructor(seed,{amp=.75}={}){this.r=rng(seed);this.amp=amp;this.solids=[];this.main=[];this.thin=[];this.dots=[];this.m=[1,0,0,1,0,0];}
 // Everything drawn inside fn is turned and moved together.
 at(x,y,deg,fn,sc=1){const o=this.m,a=deg*Math.PI/180,c=Math.cos(a)*sc,s=Math.sin(a)*sc;const n=[c,s,-s,c,x,y];this.m=[o[0]*n[0]+o[2]*n[1],o[1]*n[0]+o[3]*n[1],o[0]*n[2]+o[2]*n[3],o[1]*n[2]+o[3]*n[3],o[0]*n[4]+o[2]*n[5]+o[4],o[1]*n[4]+o[3]*n[5]+o[5]];fn();this.m=o;return this;}
 t([x,y]){const m=this.m;return[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
 wob(){const a=this.r()*6.3,b=this.r()*6.3,c=this.r()*6.3,d=this.r()*6.3,k=this.amp;return s=>[k*(Math.sin(s/13+a)*.7+Math.sin(s/5.7+b)*.3),k*(Math.sin(s/14+c)*.7+Math.sin(s/6.3+d)*.3)];}
 // pts already on the page; corners: indexes where the pen stops and turns.
 stroke(pts,{thin=false,step=12,over=false,see=false}={}){
  const w=this.wob();let s=0;const dense=[];
  for(let i=0;i<pts.length-1;i++){const L=len(pts[i],pts[i+1]),n=Math.max(1,Math.ceil(L/1.2));for(let k=0;k<n;k++){const u=k/n;dense.push([pts[i][0]+(pts[i+1][0]-pts[i][0])*u,pts[i][1]+(pts[i+1][1]-pts[i][1])*u,s+L*u]);}s+=L;}
  dense.push([...pts.at(-1),s]);
  let runs=[],cur=[];for(const p of dense){const o=w(p[2]);if(!see&&this.solids.some(q=>inside(p,q))){if(cur.length>3)runs.push(cur);cur=[];}else cur.push([p[0]+o[0],p[1]+o[1]]);}if(cur.length>1)runs.push(cur);
  // Few points where the line is straight, more where it bends.
  for(const run of runs){const max=Math.round((step+4)/1.2),q=[run[0]];let i=0;while(i<run.length-1){let j=Math.min(run.length-1,i+2);for(;j<run.length-1&&j-i<max;j++){const a=run[i],b=run[j+1],L=len(a,b)||1;let d=0;for(let k=i+1;k<=j;k++)d=Math.max(d,Math.abs((b[0]-a[0])*(a[1]-run[k][1])-(a[0]-run[k][0])*(b[1]-a[1]))/L);if(d>.62)break;}q.push(run[j]);i=j;}
   if(q.length===2){const m=run[run.length>>1];q.splice(1,0,m);}this.emit(q,thin);}
  return this;}
 emit(q,thin){const f=n=>{const v=Math.round(n*10)/10;return String(v).replace(/^(-?)0\./,'$1.');};const j=(...a)=>a.map(f).reduce((s,x)=>s+(s&&x[0]!=='-'?' ':'')+x,'');
  let d='M'+j(...q[0]),c=q[0].map(v=>Math.round(v*10)/10);const rel=p=>[p[0]-c[0],p[1]-c[1]];const go=p=>{const r=rel(p).map(v=>Math.round(v*10)/10);c=[c[0]+r[0],c[1]+r[1]];return r;};
  if(q.length===2)d+='l'+j(...go(q[1]));else for(let i=1;i<q.length-1;i++){const e=i===q.length-2?q[i+1]:[(q[i][0]+q[i+1][0])/2,(q[i][1]+q[i+1][1])/2];const a=rel(q[i]);d+='q'+j(...a,...go(e));}
  (thin?this.thin:this.main).push(d);}
 // Straight edges, each its own pull of the pen. closed joins the ends with a hair of overshoot.
 line(p,o={}){const q=p.map(x=>this.t(x));if(o.closed)q.push(q[0]);for(let i=0;i<q.length-1;i++){const a=q[i],b=q[i+1],L=len(a,b)||1,k=o.closed?.9:0,ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;this.stroke([a,[b[0]+ux*k,b[1]+uy*k]],{step:15,...o});}if(o.solid)this.solids.push(q);return this;}
 curve(p,o={}){const q=p.map(x=>this.t(x)),n=q.length,g=i=>o.closed?q[(i+n)%n]:q[Math.max(0,Math.min(n-1,i))],out=[];for(let i=0;i<(o.closed?n:n-1);i++){const[a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)];for(let k=0;k<10;k++){const t=k/10,h=z=>.5*(2*b[z]+(c[z]-a[z])*t+(2*a[z]-5*b[z]+4*c[z]-d[z])*t*t+(3*b[z]-a[z]-3*c[z]+d[z])*t*t*t);out.push([h(0),h(1)]);}}out.push(o.closed?out[0]:q[n-1]);if(o.closed)out.push(out[1],out[2]);this.stroke(out,{step:8,...o});if(o.solid)this.solids.push(out);return this;}
 circle(x,y,r,o={}){const ry=o.ry||r,a0=this.r()*6.3,n=12,p=[];for(let i=0;i<n;i++){const a=a0+i/n*2*Math.PI;p.push([x+Math.cos(a)*r,y+Math.sin(a)*ry]);}return this.curve(p,{closed:true,step:Math.max(2.6,Math.min(9,r*.78)),...o});}
 arc(x,y,r,a,b,o={}){const n=Math.max(3,Math.ceil(Math.abs(b-a)/25)),p=[];for(let i=0;i<=n;i++){const t=(a+(b-a)*i/n)*Math.PI/180;p.push([x+Math.cos(t)*r,y+Math.sin(t)*(o.ry||r)]);}return this.curve(p,{step:Math.max(3,Math.min(8,r*.6)),...o});}
 rect(x,y,w,h,r=5,o={}){if(r<=3)return this.line([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],{closed:true,...o});const p=[];const c=(cx,cy,a)=>{for(let i=0;i<=3;i++){const t=(a+i*30)*Math.PI/180;p.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r]);}};c(x+r,y+r,180);c(x+w-r,y+r,270);c(x+w-r,y+h-r,0);c(x+r,y+h-r,90);p.push(p[0],p[1]);const q=p.map(z=>this.t(z));this.stroke(q,{step:Math.min(10.5,Math.max(5.5,r*1.5)),...o});if(o.solid)this.solids.push(q);return this;}
 dot(x,y,s=5){const[a,b]=this.t([x,y]);if(!this.solids.some(q=>inside([a,b],q))||s>4)this.dots.push([a,b,s]);return this;}
 text(x,y,w,n=1,gap=7){for(let i=0;i<n;i++)this.line([[x,y+i*gap],[x+w*(i===n-1&&n>1?.6:1),y+i*gap]],{thin:true});return this;}
 // The narrator. x,y: middle of its base; s: height. arms: points its hands reach, in the same space.
 py(x,y,s,{rot=0,eyes='dot',look=[0,0],legs=true,arms=[],mouth='',step:walk=0,feet=true,gap=.115}={}){
  const A=[0,-s],L=[-.62*s,0],F=[.3*s,.07*s],R=[.62*s,-.14*s];
  this.at(x,y,rot,()=>{
   const ex=-.11*s+look[0]*s*.07,ey=-.3*s+look[1]*s*.06,g=gap*s,es=Math.max(3.6,s*.085);
   if(eyes==='dot'){this.dot(ex-g,ey,es);this.dot(ex+g,ey,es);}
   if(eyes==='shut'){this.arc(ex-g,ey,s*.055,10,170,{see:true,step:3});this.arc(ex+g,ey,s*.055,10,170,{see:true,step:3});}
   if(eyes==='happy'){this.arc(ex-g,ey+s*.03,s*.055,190,350,{see:true,step:3});this.arc(ex+g,ey+s*.03,s*.055,190,350,{see:true,step:3});}
   if(mouth==='smile')this.arc(ex,ey+s*.07,s*.05,20,160,{thin:true,see:true,step:3});
   if(mouth==='o')this.circle(ex,ey+s*.14,s*.028,{thin:true,see:true,step:2});
   this.solids.length&&0;this.line([A,L,F],{closed:true});this.line([F,R,A]);this.solids.push([A,L,F,R].map(p=>this.t(p)));
   if(legs){const h=.2*s,w=walk*s*.1;for(const[lx,ly,d]of[[-.3*s,.035*s,-w],[.06*s,.06*s,w]])this.line(feet?[[lx,ly],[lx+d,ly+h],[lx+d+.09*s,ly+h]]:[[lx,ly],[lx+d,ly+h]],{step:8});}
  });
  const a=rot*Math.PI/180,loc=(px,py)=>[x+px*Math.cos(a)-py*Math.sin(a),y+px*Math.sin(a)+py*Math.cos(a)];
  for(const[hx,hy,bend=0]of arms){const left=hx<x,from=left?loc(-.36*s,-.42*s):loc(.34*s,-.44*s),mx=(from[0]+hx)/2,my=(from[1]+hy)/2,dx=hx-from[0],dy=hy-from[1];this.curve([from,[mx-dy*bend,my+dx*bend],[hx,hy]],{step:7});}
  return this;}
 svg(w,h){const g=(d,sw)=>d.length?`<path d="${d.join('')}" stroke-width="${sw}"/>`:'';const by={};for(const[x,y,s]of this.dots)(by[Math.round(s*2)/2]??=[]).push(`M${x.toFixed(1)} ${y.toFixed(1)}h.1`);
  return`<svg viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${g(this.main,2.3)}${g(this.thin,1.5)}${Object.entries(by).map(([s,d])=>`<path d="${d.join('')}" stroke-width="${s}"/>`).join('')}</svg>`;}
}
module.exports={Pen};
