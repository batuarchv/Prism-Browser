// The live Prism logo (0.68): every Prism mark is a glass pyramid that can turn. The glass is ray traced in one small
// fragment shader as a single soft body with rounded edges (design/brand/logo-soft/soft-glass.md), and the light and its
// colours are part of the same picture, without a mesh, a library or extra textures.
// Memory and battery: all logos in a window share one WebGL context, made when the first one moves and released
// 12 s after the last one rests. At rest a logo is a still picture from the same shader (the <img>), so an idle window draws nothing.
// Reduce Motion, Low Power Mode (or a Mac running hot) and a missing WebGL leave the still image in place. Plain battery
// power does not: the logo kept resting whenever the Mac was unplugged, which looked like a flat picture (0.70).
(function(root){
 'use strict';
 // The logo's pyramid and camera (assets/prism-pyramid.json): base side 1 on z=0, z up; camera x right, y down, z forward.
 const HEIGHT=.86179,ROT=[[.970518,-.240343,-.018146],[-.040254,-.087399,-.99536],[.237642,.966745,-.094497]],MOVE=[-.014823,.347573,5.57576];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
 const k=Math.hypot(HEIGHT,.5),PLANES=[[HEIGHT/k,0,.5/k],[-HEIGHT/k,0,.5/k],[0,HEIGHT/k,.5/k],[0,-HEIGHT/k,.5/k],[0,0,-1]],OFF=[HEIGHT*.5/k,HEIGHT*.5/k,HEIGHT*.5/k,HEIGHT*.5/k,0];
 const spin=(v,a)=>{const c=Math.cos(a),s=Math.sin(a);return [v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]];};
 const project=v=>{const c=ROT.map((r,i)=>dot(r,v)+MOVE[i]);return [c[0]/c[2],c[1]/c[2]];};
 const REST=(()=>{const p=[[.5,.5,0],[.5,-.5,0],[-.5,.5,0],[-.5,-.5,0],[0,0,HEIGHT]].map(project),x=p.map(q=>q[0]),y=p.map(q=>q[1]);return {x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)};})();
 // Where the pyramid sits in the still images, as parts of the square image (measured on assets/prism-glass-*.png).
 const FRAMES={small:{x0:.018,x1:.975,yc:.508},large:{x0:.203,x1:.797,yc:.498}};
 // The light, in parts of the still image: a white ray rising through the body, and where the colours leave. The colours
 // sway with the turn and come back to the logo's own fan every quarter turn, like the still render at rest.
 const RAY={from:[-.02,.704],slope:-.31,width:.026},FAN={mid:-.40,spread:.215};
 const sway=yaw=>({mid:FAN.mid+.24*Math.sin(4*yaw),spread:FAN.spread*(1.12-.12*Math.cos(4*yaw))});
 // Corners of the turned pyramid on the image plane, and the outline points a ray (point + slope) crosses.
 function outline(yaw,place){const q=[[.5,.5,0],[.5,-.5,0],[-.5,-.5,0],[-.5,.5,0],[0,0,HEIGHT]].map(v=>place(project(spin(v,yaw))));
  q.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const half=list=>{const h=[];for(const p of list){while(h.length>1&&(h.at(-1)[0]-h.at(-2)[0])*(p[1]-h.at(-2)[1])-(h.at(-1)[1]-h.at(-2)[1])*(p[0]-h.at(-2)[0])<=0)h.pop();h.push(p);}h.pop();return h;};
  return [...half(q),...half([...q].reverse())];}
 function crossing(hull,from,slope){let lo=null,hi=null;hull.forEach((a,i)=>{const b=hull[(i+1)%hull.length],f=p=>p[1]-from[1]-slope*(p[0]-from[0]),x=f(a),y=f(b);if(x*y>0||x===y)return;const t=x/(x-y),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(!lo||p[0]<lo[0])lo=p;if(!hi||p[0]>hi[0])hi=p;});return lo&&hi?[lo,hi]:null;}

 const VERT='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
 // The glass is one soft piece: its body is the smooth maximum of the five planes, so every edge and corner is rounded and
 // the way out is rounder still. A real polished pyramid in soft light looks like that: wide calm gradients on the faces,
 // light only along the edges, no web of inner lines (see design/brand/logo-soft/soft-glass.md for the references).
 // The shader is kept in parts, so the first launch's stage (welcome-stage.js) can build its clear glass from the same body,
 // studio and light. Joined in this order they are the logo's shader, unchanged.
 const HEAD=`precision highp float;
 uniform vec2 uSize;uniform vec4 uView;uniform mat3 uCam;uniform vec3 uEye;uniform float uYaw,uDark,uLight,uInk;uniform vec4 uRay;uniform vec4 uFan;
 const float H=${HEIGHT.toFixed(5)},K=${k.toFixed(6)},O=${(HEIGHT*.5/k).toFixed(6)};
 vec3 turn(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}
 // Signed distance to the soft body (w) and its normal (xyz); r is how round it is. part = how much one face owns the point.
 vec4 body(vec3 p,float r,out float part){float z=.5/K*p.z-O;vec4 a=vec4(z+H/K*p.x,z-H/K*p.x,z+H/K*p.y,z-H/K*p.y);float e=-p.z,m=max(max(max(a.x,a.y),max(a.z,a.w)),e);
  vec4 w=exp((a-m)/r);float b=exp((e-m)/r),s=w.x+w.y+w.z+w.w+b;part=max(max(max(w.x,w.y),max(w.z,w.w)),b)/s;
  return vec4(vec3(H/K*(w.x-w.y),H/K*(w.z-w.w),.5/K*(w.x+w.y+w.z+w.w)-b)/s,m+r*log(s));}
 // Where a ray enters and leaves the sharp planes: the soft body lies inside them, so Newton steps from there are safe.
 vec2 planes(vec3 o,vec3 d,float grow){vec4 n=vec4(H*d.x,-H*d.x,H*d.y,-H*d.y)/K+.5/K*d.z,c=O+grow-(vec4(H*o.x,-H*o.x,H*o.y,-H*o.y)/K+.5/K*o.z),t=c/n;float a=-1e4,b=1e4;
  if(n.x<0.)a=max(a,t.x);else b=min(b,t.x);if(n.y<0.)a=max(a,t.y);else b=min(b,t.y);if(n.z<0.)a=max(a,t.z);else b=min(b,t.z);if(n.w<0.)a=max(a,t.w);else b=min(b,t.w);
  float f=-(o.z+grow)/d.z;if(d.z>0.)a=max(a,f);else b=min(b,f);return vec2(a,b);}
`;
 const room=name=>` // The studio: one very large soft light on the left, a quiet one on the right, a bright floor. Nothing in it has an edge.
 vec3 ${name}(vec3 d){d=turn(d,uYaw);float up=d.z*.5+.5;
  float a=smoothstep(.05,1.,dot(d,normalize(vec3(-.80,-.30,.45)))),b=smoothstep(.25,1.,dot(d,normalize(vec3(.85,-.25,.20)))),t=smoothstep(.3,1.,dot(d,normalize(vec3(.05,.65,.75))));
  vec3 day=mix(vec3(.93,.945,.965),vec3(.47,.535,.62),smoothstep(.30,.98,up))+vec3(.44,.42,.38)*a+vec3(.16,.16,.18)*b+t*.06;
  vec3 night=mix(vec3(.24,.275,.355),vec3(.035,.045,.075),smoothstep(.22,.92,up))+vec3(.82,.90,1.)*a*a+vec3(.34,.38,.56)*b*b+t*vec3(.08,.10,.14);
  return mix(day,night,uDark);}
`;
 const CORE=` vec3 bend(vec3 d,vec3 n,float ior){float c=dot(d,n),q=max(1.-ior*ior*(1.-c*c),0.);return normalize(ior*(d-n*c)+n*sqrt(q));}
 vec4 leave(vec3 p,vec3 d,float r,out vec3 at){float t=planes(p,d,0.).y,x;for(int i=0;i<4;i++){vec4 f=body(p+d*t,.0125,x);t-=f.w/max(dot(f.xyz,d),.08);}t=max(t,0.);at=p+d*t;return vec4(normalize(body(at,min(r,.11*(1.-at.z/H)+.014),x).xyz),t);}
 vec3 inside(vec3 p,vec3 d){vec3 at;vec4 e=leave(p,d,.10,at);vec3 n=e.xyz;float c=dot(d,n),sin2=2.16*(1.-c*c);
  vec3 out1=vec3(room(bend(d,n,1.44)).r,room(bend(d,n,1.47)).g,room(bend(d,n,1.515)).b);
  // Past the critical angle the light stays inside for one more soft pass; the change is a gradient, not a line.
  float keep=mix(.05,1.,smoothstep(.55,1.45,sin2));vec3 r=reflect(d,n),a2;vec4 g=leave(at-n*.02,r,.2,a2);vec3 out2=room(normalize(mix(r,bend(r,g.xyz,1.47),.55)));
  return mix(out1,out2,keep)*exp(-(e.w+g.w*keep)*mix(vec3(.12,.065,.035),vec3(.14,.07,.02),uDark));}
 vec4 shade(vec2 q){vec3 d=normalize(uCam*vec3(q,1.)),o=uEye;vec2 s=planes(o,d,2./uView.x*5.5);if(s.x>s.y)return vec4(0.);float px=5.5/uView.x,r=max(.0125,px*.8*uView.w),t=s.x,x;vec4 f;
  // Newton closes in from outside; a ray that misses jumps past its nearest point, which then lies between two tangents.
  vec3 lo=vec3(0.),hi=vec3(0.);for(int i=0;i<10;i++){f=body(o+d*t,r,x);float v=dot(f.xyz,d);if(v<0.)lo=vec3(t,f.w,v);else hi=vec3(t,f.w,v);if(i==9||f.w<px*.02)break;
   if(hi.z>0.){float m=(hi.y-lo.y+lo.z*lo.x-hi.z*hi.x)/(lo.z-hi.z);if(abs(m-t)<px*.02)break;t=m;}else t-=f.w/min(v,-1e-4);}
  float hit=1.-smoothstep(px*.15,px*.85,f.w);if(hit<=0.)return vec4(0.);
  vec3 p=o+d*t,n=normalize(f.xyz);float face=max(dot(-d,n),0.),F=.04+.96*pow(1.-face,5.),y=clamp(p.z/H,0.,1.);
  vec3 c=inside(p-n*.004,refract(d,n,.68));
  vec3 up=turn(n,uYaw);float lit=dot(up,normalize(vec3(-.62,-.52,.58)));
  c*=mix(vec3(.93+.13*lit),vec3(.88+.42*lit)*mix(1.12,.42,smoothstep(.05,.95,y)),uDark);
  c=mix(c,room(reflect(d,n)),clamp(F*1.15,0.,1.));
  // The rounded edges collect the big light, as polished bevels do.
  float rim=smoothstep(.10,.62,1.-x);c+=rim*(.18+.55*smoothstep(-.35,.8,lit))*mix(vec3(.62),vec3(.50,.58,.72),uDark);
  // In bright rooms the outline needs a breath of tone, or white glass would melt into a white page.
  c*=1.-(1.-uDark)*.30*smoothstep(.55,.0,face)*vec3(1.,.72,.45);
  return vec4(clamp(c,0.,1.)*hit,hit);}
`;
 const HUE=` // Colour across the spectrum, 0 (red) to 1 (violet): each colour melts into the next, so there are no bands.
 vec3 hue(float t){t*=6.;vec3 c=mix(vec3(1.,.27,.33),vec3(1.,.52,.22),smoothstep(0.,1.2,t));c=mix(c,vec3(1.,.80,.30),smoothstep(1.,2.2,t));c=mix(c,vec3(.45,.86,.52),smoothstep(2.,3.3,t));
  c=mix(c,vec3(.22,.74,.95),smoothstep(3.,4.1,t));c=mix(c,vec3(.33,.47,1.),smoothstep(4.,5.,t));return mix(c,vec3(.62,.36,.98),smoothstep(4.9,6.,t));}
`;
 const BEAM=` // The light, in parts of the image, gone before the image's edge. A soft white beam (no hard side anywhere) reaches the glass, widens and starts to part
 // into colours inside it, and leaves as one smooth fan that thins out into the air.
 vec4 beam(vec2 p,float glassy){vec2 E=uRay.xy,X=uRay.zw,ax=normalize(X-E),nx=vec2(-ax.y,ax.x);float L=length(X-E),u=dot(p-E,ax),v=dot(p-E,nx),w=uFan.z,w1=w*1.9;
  float before=smoothstep(-.50,-.02,u),into=smoothstep(-.03,.05,u);
  float k=clamp(u/L,0.,1.),wi=mix(w,w1,k*k);
  // Past the exit: polar around a point behind it, so the fan starts exactly as wide as the beam inside.
  vec2 dir=vec2(cos(uFan.x),sin(uFan.x));float back=w1/tan(uFan.y);vec2 q=p-(X-dir*back);float r=length(q),an=atan(dir.x*q.y-dir.y*q.x,dot(q,dir)),go=smoothstep(-.05,.05,dot(p-X,dir));
  float s=mix(v/wi,an/uFan.y,go),far=max(r-back,0.);
  float side=exp(-s*s*mix(1.35,.95,go)),split=mix(.62*smoothstep(.15,1.,k),1.,go),fall=mix(1.,exp(-far*far*mix(4.6,3.6,uDark)),go);
  vec3 white=mix(vec3(.80,.88,.98),vec3(1.),uDark*(1.-.0)),col=mix(mix(white,vec3(1.),glassy),hue(clamp(s*.44+.5,0.,1.)),split);
  float a=side*fall*mix(before*mix(.78,.80,into),1.,go);a*=mix(1.,mix(.55,.72,uDark),glassy);
  a*=smoothstep(0.,.20,uFan.w-p.x)*smoothstep(0.,.16,p.x-uFan.w+1.);
  return vec4(col,1.)*clamp(a*mix(1.,1.3,uDark*go),0.,1.)*uLight;}
`;
 const MAIN=` void main(){vec4 s=vec4(0.);vec2 g=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y);
  for(int i=0;i<4;i++){vec2 j=i==0?vec2(-.125,-.375):i==1?vec2(.375,-.125):i==2?vec2(-.375,.125):vec2(.125,.375);s+=shade((g+j-uView.yz)/uView.x);}s*=.25;
  if(uLight>.003){vec2 p=(g-uView.yz)/uInk;vec4 b=beam(p,s.a);vec3 own=s.rgb/max(s.a,.004);
   // Light adds to the glass; outside it is laid over the page.
   vec3 lit=1.-(1.-own)*(1.-b.rgb*mix(.85,.92,uDark));lit=mix(lit,mix(own,b.rgb/max(b.a,.001),b.a*.42),1.-uDark);
   // A little of the spectrum glows in the glass around the way out.
   float near=exp(-pow(length(p-uRay.zw)/.13,2.))*uLight;lit+=near*mix(vec3(.05,.03,.02),vec3(.20,.15,.17),uDark);
   s=vec4(min(lit,1.)*s.a,s.a)+b*(1.-s.a);}
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;s.rgb=clamp(s.rgb+n*s.a/255.,0.,s.a);gl_FragColor=s;}`;
 const FRAG=HEAD+room('room')+CORE+HUE+BEAM+MAIN;

 // ---- The shared context
 // Never drawn by the processor: without a graphics chip the still picture stays (soft is for tests).
 // Building the shader takes a graphics chip up to a second the first time, and a page that asks how it went stands still
 // until it is done. So begin() only hands the work over, and warm() asks when it is ready; whoever can't wait still can.
 const glass={soft:false,canvas:null,gl:null,u:null,timer:0,failed:false,made:null,warming:null,held:false};
 function begin(){if(glass.made)return glass.made;const c=document.createElement('canvas'),gl=c.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:!glass.soft});
  const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s;};
  if(!gl){glass.failed=true;return null;}const p=gl.createProgram(),v=make(gl.VERTEX_SHADER,VERT),f=make(gl.FRAGMENT_SHADER,FRAG);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
  return glass.made={c,gl,p,f,many:gl.getExtension('KHR_parallel_shader_compile')};}
 function context(){clearTimeout(glass.timer);if(glass.gl||glass.failed)return glass.gl;const made=begin();if(!made)return null;const {c,gl,p,f}=made;glass.made=null;if(gl.isContextLost())return null;
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.error('Prism logo:',gl.getShaderInfoLog(f)||gl.getProgramInfoLog(p));glass.failed=true;gl.getExtension('WEBGL_lose_context')?.loseContext();return null;}
  gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(p,0,'a');gl.vertexAttribPointer(gl.getAttribLocation(p,'a'),2,gl.FLOAT,false,0,0);
  glass.canvas=c;glass.gl=gl;glass.u=Object.fromEntries(['uSize','uView','uCam','uEye','uYaw','uDark','uLight','uInk','uRay','uFan'].map(n=>[n,gl.getUniformLocation(p,n)]));c.addEventListener('webglcontextlost',()=>{if(glass.gl===gl){glass.gl=null;glass.canvas=null;}});return gl;}
 function release(){glass.gl?.getExtension('WEBGL_lose_context')?.loseContext();if(glass.canvas)glass.canvas.width=glass.canvas.height=1;glass.gl=glass.canvas=null;}
 const ready=()=>!!glass.gl||glass.failed;
 // Resolves to whether the live glass can be drawn, without ever making the page wait. The first picture is slow as well
 // (the chip finishes its own preparation then), so one of a few pixels is drawn here.
 function warm(){if(ready()){restLater();return Promise.resolve(!glass.failed);}
  if(glass.warming)return glass.warming;const all=glass.warming=new Promise(done=>{const made=begin(),from=performance.now(),end=ok=>{restLater();done(ok);};if(!made){end(false);return;}
   const look=()=>{if(ready()){end(!glass.failed);return;}if(glass.made!==made){end(false);return;}const spent=performance.now()-from;
    if(made.many?!made.gl.getProgramParameter(made.p,made.many.COMPLETION_STATUS_KHR)&&spent<8000:spent<400){setTimeout(look,24);return;}
    end(!!context()&&paint(api.view(16,'small',1),0,0,0));};setTimeout(look,24);});
  all.then(()=>{glass.warming=null;});return all;}
 // Setup ends with the glass flying (setup-handoff.js): until then it is kept, however long the pages before it take.
 function hold(on){glass.held=!!on;if(on)clearTimeout(glass.timer);else restLater();}
 function restLater(){clearTimeout(glass.timer);if(glass.gl&&!glass.held)glass.timer=setTimeout(()=>{if(![...logos].some(l=>l.moving))release();},12000);}

 const doc=()=>document.documentElement;
 const still=()=>{const d=doc().dataset;return d.motion==='reduced'||d.power==='saving'||d.logo==='still'||matchMedia('(prefers-reduced-motion: reduce)').matches;};
 const logos=new Set();
 const PAD=.34;

 // Camera in the glass's own space: tilt (nod toward the pointer) about the screen's x axis, then the turn. eye is where it
 // stands, cols the image's right, down and forward (the shader's uCam).
 function camera(yaw,tilt){
  const ct=Math.cos(tilt),st=Math.sin(tilt),mid=[0,0,HEIGHT*.4],nod=v=>{const m=ROT[0],a=norm([-ROT[2][0],-ROT[2][1],0]);void m;const r=add(v,mid,-1),x=norm([a[1],-a[0],0]),c=[x[1]*r[2],-x[0]*r[2],x[0]*r[1]-x[1]*r[0]],dd=dot(x,r)*(1-ct);return add([r[0]*ct+c[0]*st+x[0]*dd,r[1]*ct+c[1]*st+x[1]*dd,r[2]*ct+c[2]*st],mid);};
  const eye0=[0,1,2].map(i=>-(ROT[0][i]*MOVE[0]+ROT[1][i]*MOVE[1]+ROT[2][i]*MOVE[2])),toGlass=v=>spin(v,-yaw),eye=toGlass(nod(eye0));
  const cols=[0,1,2].map(r=>{const w=[ROT[r][0],ROT[r][1],ROT[r][2]],n=add(nod(add(eye0,w)),nod(eye0),-1);return toGlass(n);});
  return {eye,cols};}
 // Draws one pose into a 2D canvas that is laid over the image box (with room around it for the turning corners).
 function paint(view,yaw,tilt,light){const gl=context();if(!gl)return false;const {canvas,box,frame,dpr}=view,W=canvas.width,H=canvas.height;
  if(glass.canvas.width<W||glass.canvas.height<H){glass.canvas.width=Math.max(glass.canvas.width,W);glass.canvas.height=Math.max(glass.canvas.height,H);}
  const f=FRAMES[frame],size=box*dpr,scale=(f.x1-f.x0)*size/(REST.x1-REST.x0),pad=(W-size)/2,cx=pad+f.x0*size-REST.x0*scale,cy=pad+f.yc*size-(REST.y0+REST.y1)/2*scale;
  const dark=doc().dataset.theme==='dark',u=glass.u,GH=glass.canvas.height;
  const {eye,cols}=camera(yaw,tilt);
  gl.viewport(0,0,glass.canvas.width,GH);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,GH-H,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(u.uSize,W,GH);gl.uniform4f(u.uView,scale,cx,cy,view.sample||1);gl.uniformMatrix3fv(u.uCam,false,new Float32Array(cols.flat()));gl.uniform3fv(u.uEye,eye);gl.uniform1f(u.uYaw,yaw);gl.uniform1f(u.uDark,(view.dark??(dark&&frame==='large'))?1:0);
  // The light is part of the same picture: where the ray meets the outline, in parts of the image around the glass.
  const place=p=>[p[0]*scale/size,p[1]*scale/size],from=[RAY.from[0]+(pad-cx)/size,RAY.from[1]+(pad-cy)/size],hit=light>.003?crossing(outline(yaw,place),from,RAY.slope):null,{mid:way,spread}=sway(yaw);
  gl.uniform1f(u.uLight,hit?light:0);gl.uniform1f(u.uInk,size);if(hit)gl.uniform4f(u.uRay,...hit[0],...hit[1]);gl.uniform4f(u.uFan,way,spread,RAY.width,(pad+size-cx)/size);
  gl.drawArrays(gl.TRIANGLES,0,3);
  const g=view.ctx;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.drawImage(glass.canvas,0,0,W,H,0,0,W,H);
  return true;}

 // One loop for every moving logo.
 let raf=0,last=0;
 function tick(now){raf=0;const dt=Math.min(.04,(now-last)/1000||.016);last=now;let busy=false;for(const l of logos)if(l.moving){l.step(dt,now);busy=busy||l.moving;}if(busy)raf=requestAnimationFrame(tick);else restLater();}
 const wake=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(tick);}};

 // Lays the live glass over an <img>. Options: frame 'small' (pyramid alone) or 'large' (with the light), light (the beam
 // is on), drag (spin it by hand, a click switches the light), hover (an element whose pointer it leans toward), intro.
 function attach(img,{frame='small',light=false,drag=false,hover=null,intro=false}={}){
  if(!img||img.dataset.live)return null;img.dataset.live='rest';
  const host=img.parentElement;if(host&&getComputedStyle(host).position==='static')host.style.position='relative';
  let view=null,yaw=0,vel=0,home=0,tilt=0,tiltTo=0,lean=0,leanTo=0,on=light,glow=light?1:0,held=null,follow=null,done=false,hoverOn=false,calm=0;
  function open(){if(view)return true;const w=img.offsetWidth,h=img.offsetHeight,box=frame==='large'?Math.max(w,h):Math.min(w,h);if(!box||!img.offsetParent&&getComputedStyle(img).position!=='fixed')return false;
   const canvas=document.createElement('canvas'),dpr=Math.min(2,devicePixelRatio||1),css=box*(1+PAD*2);canvas.className='prism-live';canvas.setAttribute('aria-hidden','true');canvas.width=canvas.height=Math.round(css*dpr);
   canvas.style.cssText=`position:absolute;pointer-events:none;width:${css}px;height:${css}px;left:${img.offsetLeft+w/2-css/2}px;top:${img.offsetTop+h/2-css/2}px;opacity:0;z-index:2`;
   view={canvas,ctx:canvas.getContext('2d'),box,frame,dpr};if(!paint(view,yaw,tilt,glow)){view=null;return false;}img.after(canvas);img.dataset.live='moving';void canvas.offsetWidth;canvas.style.opacity='1';return true;}
  function shut(){if(!view)return;const c=view.canvas;view=null;img.dataset.live='rest';c.style.opacity='0';setTimeout(()=>c.remove(),200);}
  // The first time the glass has to be made ready; the page goes on meanwhile and the logo joins when it is.
  let asked=false;const go=()=>{if(done||still())return false;if(!ready()){if(!asked){asked=true;warm().then(ok=>{asked=false;if(ok)go();});}return true;}if(!open())return false;ctl.moving=true;calm=0;wake();return true;};
  const ctl={moving:false,img,
   step(dt){if(!img.isConnected){ctl.destroy();return;}if(document.visibilityState!=='visible'||!img.offsetParent){ctl.moving=false;shut();return;}
    // Springs in small steps, so a slow frame cannot make them jump.
    for(let i=0;i<2;i++){const h=dt/2,to=follow!==null?home+follow:home+leanTo;
     if(held)vel*=Math.pow(.02,h);else vel+=((to-yaw)*(follow!==null?160:held===null&&Math.abs(to-yaw)>1.2?26:46)-vel*(follow!==null?22:7.4))*h;yaw+=vel*h;
     tilt+=(tiltTo-tilt)*Math.min(1,h*9);glow+=((on?1:0)-glow)*Math.min(1,h*8);}
    paint(view,yaw,tilt,glow);
    const quiet=!held&&follow===null&&Math.abs(yaw-home-leanTo)<.0015&&Math.abs(vel)<.004&&Math.abs(tilt-tiltTo)<.002&&Math.abs(glow-(on?1:0))<.01;
    if(!quiet){calm=0;return;}if(hoverOn||on!==light){if(++calm>2)ctl.moving=false;return;}
    yaw=home=0;vel=0;ctl.moving=false;shut();},
   // The pyramid looks the same every quarter turn, so any number of quarters comes back to the logo's pose.
   turn(dir=1,quarters=1){follow=null;home+=(dir>0?1:-1)*quarters*Math.PI/2;if(go())return true;home=yaw=0;return false;},
   // Follows a finger: part of a quarter turn (−1…1); null lets go.
   follow(part){if(part===null){follow=null;if(ctl.moving)wake();return;}follow=part*Math.PI/2;go();},
   light(next=!on){on=!!next;if(!go())glow=on?1:0;},
   lean(x,y){leanTo=x;tiltTo=y;go();},
   destroy(){done=true;ctl.moving=false;logos.delete(ctl);shut();delete img.dataset.live;off.forEach(f=>f());},
   stats:()=>({yaw,home,moving:ctl.moving,live:!!view,light:on,glow})};
  const off=[],listen=(el,type,fn,opt)=>{el.addEventListener(type,fn,opt);off.push(()=>el.removeEventListener(type,fn,opt));};
  const area=hover||img.parentElement;
  if(area){listen(area,'pointerenter',e=>{if(e.pointerType==='touch')return;hoverOn=true;});
   listen(area,'pointermove',e=>{if(!hoverOn||held)return;const r=img.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/Math.max(120,r.width*1.6),y=(e.clientY-r.top-r.height/2)/Math.max(120,r.height*1.6);ctl.lean(Math.max(-1,Math.min(1,x))*.5,Math.max(-1,Math.min(1,y))*.16);},{passive:true});
   listen(area,'pointerleave',()=>{hoverOn=false;leanTo=tiltTo=0;if(view){ctl.moving=true;calm=0;wake();}});}
  if(drag){img.style.pointerEvents='auto';img.draggable=false;img.classList.add('prism-spin');
   listen(img,'pointerdown',e=>{if(e.button!==0)return;e.preventDefault();img.setPointerCapture(e.pointerId);held={x:e.clientX,moved:0,at:performance.now(),v:0};go();});
   listen(img,'pointermove',e=>{if(!held)return;const now=performance.now(),dx=e.clientX-held.x,turn=dx/(img.offsetWidth||100)*Math.PI;held.moved+=Math.abs(dx);held.v=turn/Math.max(.008,(now-held.at)/1000);held.x=e.clientX;held.at=now;yaw+=turn;vel=0;go();});
   const up=()=>{if(!held)return;const h=held;held=null;if(h.moved<4)ctl.light();else{vel=performance.now()-h.at<80?Math.max(-16,Math.min(16,h.v)):0;home=Math.round((yaw+vel*.18)/(Math.PI/2))*Math.PI/2;}leanTo=0;go();};
   listen(img,'pointerup',up);listen(img,'pointercancel',up);}
  logos.add(ctl);if(intro){yaw=-Math.PI*.75;vel=1;requestAnimationFrame(()=>{if(!go()){yaw=vel=0;}});}
  return ctl;}

 const api={attach,logos,shared:glass,release,paint,still,ready,warm,hold,rest:restLater,glsl:{VERT,HEAD,room,CORE,HUE,BEAM,MAIN},geo:{HEIGHT,REST,FRAMES,RAY,FAN,PAD,outline,crossing,sway,camera},view:(size,frame,dpr=1)=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.round(size*(1+PAD*2)*dpr);return {canvas,ctx:canvas.getContext('2d'),box:size,frame,dpr};}};
 if(typeof module!=='undefined'&&module.exports)module.exports={project,spin,outline,crossing,sway,REST,RAY,FAN};else root.PrismLive=api;
})(typeof window!=='undefined'?window:globalThis);
