"""Draws the "prism" wallpaper: p, R, i, s and m as leaning strokes that fill the screen. Only the right side of a letter is glass, a fine bright line
like the edge of Prism's sidebar, with a little light inside; its left side has almost the color of the ground. Strokes only touch, and p sits in the corner.
Usage: wall.py <width> <height> <out folder> [color ...]   (numpy, scipy, pillow); writes prism-<color>-light.png and -dark.png"""
import sys, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,map_coordinates
from PIL import Image
W,H=int(sys.argv[1]),int(sys.argv[2]); out=sys.argv[3]; only=sys.argv[4:]; SS=2
B=.197*10/11; SK=.186; TALL=1.2214; TOP=.5-TALL/2; X0=-SK*.5-(B-np.sqrt(B*B-(B+TOP)**2)); SHIFT=3.5; h2,w2=H*SS,W*SS
# units: the height of a 16:9 screen; taller pictures show more of the rows above and below
UNIT=W*9/16*SS; Y,X=np.mgrid[0:h2,0:w2].astype(np.float32); X=(X+.5)/UNIT; Y=(Y+.5-h2/2)/UNIT+.5; U=X-SK*(.5-Y)
FOLD=[]
def path(*pts,r=.5):                                                     # points in tube widths: column middles, distance from the top of the row
    pts=[np.array(p,float) for p in pts]; o=[]; prev=pts[0]; n=lambda a,b:max(2,int(np.linalg.norm(b-a)*220))
    for a,b,c in zip(pts,pts[1:],pts[2:]):
        u=(a-b)/np.linalg.norm(a-b); v=(c-b)/np.linalg.norm(c-b); s=b+u*r; e=b+v*r; k=b+(u+v)*r
        FOLD.append(k); o.append(np.linspace(prev,s,n(prev,s))); t=np.linspace(0,np.pi/2,170)[:,None]; o.append(k-v*r*np.cos(t)-u*r*np.sin(t)); prev=e
    o.append(np.linspace(prev,pts[-1],n(prev,pts[-1]))); return np.concatenate(o)
L=TALL/B; b=L-.5; t=.5; BOWL=4.1; RB=3.05; M=L/2+.25; PER=11
word=[path((.5,b),(.5,t),(1.5,t),(1.5,BOWL-.5),(.55,BOWL-.5)),             # p
 path((2.5,b),(2.5,t),(3.5,t),(3.5,RB-.5),(2.55,RB-.5)), path((2.55,RB+.5),(3.5,RB+.5),(3.5,b)),   # R: a closed bowl, and a leg that leaves the stem under it
 path((4.5,t),(4.5,b)),                                                    # i, without a dot
 path((6.5,M-1.0),(6.5,t),(5.5,t),(5.5,M),(6.5,M),(6.5,b),(5.5,b),(5.5,M+1.0)),   # s
 path((7.5,b),(7.5,t),(8.5,t),(8.5,b),(9.5,b),(9.5,t),(10.5,t),(10.5,b))]  # m
JOIN=((1,BOWL-1,1),(1,BOWL,-1),(3,RB-1,1),(3,RB+1,-1)); BARS=((0,BOWL-.5,0),(2,RB-.5,1),(2,RB+.5,-1)); EXTRA={(1.0,BOWL),(3.0,RB),(3.0,RB+1)}
pts=[];ids=[]
rows=range(-2,3); n=0; O=[]
for row in rows:
    for rep in range(-2,3):
        O.append((X0+(rep*PER-row*SHIFT)*B,TOP+row*TALL))
        for k,p in enumerate(word):
            q=p*B+[X0+(rep*PER-row*SHIFT)*B,TOP+row*TALL]; n+=1
            if q[:,0].max()<-.6 or q[:,0].min()>W/(W*9/16)+.6 or q[:,1].max()<Y[0,0]-.2 or q[:,1].min()>Y[-1,0]+.2: continue
            pts.append(q); ids.append(np.full(len(q),n*10+k))
P=np.concatenate(pts); I=np.concatenate(ids)
ends=np.cumsum([0]+[len(p) for p in pts]); END=np.zeros(len(P),bool); END[ends[:-1]]=END[ends[1:]-1]=True; ROUND=2.35   # stroke ends and the dot: a little squarer than a circle
tree=cKDTree(P); VX,VY,D=(np.empty_like(X) for _ in range(3)); ID=np.empty(X.shape,np.int32)
for i in range(0,h2,256):                                                # in strips, to stay light on memory
    z=np.s_[i:i+256]; d,k=tree.query(np.stack([U[z].ravel(),Y[z].ravel()],1),workers=-1); n_=U[z].shape
    VX[z]=((U[z].ravel()-P[k,0])/(B/2)).reshape(n_); VY[z]=((Y[z].ravel()-P[k,1])/(B/2)).reshape(n_); D[z]=np.where(END[k],(np.abs(VX[z].ravel())**ROUND+np.abs(VY[z].ravel())**ROUND)**(1/ROUND),d/(B/2)).reshape(n_); ID[z]=I[k].reshape(n_)
smooth=lambda v,a,b: (lambda q:q*q*(3-2*q))(np.clip((v-a)/(b-a),0,1))
for ox,oy in O:                                                          # p: the edge turns round where bowl and stem meet
    for kx,ky,up_ in JOIN:
        cy=oy+ky*B; cx=ox+kx*B+SK*(.5-cy); a,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (cy-.3*B,cy+.3*B)]; c,d_=[int(np.clip(v*UNIT,0,w2)) for v in (cx-.5*B,cx+.5*B)]; w=np.s_[a:b_,c:d_]
        if not X[w].size: continue
        p_=kx-(U[w]-ox)/B; q_=((Y[w]-oy)/B-ky)*up_; t_=np.maximum(np.hypot(p_,q_),1e-4); m=(p_>0)&(q_>0)&(t_<.25)
        D[w]=np.where(m,1-2*t_,D[w]); VX[w]=np.where(m,D[w]*p_/t_,VX[w]); VY[w]=np.where(m,-up_*D[w]*q_/t_,VY[w])
for ox,oy in O:                                                          # i turns in at the top and bottom exactly like s, and as high
    a,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (oy,oy+TALL)]
    if b_<=a: continue
    p_=(U[a:b_]-ox)/B-4; q_=(Y[a:b_]-oy)/B; v_=np.where(q_<1,q_-1,q_-(L-1)); m=(p_>0)&(p_<1)&((q_<1)|(q_>L-1)); t_=np.maximum(np.hypot(p_,v_),1e-4)
    D[a:b_]=np.where(m,np.abs(t_-.5)*2,D[a:b_]); VX[a:b_]=np.where(m,(t_-.5)*2*p_/t_,VX[a:b_]); VY[a:b_]=np.where(m,(t_-.5)*2*v_/t_,VY[a:b_])
on=D<1; small=lambda v: v.reshape((H,SS,W,SS)+v.shape[2:]).mean((1,3))
nx,ny=VX/np.maximum(D,1e-3),VY/np.maximum(D,1e-3); side=-(nx*.80+ny*.60)      # which way an edge faces; + is towards the light, up on the left
dep=np.where(on,1-D,0); u=UNIT/SS
flow=np.clip(.5+.30*np.sin(1.25*X+.9*Y-.6)+.12*np.sin(2.1*Y-1.3*X+1),0,1)       # one slow change of tone over the whole picture, the same on every letter
right=smooth(nx+.10*ny,.02,.92)*on; bend=np.clip(np.abs(ny)*1.6,0,1)            # only edges that face right; the light is strongest where they turn a corner
amt=right*(.62+.38*bend)
for ox,oy in O:                                                          # where a line begins inside a letter it fades in, like the light on Prism's own glass
    for fx,fy in {(round(float(x),3),round(float(y),3)) for x,y in FOLD}|EXTRA:
        cx,cy=ox+fx*B,oy+fy*B; mx=cx+SK*(.5-cy); a_,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (cy-.95*B,cy+.95*B)]; c_,d_=[int(np.clip(v*UNIT,0,w2)) for v in (mx-.95*B,mx+.95*B)]; w=np.s_[a_:b_,c_:d_]
        if X[w].size: amt[w]*=smooth(np.hypot(U[w]-cx,Y[w]-cy)/B,.02,.80)
SX,SY=VX.copy(),VY.copy(); calm=np.ones_like(X)                          # light inside a letter: the left side stays the color of the ground, the color deepens to the right
for ox,oy in O:
  a,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (oy,oy+TALL)]; q_=(U[a:b_]-ox)/B; m=(q_>4)&(q_<5); SX[a:b_]=np.where(m,(q_-4.5)*2,SX[a:b_]); SY[a:b_]=np.where(m,0,SY[a:b_])
  for kx,ky,to in BARS:                                                    # to: the side where two bars of R lie against each other
    cy=oy+ky*B; mx=ox+(kx+.5)*B+SK*(.5-cy); a_,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (cy-.6*B,cy+.6*B)]; c_,d_=[int(np.clip(v*UNIT,0,w2)) for v in (mx-.8*B,mx+.8*B)]; w=np.s_[a_:b_,c_:d_]
    if X[w].size:
        p_=(U[w]-ox)/B-kx; q_=(Y[w]-oy)/B; g=np.clip(np.where((q_-ky)*to>0,0,np.abs(q_-ky)*2),0,1)**2; m=(p_>0)&(p_<1)&(q_>ky-.5)&(q_<ky+.5); f=smooth((p_-.42-.5*g)/(.58-.5*g),0,1)
        SX[w]=np.where(m,(p_-.5)*2*(1-f),SX[w]); SY[w]=np.where(m,f*(q_-ky)*2,SY[w])
  for fx,fy in {(round(float(x),3),round(float(y),3)) for x,y in FOLD}|EXTRA:
        cx,cy=ox+fx*B,oy+fy*B; mx=cx+SK*(.5-cy); a_,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (cy-1.1*B,cy+1.1*B)]; c_,d_=[int(np.clip(v*UNIT,0,w2)) for v in (mx-1.1*B,mx+1.1*B)]; w=np.s_[a_:b_,c_:d_]
        if X[w].size: calm[w]=np.minimum(calm[w],smooth(np.hypot(U[w]-cx,Y[w]-cy)/B,0,1.0))
lx=SX+.15*SY*calm; e=lx-.55; deepen=np.exp(-(e/np.where(e<0,.72,1.5))**2)*smooth(lx,-.90,.35)*(.55+.45*smooth(calm,0,.7))*(1-smooth(np.abs(SY),.35,1)*(1-smooth(SX,.05,.65)))*on
near=1-smooth(dep,0,.40); deepen*=1-near*(1-smooth(calm,.0,.42))
rim=(1-smooth(dep,.020,.030))*amt; second=np.exp(-((dep-.075)/.012)**2)*amt     # a fine bright line, and its fainter reflection inside the glass
fill=np.exp(-dep/.20)*amt; pane=(1-smooth(dep,.066,.078))*amt
r_=small(rim); shade=(gaussian_filter(np.roll(r_,(int(.006*u),int(.010*u)),(0,1)),.012*u)*3.2+gaussian_filter(np.roll(r_,int(.03*u),1),.034*u)*3.4)
halo=(gaussian_filter(r_,.010*u)*1.6).repeat(SS,0).repeat(SS,1); shade=np.clip(shade,0,1).repeat(SS,0).repeat(SS,1)*(1-np.clip(right*1.5,0,1))
def oklch(c):
    c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); r,g,b_=c[...,0],c[...,1],c[...,2]
    l=np.cbrt(.4122214708*r+.5363325363*g+.0514459929*b_); m=np.cbrt(.2119034982*r+.6806995451*g+.1073969566*b_); n_=np.cbrt(.0883024619*r+.2817188376*g+.6299787005*b_)
    A=1.9779984951*l-2.4285922050*m+.4505937099*n_; Bb=.0259040371*l+.7827717662*m-.8086757660*n_
    return .2104542553*l+.7936177850*m-.0040720468*n_,np.hypot(A,Bb),np.degrees(np.arctan2(Bb,A))%360
def rgb(l_,c,h):
    h=np.radians(h); a_,b_=c*np.cos(h),c*np.sin(h)
    l=(l_+.3963377774*a_+.2158037573*b_)**3; m=(l_-.1055613458*a_-.0638541728*b_)**3; n_=(l_-.0894841775*a_-1.2914855480*b_)**3
    g=np.clip(np.stack([4.0767416621*l-3.3077115913*m+.2309699292*n_,-1.2684380046*l+2.6097574011*m-.3413193965*n_,-.0041960863*l-.7034186147*m+1.7076147010*n_],-1),0,1)
    return np.where(g<=.0031308,12.92*g,1.055*g**(1/2.4)-.055).astype(np.float32)
# Prism's own colors (src/theme-presets.js): hue, strength, lightness, how far the hue may wander
COLORS=dict(blue=(262,1,0,1),glacier=(236,.62,.02,1),matcha=(140,.70,.02,-1.2),dusk=(306,.85,0,1),clay=(50,.80,.02,-1),rose=(358,.85,.02,-1),graphite=(262,.12,0,.5),
 aurora=(215,.70,0,3),sunset=(34,1.0,.03,-1.4),paper=(82,.26,.06,-.5),honey=(80,.90,.04,-.8),midnight=(272,1.05,-.12,.8))
def linear(l_,c,h):
    h=np.radians(h); a_,b_=c*np.cos(h),c*np.sin(h); l=(l_+.3963377774*a_+.2158037573*b_)**3; m=(l_-.1055613458*a_-.0638541728*b_)**3; n_=(l_-.0894841775*a_-1.2914855480*b_)**3
    return np.stack([4.0767416621*l-3.3077115913*m+.2309699292*n_,-1.2684380046*l+2.6097574011*m-.3413193965*n_,-.0041960863*l-.7034186147*m+1.7076147010*n_],-1)
gl,gh=np.meshgrid(np.linspace(0,1,101),np.arange(0,363,3.),indexing='ij'); lo,up_=np.zeros_like(gl),np.full_like(gl,.4)
for _ in range(14):                                                      # the strongest color a screen can show, per lightness and hue
    mid=(lo+up_)/2; v=linear(gl,mid,gh); ok=(v.min(-1)>=0)&(v.max(-1)<=1); lo=np.where(ok,mid,lo); up_=np.where(ok,up_,mid)
MOST=gaussian_filter(lo,(1.2,1),mode='nearest')
def fit(l_,c,h):                                                         # comes close to that limit softly, so no contour shows
    h=np.broadcast_to(h,l_.shape); m=np.maximum(map_coordinates(MOST,[l_*100,(h%360)/3],output=np.float32,order=1,mode='nearest'),1e-4)*.97
    return rgb(l_,np.float32(c/(1+(c/m)**5)**.2),np.float32(h))
noise=np.random.default_rng(3).normal(0,.005,(H,W,1)).astype(np.float32); mix=lambda a,b,t: a+(b-a)*np.clip(t,0,1)[...,None]
for name in only or COLORS:
    hue,force,up,turn=COLORS[name]
    for dark in (False,True):
        h=np.float32(hue)+(flow-.85)*20*turn
        if dark: L,C=.235+.09*flow+up*.4,.10*force; hi=fit(np.full((1,1),.95),.035*force,hue)[0,0]; low=fit(np.full((1,1),.12),.07*force,hue)[0,0]
        else: L,C=.775+.075*flow+up*.5,.082*force; hi=fit(np.full((1,1),.99),.008*force,hue)[0,0]; low=fit(np.full((1,1),.45+up),.18*force,hue+3*turn)[0,0]
        L=np.float32(L); body=fit(L,C,h); tone=fit(np.full_like(L,.43+up*.4) if dark else np.float32(.585+.05*flow+up*.6),(.17 if dark else .165)*force,h+1*turn); body=mix(body,tone,deepen*(.78 if dark else .66)); v=mix(body,low,shade*(.50 if dark else .34))
        v=mix(v,hi,fill*(.26 if dark else .42)); v=mix(v,hi,pane*(.10 if dark else .16)); v=mix(v,hi,second*(.14 if dark else .28)); v=mix(v,hi,halo*(.10 if dark else .12)*on); v=mix(v,hi,rim*(.80 if dark else .97))
        img=small(v)+noise
        Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(f"{out}/prism-{name}-{'dark' if dark else 'light'}.png",compress_level=4)
