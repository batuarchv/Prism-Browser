"""Draws the "prism" wallpaper. One tube of glass, one width, leaning; it bends through p, r, i, s and m, and the words fill the screen
row by row. Tubes only touch; the ground behind them is a sheet of the same glass that softly mirrors them.
Usage: wall.py <width> <height> <out folder> [color ...]   (numpy, scipy, pillow); writes prism-<color>-light.png and -dark.png"""
import sys, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,map_coordinates
from PIL import Image
W,H=int(sys.argv[1]),int(sys.argv[2]); out=sys.argv[3]; only=sys.argv[4:]; SS=2
B=.197; SK=.186; TALL=6.2*B; X0=-.04; TOP=.5-TALL/2; SHIFT=3.5; h2,w2=H*SS,W*SS
# units: the height of a 16:9 screen; taller pictures show more of the rows above and below
UNIT=W*9/16*SS; Y,X=np.mgrid[0:h2,0:w2].astype(np.float32); X=(X+.5)/UNIT; Y=(Y+.5-h2/2)/UNIT+.5; U=X-SK*(.5-Y)
FOLD=[]
def path(*pts,r=.5):                                                     # points in tube widths: column middles, distance from the top of the row
    pts=[np.array(p,float) for p in pts]; o=[]; prev=pts[0]; n=lambda a,b:max(2,int(np.linalg.norm(b-a)*220))
    for a,b,c in zip(pts,pts[1:],pts[2:]):
        u=(a-b)/np.linalg.norm(a-b); v=(c-b)/np.linalg.norm(c-b); s=b+u*r; e=b+v*r; k=b+(u+v)*r
        FOLD.append(k); o.append(np.linspace(prev,s,n(prev,s))); t=np.linspace(0,np.pi/2,170)[:,None]; o.append(k-v*r*np.cos(t)-u*r*np.sin(t)); prev=e
    o.append(np.linspace(prev,pts[-1],n(prev,pts[-1]))); return np.concatenate(o)
L=TALL/B; b=L-.5; t=.5; BOWL=3.75; M=L/2
word=[path((.5,b),(.5,t),(1.5,t),(1.5,BOWL-.5),(1.0,BOWL-.5)),             # p
 path((2.5,b),(2.5,t),(3.5,t),(3.5,1.55)),                                 # r
 path((3.5,2.56),(3.5,2.58)), path((3.5,3.58),(3.5,b)),                   # i
 path((5.5,M-1.0),(5.5,t),(4.5,t),(4.5,M),(5.5,M),(5.5,b),(4.5,b),(4.5,M+1.0)),   # s
 path((6.5,b),(6.5,t),(7.5,t),(7.5,b),(8.5,b),(8.5,t),(9.5,t),(9.5,b))]   # m
pts=[];ids=[]
rows=range(-2,3); n=0; O=[]
for row in rows:
    for rep in range(-2,3):
        O.append((X0+(rep*10-row*SHIFT)*B,TOP+row*TALL))
        for k,p in enumerate(word):
            q=p*B+[X0+(rep*10-row*SHIFT)*B,TOP+row*TALL]; n+=1
            if q[:,0].max()<-.6 or q[:,0].min()>W/(W*9/16)+.6 or q[:,1].max()<Y[0,0]-.2 or q[:,1].min()>Y[-1,0]+.2: continue
            pts.append(q); ids.append(np.full(len(q),n*10+k))
P=np.concatenate(pts); I=np.concatenate(ids)
tree=cKDTree(P); VX,VY,D=(np.empty_like(X) for _ in range(3)); ID=np.empty(X.shape,np.int32)
for i in range(0,h2,256):                                                # in strips, to stay light on memory
    z=np.s_[i:i+256]; d,k=tree.query(np.stack([U[z].ravel(),Y[z].ravel()],1),workers=-1); n_=U[z].shape
    VX[z]=((U[z].ravel()-P[k,0])/(B/2)).reshape(n_); VY[z]=((Y[z].ravel()-P[k,1])/(B/2)).reshape(n_); D[z]=(d/(B/2)).reshape(n_); ID[z]=I[k].reshape(n_)
smooth=lambda v,a,b: (lambda q:q*q*(3-2*q))(np.clip((v-a)/(b-a),0,1))
def cut(cx0,cx1,cy0,cy1):                                                # the part of the picture around one letter
    a,b_=[int(np.clip((v-.5)*UNIT+h2/2,0,h2)) for v in (cy0,cy1)]; c,d_=[int(np.clip(v*UNIT,0,w2)) for v in (cx0,cx1)]; return np.s_[a:b_,c:d_]
for ox,oy in O:
    w=cut(ox-.3,ox+.5,oy+(BOWL-1.2)*B,oy+(BOWL+.2)*B)                    # p: its bowl runs softly into the stem
    if X[w].size:
        lx=(U[w]-ox)/B; ly=(Y[w]-oy)/B; m=(lx>0)&(lx<1); g=np.clip(np.abs(ly-BOWL+.5)*2,0,1)**2; f=smooth((lx-.42-.5*g)/(.58-.5*g),0,1)*((ly>BOWL-1)&(ly<BOWL))
        VX[w]=np.where(m,(lx-.5)*2*(1-f),VX[w]); VY[w]=np.where(m,f*(ly-BOWL+.5)*2,VY[w]); D[w]=np.where(m,np.hypot(VX[w],VY[w]),D[w])
    cy=oy+2.57*B; cx=ox+3.5*B+SK*(.5-cy); w=cut(cx-.6*B,cx+.6*B,cy-.6*B,cy+.6*B)   # i: a round dot
    if X[w].size:
        x_=(X[w]-cx)/(.5*B); y_=(Y[w]-cy)/(.5*B); d_=np.hypot(x_,y_); m=(ID[w]%10==2)|(d_<1)
        VX[w]=np.where(m,x_,VX[w]); VY[w]=np.where(m,y_,VY[w]); D[w]=np.where(m,d_,D[w])
on=D<1; a=np.minimum(D,1)
# color of the tube: light falls from the left, a deep core sits right of the middle and wanders slowly along the tube
key=ID%997; ph=(key*2.399)%6.283
n1=np.sin(2.6*Y+1.1*X+ph); n2=np.sin(3.3*Y-1.7*X+1.7*ph+1); n3=np.sin(1.9*X+2.2*Y+.6*ph+2)
core=.62+.42*n1; deep=.80+.20*n2
lx=VX+.18*VY; e=lx-core
shade=np.exp(-(e/np.where(e<0,.95,.55))**2)*deep; shade+=.30*smooth(VY,.45,1.05)*(1-shade)
t=1-shade; t=np.clip(t-.10*np.clip(VY,-1,0)**2*0,0,1)
SKY=[(66,128,214),(94,153,223),(118,173,238),(150,194,255),(186,211,255)]; COB=[(62,92,200),(84,126,219),(124,158,234),(162,188,252),(190,204,250)]
ramp=lambda c: np.stack([np.interp(t,[0,.25,.5,.75,1],[v[k] for v in c]) for k in range(3)],-1).astype(np.float32)/255
mix=smooth(n3,-.7,.8)[...,None]; base=ramp(SKY)*(1-mix)+ramp(COB)*mix; GROUND=np.array([203,218,236],np.float32)/255
# glass
calm=np.ones_like(X)                                                     # where the tube folds on itself its edge light fades out
for ox,oy in O:
    for fx,fy in {(round(float(x),3),round(float(y),3)) for x,y in FOLD}:
        cx,cy=ox+fx*B,oy+fy*B; w=cut(cx-B+SK*(.5-cy),cx+B+SK*(.5-cy),cy-B,cy+B)
        if X[w].size: calm[w]=np.minimum(calm[w],smooth(np.hypot(U[w]-cx,Y[w]-cy)/B,.03,.75))
side=-(VX*.80+VY*.60)                                                    # + faces the light
clear=.24*smooth(a,.45,1.0)                                              # at its edge the tube is clear: the ground comes through
shadow=.15*calm*np.exp(-((a-.90)/.05)**2)*np.clip(-side,0,1)
light=calm*(.24*np.exp(-((a-.80)/.055)**2)*np.clip(-side,0,1)**1.5+smooth(a,.925,.985)*(.16+.50*np.clip(side,0,1)**1.5))
light+=.34*np.exp(-((side-.62)/.06)**2)*(1-smooth(np.abs(VX*.6-VY*.8),0,.75))*calm
small=lambda v: v.reshape((H,SS,W,SS)+v.shape[2:]).mean((1,3))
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
l0,c0,h0=oklch(base); g0=[float(v) for v in oklch(GROUND)]
l0,c0,h0=[np.float32(v) for v in (l0,c0,h0)]; del base,mix,shade,core,deep,n1,n2,n3,lx,e,ph,key,ID,t
noise=np.random.default_rng(3).normal(0,.006,(H,W,1)).astype(np.float32); hit=on[...,None]
# the ground, at picture size: every point looks at the tube next to it, mirrored at that tube's edge
half=lambda v: v.reshape(H,SS,W,SS).mean((1,3)); u=UNIT/SS
sD,sVX,sVY,sX,sY=map(half,(D,VX,VY,X,Y)); far=np.maximum(sD-1,0); nx,ny=sVX/np.maximum(sD,1e-3),sVY/np.maximum(sD,1e-3)
dy=-far*B*ny*.9; dx=-far*B*nx*.9-SK*dy; yy,xx=np.mgrid[0:H,0:W]; at=[yy+dy*u,xx+dx*u]
open_=(sD>1).astype(np.float32); face=-(nx*.80+ny*.60)                   # + where a tube's lit side looks at the ground
sheen=np.exp(-((((sX*.9+sY*.55)*1.55)%1-.5)/.17)**2)*.6+np.exp(-((((sX*.9+sY*.55)*1.55)%1-.80)/.035)**2)*.4   # broad window light lying on the sheet
cover=gaussian_filter((sD<1).astype(np.float32),.05*u); lee=gaussian_filter(np.roll((sD<1).astype(np.float32),(int(.030*u),int(.022*u)),(0,1)),.022*u)
def soft(v,sig):
    w=gaussian_filter(open_,sig)+1e-4; return np.stack([gaussian_filter(v[...,k]*open_,sig)/w for k in range(3)],-1)
def sheet(tube,g,dark,hi,deep):
    s_=small(tube); m=np.stack([map_coordinates(s_[...,k],at,order=1,mode='nearest') for k in range(3)],-1)
    m=soft(m,.004*u)*np.exp(-far/.22)[...,None]+soft(m,.022*u)*(1-np.exp(-far/.22))[...,None]
    k=(.62 if dark else .50)*(.42+.58*np.exp(-far/.55)); v=g*(1-k[...,None])+m*k[...,None]
    v=v+(deep-v)*((.60 if dark else .30)*lee[...,None])
    glow=.24*sheen+.20*np.exp(-((far-.10)/.04)**2)*np.clip(-face,0,1)
    return v+(hi-v)*np.clip(glow*(.45 if dark else 1.5),0,1)[...,None]
for name in only or COLORS:
    hue,force,up,turn=COLORS[name]
    for dark in (False,True):
        hi=rgb(np.float32(.97),np.float32(.02*force),np.float32(hue))
        if dark:                                                         # night: smoked glass, the color glows where the light goes through
            hi=rgb(np.float32(.93),np.float32(.05*force),np.float32(hue)); v=np.clip((l0-.50)/.36,0,1); q=smooth(v,0,1); hh=hue+(h0-262)*turn*.55
            edge=smooth(a,.55,1.0)*np.clip(.35+.65*side,0,1)*calm
            tube=fit(.215+.335*q**1.1+.10*edge+up*.5,force*(.085+.085*np.sin(np.pi*np.clip(.10+.56*q,0,1))+.02*edge),hh); deep=fit(np.full((1,1),.10),.05*min(force,1),hue)[0,0]
            g=rgb(np.float32(.13),np.float32(.06*min(force,1)),np.float32(hue)); see,dim,bright=.40,1.6,.62
        else:
            tube=rgb(l0+up,c0*force,hue+(h0-262)*turn); g=rgb(np.float32(min(g0[0]+up*.5,.95)),np.float32(g0[1]*force),np.float32(hue-10*np.sign(turn))); see,dim,bright=1,1,1; deep=fit(np.full((1,1),.60+up),.115*force,hue)[0,0]
        ground=sheet(tube,g,dark,hi,deep).repeat(SS,0).repeat(SS,1).astype(np.float32)
        img=tube*(1-see*clear[...,None])+g*see*clear[...,None]; img*=1-np.clip(dim*shadow,0,1)[...,None]; img+=(hi-img)*np.clip(light*bright,0,1)[...,None]
        img=small(np.where(hit,img,ground))+noise
        Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(f"{out}/prism-{name}-{'dark' if dark else 'light'}.png",compress_level=4)
