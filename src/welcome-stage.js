// The first launch's stage (welcome-stage.cjs opens it): one clear window over the whole desktop. The glass pyramid
// arrives at the middle of the screen as clear glass (the desktop shows through it, and the wallpaper bends inside it), a
// white ray comes in from the left, the colours leave to the right, and when the setup window is ready the pyramid spins,
// shrinks and lands exactly where that window's own logo sits. The last frame is the logo's own picture (prism-live.js,
// frame 'large', light on), so the hand-off cannot be seen.
// Two canvases: a half-resolution one for the veil and the light (smooth gradients), and one the size of the glass for
// the ray-traced body. The glass is built from prism-live.js's own shader parts, so the two can never drift apart.
(function(root){
 'use strict';
 // ---- The timeline (pure; test/welcome-stage.test.cjs)
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},out3=t=>1-Math.pow(1-clamp(t),3);
 // Seconds. hit: the ray reaches the glass. ready: the earliest the landing may start (the colours have had their moment).
 const TIME={veil:.7,glass:.15,grow:1.0,beam:1.0,travel:.45,cross:.14,burst:.8,hold:1.4,land:1.55,hurry:.45,reveal:.35,revealMs:420,rest:.08,fade:.16,drift:.3};
 TIME.hit=TIME.beam+TIME.travel;TIME.ready=TIME.hit+TIME.hold;
 // What the arrival shows at t seconds: every part 0…1, yaw in radians.
 function arrive(t){const g=t-TIME.glass,after=Math.max(0,t-TIME.hit-.35);
  return {veil:out3(t/TIME.veil),show:ss(0,.5,g),grow:lerp(.88,1,out3(g/TIME.grow)),
   // It turns into its pose as it appears, and after the light is through it keeps turning slowly.
   yaw:-.7*(1-out3(g/1.25))+TIME.drift*(after-.9*(1-Math.exp(-after/.9))),
   head:Math.pow(clamp((t-TIME.beam)/TIME.travel),1.7),cross:clamp((t-TIME.hit)/TIME.cross),burst:out3((t-TIME.hit-TIME.cross)/TIME.burst),
   flash:t<TIME.hit?0:Math.exp(-(t-TIME.hit)/.16)};}
 // What the landing shows at s (0…1 of the flight).
 function landing(s){s=clamp(s);const m=clamp((s-.04)/.96),q=1-Math.pow(1-s,1.25);   // one calm turn: it starts and stops softly, a breath ahead of the way
  return {move:m*m*m*(m*(m*6-15)+10),turn:q*q*q*(q*(q*6-15)+10),veil:1-ss(.05,.7,s),big:1-ss(.06,.5,s),clear:1-ss(.42,.9,s),small:ss(.6,.98,s)};}
 // The pyramid looks the same every quarter turn, so the spin ends on the first quarter after `turns` whole turns.
 function endYaw(yaw,turns){const q=Math.PI/2;return Math.ceil((yaw+turns*2*Math.PI)/q-1e-9)*q;}
 // Where the logo's box is on the way: a gentle arc, and a size that shrinks evenly to the eye.
 function path(from,to,m){const dx=to.x-from.x,dy=to.y-from.y,bow=Math.sin(Math.PI*m)*.08;return {x:from.x+dx*m-dy*bow,y:from.y+dy*m+dx*bow,box:from.box*Math.pow(to.box/from.box,m)};}
 // The glass at the middle of the screen: the pyramid is about two fifths of the screen's height; box is the logo's image box.
 function startBox(w,h,span){const wide=Math.min(.40*h,.30*w,440);return {x:w/2,y:h*.47,box:wide/span};}
 const pure={TIME,arrive,landing,endYaw,path,startBox,clamp,ss};
 if(typeof module!=='undefined'&&module.exports){module.exports=pure;return;}

 // ---- The page
 const P=root.PrismLive,doc=document,query=new URLSearchParams(location.search),bridge=root.prismStage||null,hooks=[];
 const say=(type,value)=>{try{bridge?.send(type,value);}catch{}for(const fn of hooks)fn(type,value);};
 const manual=query.get('manual')==='1',soft=query.get('soft')==='1';
 if(!P?.glsl||!P.geo){say('failed','logo');return;}
 const {HEIGHT,REST,FRAMES,RAY,PAD,outline,crossing,sway,camera}=P.geo,S=P.glsl,F=FRAMES.large,SPAN=F.x1-F.x0;
 const DPR=Math.min(2,root.devicePixelRatio||1);
 const lightCanvas=doc.getElementById('light'),glassCanvas=doc.getElementById('glass'),layer=doc.getElementById('stage');
 const state={dark:query.get('dark')==='1',accent:/^#[0-9a-f]{6}$/i.test(query.get('accent')||'')?query.get('accent'):'#386f9d',origin:{x:0,y:0},display:null,back:query.get('dark')==='1'?.14:.78,mean:[.5,.5,.5]};

 // -- Shaders
 // The clear glass: the same body and the same way through it as the logo, but what it bends is the desktop's picture
 // (wall), and part of every ray goes straight through to the real desktop (alpha). Reflections keep the soft studio.
 const GLASS=S.HEAD+`
 uniform float uClear,uSmall,uGlow,uSweep,uBack,uRefr,uPx,uBlur;uniform sampler2D uWall;uniform vec2 uOrigin,uWin,uFit;uniform vec3 uMean;
 float gEnv,gCov;vec2 gQ,gG;
`+S.room('studio')+`
 // The wallpaper as the glass bends it: the further a ray leaves the straight line of sight, the further away it looks.
 vec3 wall(vec3 d){vec3 c=d*uCam;vec2 off=c.xy/max(c.z,.36)-gQ;vec2 uv=(uOrigin+gG*uPx+off*uRefr)/uWin;uv=(uv-.5)*uFit+.5;
  vec3 t=texture2D(uWall,uv,uBlur).rgb;t=mix(vec3(dot(t,vec3(.2126,.7152,.0722))),t,1.18);return mix(t,uMean,.06)*mix(1.08,1.,uBack);}
 vec3 room(vec3 d){if(gEnv>0.)return wall(d);return studio(d);}
`+S.CORE+`
 vec4 clearShade(vec2 q){vec3 d=normalize(uCam*vec3(q,1.)),o=uEye;vec2 s=planes(o,d,2./uView.x*5.5);if(s.x>s.y)return vec4(0.);float px=5.5/uView.x,r=max(.0125,px*.8*uView.w),t=s.x,x;vec4 f;
  vec3 lo=vec3(0.),hi=vec3(0.);for(int i=0;i<10;i++){f=body(o+d*t,r,x);float v=dot(f.xyz,d);if(v<0.)lo=vec3(t,f.w,v);else hi=vec3(t,f.w,v);if(i==9||f.w<px*.02)break;
   if(hi.z>0.){float m=(hi.y-lo.y+lo.z*lo.x-hi.z*hi.x)/(lo.z-hi.z);if(abs(m-t)<px*.02)break;t=m;}else t-=f.w/min(v,-1e-4);}
  float hit=1.-smoothstep(px*.15,px*.85,f.w);if(hit<=0.)return vec4(0.);gCov+=hit;
  vec3 p=o+d*t,n=normalize(f.xyz);float face=max(dot(-d,n),0.),F=.04+.96*pow(1.-face,5.),y=clamp(p.z/H,0.,1.);
  gEnv=1.;vec3 c=inside(p-n*.004,refract(d,n,.68));gEnv=0.;
  vec3 up=turn(n,uYaw);float lit=dot(up,normalize(vec3(-.62,-.52,.58))),rim=smoothstep(.10,.62,1.-x),side=smoothstep(-.55,.85,lit);
  // The faces keep their form: the lit one a breath lighter, the far one deeper, more so toward the base.
  c*=mix(.80,1.10,side)*mix(1.,.90,smoothstep(.7,.0,y)*(1.-side));
  vec3 refl=studio(reflect(d,n));float Fr=clamp(F*1.2,0.,1.);
  // How much goes straight through: most of the middle of a face, little along the rounded edges.
  float th=mix(.62,.54,uBack)*(1.-.82*rim)*(1.-.35*smoothstep(.6,.05,face));
  vec3 col=Fr*refl+(1.-Fr)*(1.-th)*c;float a=1.-(1.-Fr)*th;
  // Polished bevels collect the big light; on a bright desktop the outline also needs a breath of tone.
  col+=rim*(.16+.62*smoothstep(-.35,.8,lit))*mix(vec3(.74,.78,.84),vec3(.60,.68,.82),uDark)*mix(1.,.72,uBack);
  a=min(1.,a+uBack*.30*smoothstep(.55,.0,face)+rim*(.10+.30*smoothstep(.5,-.5,lit)));
  return vec4(col*hit,a*hit);}
`+S.HUE+S.BEAM+`
 void main(){vec4 s=vec4(0.),c=vec4(0.);vec2 g=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y);gG=g;gCov=0.;gEnv=0.;
  for(int i=0;i<4;i++){vec2 j=i==0?vec2(-.125,-.375):i==1?vec2(.375,-.125):i==2?vec2(-.375,.125):vec2(.125,.375);vec2 q=(g+j-uView.yz)/uView.x;gQ=q;if(uClear<1.)s+=shade(q);if(uClear>0.)c+=clearShade(q);}s*=.25;c*=.25;gCov*=.25;
  vec2 p=(g-uView.yz)/uInk;
  // The logo's own picture, as prism-live.js draws it (uSmall is 1 when the stage hands over).
  if(uLight>.003&&uClear<1.){vec4 b=beam(p,s.a)*uSmall;vec3 own=s.rgb/max(s.a,.004);
   vec3 lit=1.-(1.-own)*(1.-b.rgb*mix(.85,.92,uDark));lit=mix(lit,mix(own,b.rgb/max(b.a,.001),b.a*.42),1.-uDark);
   float near=exp(-pow(length(p-uRay.zw)/.13,2.))*uLight*uSmall;lit+=near*mix(vec3(.05,.03,.02),vec3(.20,.15,.17),uDark);
   s=vec4(min(lit,1.)*s.a,s.a)+b*(1.-s.a);}
  // Clear glass: the ray is light inside it, growing from where it enters to where it leaves.
  if(uLight>.003&&uClear>0.&&uGlow>0.){vec4 b=beam(p,1.)*uGlow;vec2 ax=uRay.zw-uRay.xy;float k=clamp(dot(p-uRay.xy,ax)/dot(ax,ax),0.,1.),m=1.-smoothstep(uSweep*1.25-.25,uSweep*1.25,k);
   float near=exp(-pow(length(p-uRay.zw)/.15,2.))*uGlow*smoothstep(.8,1.,uSweep);
   c.rgb+=(b.rgb*.95*m+near*vec3(.26,.20,.26))*gCov;c.a=min(1.,c.a+b.a*m*.22*gCov);}
  vec4 o=uClear<=0.?s:uClear>=1.?c:mix(s,c,uClear);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  if(uClear<=0.)o.rgb=clamp(o.rgb+n*o.a/255.,0.,o.a);else o.rgb=max(o.rgb+n*o.a/255.,0.);gl_FragColor=o;}`;
 // The veil and the light over the desktop, in the window's own points. Light is laid on mostly as light (colour with
 // little alpha), the veil as shade.
 const LIGHT=`precision highp float;
 uniform vec2 uRes,uC,uE,uX,uFan;uniform float uPx,uVeil,uBig,uHead,uBurst,uFlash,uW,uLen,uBack,uTop,uR,uSlope,uShow,uCross;uniform vec2 uHull[5];
`+S.HUE+`
 // How deep a point lies inside the pyramid's outline (negative outside). The edges lean, so light that has a width meets
 // them at a slant: it has to end, and the colours have to begin, along the edge and not across the ray.
 float edgeOf(vec2 p,vec2 a,vec2 b){vec2 e=b-a;float l=length(e);return l<.01?1e5:((p.x-a.x)*e.y-(p.y-a.y)*e.x)/l;}
 float depth(vec2 p){return min(min(edgeOf(p,uHull[0],uHull[1]),edgeOf(p,uHull[1],uHull[2])),min(min(edgeOf(p,uHull[2],uHull[3]),edgeOf(p,uHull[3],uHull[4])),edgeOf(p,uHull[4],uHull[0])));}
 void main(){vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uPx,sz=uRes*uPx;
  // The veil: the desktop steps back, more at the edges; a soft shade under the glass lifts it off the desktop.
  float rr=length((p-uC)/sz.y),v=uVeil*mix(mix(.16,.21,uBack),mix(.50,.54,uBack),smoothstep(.10,1.05,rr));
  vec2 sp=(p-uC-vec2(uR*.04,uR*.62))/vec2(uR*.95,uR*.16);v+=uShow*uVeil*.20*exp(-dot(sp,sp))*(1.-v);
  vec3 L=vec3(0.);float in_=depth(p);
  // The ray on its way in: a thin white line with a faint glow, brightest at its head while it travels.
  vec2 dir=normalize(vec2(1.,uSlope)),nx=vec2(-dir.y,dir.x);float u=dot(p-uE,dir),w=dot(p-uE,nx),total=(uE.x+80.)/dir.x,head=-total*(1.-uHead)+uCross*uW*14.;
  // It runs on under the glass and fades there: the body's edges are rounded, so a ray that stopped at the sharp outline
  // would end in the air just short of them. Its head goes on inside as well, or the ray would end square, its upper corner in the air.
  float end=mix(1.,.5,smoothstep(uW*.5,uW*2.5,in_))*(1.-smoothstep(uW*3.,uW*13.,u)),edge=smoothstep(-60.,120.,p.x),core=exp(-w*w*1.35/(uW*uW))*(1.-smoothstep(head-4.,head+6.,u)),glow=exp(-w*w/(uW*uW*60.))*.06*(1.-smoothstep(head-uW*22.,head+uW*2.,u));
  float tip=exp(-pow((u-head)/(uW*7.),2.)-w*w/(uW*uW*7.))*(1.-uHead)*step(.001,uHead)*.55;
  L+=vec3(.93,.96,1.)*((core*.92+glow)*end*edge+tip)*uBig;
  // The colours leaving: one smooth fan from the way out, as wide there as the ray is inside, thinning into the air.
  vec2 fd=vec2(cos(uFan.x),sin(uFan.x));float w1=uW*1.9,back=w1/tan(uFan.y);vec2 q=p-(uX-fd*back);float r=length(q),an=atan(fd.x*q.y-fd.y*q.x,dot(q,fd)),go=(1.-smoothstep(-uW*.3,uW*1.6,in_))*smoothstep(-uW*6.,-uW*3.,dot(p-uX,fd));
  float s=an/uFan.y,far=max(r-back,0.),len=uLen*(.12+.88*uBurst),fall=exp(-pow(far/len,2.)*1.5),side=exp(-s*s*.95),bloom=exp(-s*s*.34)*.16;
  vec3 hc=hue(clamp(s*.44+.5,0.,1.));
  L+=(hc*side*(1.+.25*exp(-far/(uW*9.)))+mix(hc,vec3(1.),.35)*bloom)*fall*go*uBurst*uBig*mix(.92,1.,uBack);
  // Where the ray meets the glass, and where the colours are born.
  float fe=exp(-dot(p-uE,p-uE)/(uR*uR*.030)),fx=exp(-dot(p-uX,p-uX)/(uR*uR*.045));
  L+=(vec3(1.,.98,.95)*fe*(uFlash*.9+.16*uCross)+mix(vec3(1.),hc,.4)*fx*(uFlash*.55*uCross+.10*uBurst))*uBig;
  float m=max(L.r,max(L.g,L.b)),a=v+(1.-v)*clamp(m*mix(.34,.62,uBack),0.,1.);
  vec4 o=vec4(L*(1.-v*.25)+vec3(.012,.02,.05)*v,a);
  if(uTop>0.)o*=smoothstep(0.,uTop,p.y);
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o.rgb=max(o.rgb+n/255.,0.);o.a=clamp(o.a+n/255.,0.,1.);gl_FragColor=o;}`;

 function program(canvas,frag,names){const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:!soft});if(!gl)return null;
  const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s;},p=gl.createProgram(),v=make(gl.VERTEX_SHADER,S.VERT),f=make(gl.FRAGMENT_SHADER,frag);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.error('Prism stage:',gl.getShaderInfoLog(f)||gl.getProgramInfoLog(p));gl.getExtension('WEBGL_lose_context')?.loseContext();return null;}
  gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  return {gl,u:Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]))};}
 const glass=program(glassCanvas,GLASS,['uSize','uView','uCam','uEye','uYaw','uDark','uLight','uInk','uRay','uFan','uClear','uSmall','uGlow','uSweep','uBack','uRefr','uPx','uBlur','uWall','uOrigin','uWin','uFit','uMean']);
 const light=glass&&program(lightCanvas,LIGHT,['uRes','uC','uE','uX','uFan','uPx','uVeil','uBig','uHead','uBurst','uFlash','uW','uLen','uBack','uTop','uR','uSlope','uShow','uCross','uHull']);
 if(!glass||!light){say('failed','webgl');return;}

 // -- The desktop's picture inside the glass. Until (or unless) the wallpaper arrives it is a soft picture made from the
 // system's light or dark look and the accent colour. A new picture melts in over a few frames.
 const TEX=512,wallNow=doc.createElement('canvas'),wallNext=doc.createElement('canvas'),wallMix=doc.createElement('canvas');for(const c of [wallNow,wallNext,wallMix])c.width=c.height=TEX;
 let fit=[1,1],fitNext=[1,1],wallFade=1;
 function stand(ctx){const g=ctx.createLinearGradient(0,0,TEX*.3,TEX),a=state.accent;if(state.dark){g.addColorStop(0,'#10182c');g.addColorStop(.55,'#1b2440');g.addColorStop(1,'#0a0d18');}else{g.addColorStop(0,'#cfe0f7');g.addColorStop(.55,'#eef1f6');g.addColorStop(1,'#f4dfd2');}
  ctx.fillStyle=g;ctx.fillRect(0,0,TEX,TEX);const r=ctx.createRadialGradient(TEX*.7,TEX*.35,0,TEX*.7,TEX*.35,TEX*.6);r.addColorStop(0,a+(state.dark?'aa':'77'));r.addColorStop(1,a+'00');ctx.fillStyle=r;ctx.fillRect(0,0,TEX,TEX);}
 function measure(canvas){const small=doc.createElement('canvas');small.width=small.height=16;const c=small.getContext('2d',{willReadFrequently:true});c.drawImage(canvas,0,0,16,16);const d=c.getImageData(0,0,16,16).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];}const n=d.length/4*255;return [r/n,g/n,b/n];}
 function upload(canvas){const gl=glass.gl;gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,canvas);gl.generateMipmap(gl.TEXTURE_2D);}
 {const gl=glass.gl;gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  stand(wallNow.getContext('2d'));upload(wallNow);state.mean=measure(wallNow);}
 const luma=m=>.2126*m[0]+.7152*m[1]+.0722*m[2];
 let backTo=state.back,meanTo=state.mean;
 function setWallpaper(url){if(!url)return;const img=new Image();img.onload=()=>{if(!img.naturalWidth)return;const c=wallNext.getContext('2d');c.drawImage(img,0,0,TEX,TEX);
   // The desktop fills the screen with its picture (aspect fill): the part of the picture the screen shows.
   const ai=img.naturalWidth/img.naturalHeight,as=view().w/view().h;fitNext=ai>as?[as/ai,1]:[1,ai/as];meanTo=measure(wallNext);backTo=luma(meanTo);wallFade=0;if(manual)meltWall(1);};img.src=url;}
 function meltWall(step){if(wallFade>=1)return;wallFade=Math.min(1,wallFade+step);const c=wallMix.getContext('2d');c.globalAlpha=1;c.drawImage(wallNow,0,0);c.globalAlpha=wallFade;c.drawImage(wallNext,0,0);c.globalAlpha=1;upload(wallMix);
  fit=[lerp(fit[0],fitNext[0],wallFade),lerp(fit[1],fitNext[1],wallFade)];state.back=lerp(state.back,backTo,wallFade);state.mean=state.mean.map((x,i)=>lerp(x,meanTo[i],wallFade));
  if(wallFade>=1){wallNow.getContext('2d').drawImage(wallNext,0,0);fit=fitNext;state.back=backTo;state.mean=meanTo;}}

 // -- Sizes
 const view=()=>({w:root.innerWidth,h:root.innerHeight});
 const LOW=.5;   // the light canvas has half the window's points in each direction
 let start=null,MAX=0,quality=1;
 function resize(){const {w,h}=view(),d=state.display||{w,h};start=startBox(d.w,d.h,SPAN);start.x-=state.origin.x;start.y-=state.origin.y;
  lightCanvas.width=Math.max(2,Math.round(w*LOW));lightCanvas.height=Math.max(2,Math.round(h*LOW));
  const need=Math.ceil(start.box*(1+PAD*2)*DPR)+2;if(need>MAX){MAX=need;glassCanvas.width=glassCanvas.height=MAX;glassCanvas.style.width=glassCanvas.style.height=MAX/DPR+'px';}}

 // -- One frame
 // The logo's box (centre x,y and side, in the window's points) at a turn, with how clear it is and its lights.
 function draw(f){const {w,h}=view(),q=f.clear<1?1:quality,dpr=DPR*q,size=f.box*dpr,W=Math.min(MAX,Math.round(f.box*(1+PAD*2)*dpr)),scale=SPAN*size/(REST.x1-REST.x0),pad=(W-size)/2,cx=pad+F.x0*size-REST.x0*scale,cy=pad+F.yc*size-(REST.y0+REST.y1)/2*scale;
  let ox=f.x-W/dpr/2,oy=f.y-W/dpr/2;if(f.snap){ox=Math.round(ox*DPR)/DPR;oy=Math.round(oy*DPR)/DPR;}
  const place=p=>[p[0]*scale/size,p[1]*scale/size],hull=outline(f.yaw,place),from=[RAY.from[0]+(pad-cx)/size,RAY.from[1]+(pad-cy)/size],hit=crossing(hull,from,RAY.slope),{mid,spread}=sway(f.yaw),{eye,cols}=camera(f.yaw,0),thin=lerp(1,.6,f.clear);
  const toView=p=>[ox+(p[0]*size+cx)/dpr,oy+(p[1]*size+cy)/dpr],E=hit?toView(hit[0]):[f.x-f.box*.2,f.y],X=hit?toView(hit[1]):[f.x+f.box*.2,f.y];
  // The outline in the window's points, always five corners (the last one repeats) and always the same way round.
  const ring=hull.map(toView),area=ring.reduce((a,p,i)=>{const n=ring[(i+1)%ring.length];return a+p[0]*n[1]-n[0]*p[1];},0);if(area>0)ring.reverse();while(ring.length<5)ring.push(ring[ring.length-1]);
  // The glass
  {const {gl,u}=glass,lm=Math.max(f.small,f.glow),dark=lerp(f.dark?1:0,state.back<.42?1:0,f.clear);
   gl.viewport(0,0,MAX,MAX);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.SCISSOR_TEST);
   // While the glass draws no light around itself, only the pyramid's own patch is traced.
   if(f.small>0||!hit)gl.scissor(0,MAX-W,W,W);else{const xs=hull.map(p=>p[0]*size+cx),ys=hull.map(p=>p[1]*size+cy),m=size*.03+4,x0=Math.max(0,Math.floor(Math.min(...xs)-m)),x1=Math.min(W,Math.ceil(Math.max(...xs)+m)),y0=Math.max(0,Math.floor(Math.min(...ys)-m)),y1=Math.min(W,Math.ceil(Math.max(...ys)+m));gl.scissor(x0,MAX-y1,x1-x0,y1-y0);}
   gl.uniform2f(u.uSize,W,MAX);gl.uniform4f(u.uView,scale,cx,cy,1);gl.uniformMatrix3fv(u.uCam,false,new Float32Array(cols.flat()));gl.uniform3fv(u.uEye,eye);gl.uniform1f(u.uYaw,f.yaw);gl.uniform1f(u.uDark,dark);
   gl.uniform1f(u.uLight,hit?lm:0);gl.uniform1f(u.uInk,size);if(hit)gl.uniform4f(u.uRay,...hit[0],...hit[1]);gl.uniform4f(u.uFan,mid,spread,RAY.width*thin,(pad+size-cx)/size);
   gl.uniform1f(u.uClear,f.clear);gl.uniform1f(u.uSmall,lm>0?f.small/lm:0);gl.uniform1f(u.uGlow,lm>0?f.glow/lm:0);gl.uniform1f(u.uSweep,f.sweep);gl.uniform1f(u.uBack,state.back);gl.uniform1f(u.uRefr,f.box*.42);gl.uniform1f(u.uPx,1/dpr);gl.uniform1f(u.uBlur,1.2);
   gl.uniform1i(u.uWall,0);gl.uniform2f(u.uOrigin,ox,oy);gl.uniform2f(u.uWin,w,h);gl.uniform2f(u.uFit,fit[0],fit[1]);gl.uniform3fv(u.uMean,state.mean);
   gl.drawArrays(gl.TRIANGLES,0,3);
   glassCanvas.style.transform=`translate(${ox}px,${oy}px) scale(${1/q})`;glassCanvas.style.opacity=String(f.show);}
  // The veil and the light
  {const {gl,u}=light,cw=lightCanvas.width,ch=lightCanvas.height,wide=RAY.width*f.box*thin;
   gl.viewport(0,0,cw,ch);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   if(f.veil>.002||f.big>.002){gl.uniform2f(u.uRes,cw,ch);gl.uniform1f(u.uPx,w/cw);gl.uniform2f(u.uC,f.x,f.y);gl.uniform2f(u.uE,E[0],E[1]);gl.uniform2f(u.uX,X[0],X[1]);gl.uniform2f(u.uFan,mid,spread);gl.uniform2fv(u.uHull,new Float32Array(ring.slice(0,5).flat()));
    gl.uniform1f(u.uVeil,f.veil);gl.uniform1f(u.uBig,hit?f.big:0);gl.uniform1f(u.uHead,f.head);gl.uniform1f(u.uBurst,f.burst);gl.uniform1f(u.uFlash,f.flash);gl.uniform1f(u.uCross,f.sweep);gl.uniform1f(u.uW,wide);
    gl.uniform1f(u.uLen,Math.hypot(w-X[0],X[1])*.92+f.box*.4);gl.uniform1f(u.uBack,state.back);gl.uniform1f(u.uTop,state.origin.y>0?44:0);gl.uniform1f(u.uR,f.box*SPAN/2);gl.uniform1f(u.uSlope,RAY.slope);gl.uniform1f(u.uShow,f.show);
    gl.drawArrays(gl.TRIANGLES,0,3);}}
  return {E,X,W,ox,oy,dpr};}

 // -- The play
 let clock=0,last=null,rate=1,begun=false,target=null,hurry=false,flight=null,revealed=false,landedAt=null,gone=false,raf=0,slow=0,frames=0,lastDraw=null;
 function frameAt(now){if(gone)return;if(last===null)last=now;const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;clock+=dt*rate;frames++;
  if(!manual&&frames>4&&frames<40&&!flight){slow+=dt>.024?1:0;if(frames===39&&slow>20)quality=slow>30?.5:.7;}
  meltWall(.09);const t=clock,A=arrive(t);
  // A hurry runs the arrival fast up to the point where it may land.
  rate=hurry&&!flight&&t<TIME.ready?5:1;
  if(target&&!flight&&(t>=TIME.ready||hurry&&t>=TIME.hit+.25)){const from={x:start.x,y:start.y,box:start.box*A.grow,yaw:A.yaw};flight={at:t,from,dur:hurry?TIME.hurry:TIME.land,end:endYaw(A.yaw,hurry?0:.25),burst:A.burst};}
  let f;
  if(!flight)f={x:start.x,y:start.y,box:start.box*A.grow,yaw:A.yaw,show:A.show,clear:1,small:0,glow:A.cross>0?1:0,sweep:A.cross,veil:A.veil,big:1,head:A.head,burst:A.burst,flash:A.flash,dark:state.dark};
  else{const s=clamp((t-flight.at)/flight.dur),L=landing(s),to={x:target.x+target.size/2,y:target.y+target.size/2,box:target.size},at=path(flight.from,to,L.move),done=s>=1;
   f={...at,yaw:done?0:lerp(flight.from.yaw+TIME.drift*(t-flight.at),flight.end,L.turn),show:1,clear:done?0:L.clear,small:done?1:L.small,glow:L.big,sweep:1,veil:A.veil*L.veil,big:L.big,head:1,burst:Math.max(flight.burst,A.burst),flash:0,dark:!!target.dark,snap:s>.97};
   if(done){f.x=to.x;f.y=to.y;f.box=to.box;}
   if(!revealed&&s>=TIME.reveal){revealed=true;say('reveal',{ms:hurry?160:TIME.revealMs});}
   if(done&&landedAt===null){landedAt=t;lastDraw=draw(f);say('landed');return;}
   if(landedAt!==null){const k=clamp((t-landedAt-TIME.rest)/TIME.fade);layer.style.opacity=String(1-k);if(k>=1){finish();return;}}}
  lastDraw=draw(f);if(!begun){begun=true;say('playing');}}
 function finish(){if(gone)return;gone=true;cancelAnimationFrame(raf);layer.style.opacity='0';for(const x of [glass,light])x.gl.getExtension('WEBGL_lose_context')?.loseContext();say('gone');}
 function loop(now){raf=0;frameAt(now);if(!gone)raf=requestAnimationFrame(loop);}
 function land(value){if(!value||![value.x,value.y,value.size].every(Number.isFinite)||value.size<8)return;target={x:value.x,y:value.y,size:value.size,dark:!!value.dark};if(value.hurry)hurry=true;}
 const skip=()=>{if(landedAt!==null)return;if(!hurry){hurry=true;say('skip');}};
 root.addEventListener('pointerdown',skip);root.addEventListener('keydown',skip);root.addEventListener('resize',()=>{if(!flight)resize();});
 bridge?.on(m=>{if(!m||typeof m!=='object')return;
  if(m.type==='place'){state.origin={x:Number(m.origin?.x)||0,y:Number(m.origin?.y)||0};state.display=m.display&&m.display.w>0?{w:m.display.w,h:m.display.h}:null;if(!flight)resize();}
  else if(m.type==='wallpaper')setWallpaper(typeof m.url==='string'&&m.url.startsWith('data:image/')?m.url:'');
  else if(m.type==='backdrop'){const b=doc.getElementById('backdrop');if(b&&typeof m.url==='string'&&m.url.startsWith('data:image/')){b.src=m.url;b.hidden=false;}}
  else if(m.type==='play'){if(!raf&&!gone&&!manual)raf=requestAnimationFrame(loop);}
  else if(m.type==='land')land(m);else if(m.type==='hurry')skip();});
 resize();
 // For the preview recordings and the checks: the same play, one frame at a time on a clock the caller holds.
 root.__stage={TIME,on:fn=>hooks.push(fn),frame:seconds=>{frameAt(seconds*1000);return lastDraw;},land,skip,setWallpaper,resize,place:m=>{state.origin=m.origin||state.origin;state.display=m.display||null;resize();},
  state:()=>({clock,flight:!!flight,landed:landedAt!==null,gone,quality,back:state.back,start}),pixels:()=>{const gl=glass.gl,W=lastDraw.W,out=new Uint8Array(W*W*4);gl.readPixels(0,MAX-W,W,W,gl.RGBA,gl.UNSIGNED_BYTE,out);return {W,data:Array.from(out)};}};
 // The play starts when the window is on the screen (welcome-stage.cjs says so); without a bridge, at once.
 say('ready');if(!manual&&!bridge)raf=requestAnimationFrame(loop);
})(typeof window!=='undefined'?window:globalThis);
