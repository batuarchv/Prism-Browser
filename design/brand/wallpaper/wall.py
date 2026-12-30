"""Draws the "prism" wallpaper: one word in soft bands so tall and so close together that they fill the screen edge to edge.
Every point of the screen belongs to the nearest letter, so letters grow until their borders meet: no gaps, no overlaps.
Usage: wall.py <width> light|dark <out.png>   (numpy, scipy, pillow)"""
import sys, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
W=int(sys.argv[1]); H=W*9//16; dark=sys.argv[2]=='dark'; out=sys.argv[3]
SK=.17                                                    # lean
def line(a,b,n=500): t=np.linspace(0,1,n)[:,None]; return np.array(a)*(1-t)+np.array(b)*t
def arc(cx,cy,rx,ry,a0,a1,n=500): t=np.radians(np.linspace(a0,a1,n)); return np.stack([cx+rx*np.cos(t),cy-ry*np.sin(t)],1)
def bez(a,b,c,d,n=900): t=np.linspace(0,1,n)[:,None]; a,b,c,d=map(np.array,(a,b,c,d)); return a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3
J=np.concatenate
# heights are fractions of the screen, x in the same unit; the word is a little taller than the screen
P=.2; h=P/2; T=.0; A=.115; END=.585
x=.06
p=J([line((x,1.4),(x,T+A)),arc(x+h,T+A,h,A,180,0),line((x+P,T+A),(x+P,END-.12)),arc(x+h,END-.12,h,.12,0,-180)])
under=line((x+P*.98,END+.215),(x+P*.98,1.4)); x+=2*P       # what shows below the p's bowl
r=J([line((x,1.4),(x,T+A)),arc(x+.085,T+A,.085,A,180,0),line((x+.17,T+A),(x+.17,.225))]); x+=P*1.385
i=line((x-.012,1.4),(x-.012,.40)); dot=line((x+.02,-.3),(x+.02,.215))
full=lambda path,w: J([path+[-w,0],path+[w,0],line(path[-1]+[-w,0],path[-1]+[w,0])])   # a band's core, for flat ends and even borders
icore=full(line((x-.012,1.4),(x-.012,.452)),.028); dotcore=full(dot,.012); x+=P*1.06
s=J([line((x+P,.325),(x+P,T+A)),arc(x+h,T+A,h,A,0,180),bez((x,T+A),(x,.52),(x+P,.44),(x+P,.965-A)),arc(x+h,.965-A,h,A,0,-180),line((x,.965-A),(x,.70))]); x+=2*P
m=J([line((x,1.4),(x,T+A)),arc(x+h,T+A,h,A,180,0),line((x+P,T+A),(x+P,1.4))]); m2=J([line((x+P,1.4),(x+P,T+A)),arc(x+P+h,T+A,h,A,180,0),line((x+2*P,T+A),(x+2*P,1.6))])
m=J([m,m2])
undercore=full(under,.0)
pieces=[(p,p),(under,undercore),(r,r),(dot,dotcore),(i,icore),(s,s),(m,m)]; calm=1                     # number of the piece that is background
LIGHT=[(0,(74,112,214)),(.3,(98,146,232)),(.6,(134,178,246)),(.85,(172,200,252)),(1,(204,218,254))]
DARK=[(0,(17,24,66)),(.3,(25,38,96)),(.6,(38,57,134)),(.85,(56,79,166)),(1,(80,102,190))]
st=DARK if dark else LIGHT
def ramp(t):
    t=np.clip(t,0,1); xs=[a for a,_ in st]; return np.stack([np.interp(t,xs,[c[k]/255 for _,c in st]) for k in range(3)],-1)
Y,X=np.mgrid[0:H,0:W]; X=(X+.5)/H; Y=(Y+.5)/H; pts=np.stack([X.ravel(),Y.ravel()],1)
def smooth(v,a,b): v=np.clip((v-a)/(b-a),0,1); return v*v*(3-2*v)
D=[];V=[];C=[]
lean=lambda path: path+np.stack([SK*(.5-path[:,1]),0*path[:,1]],1)
for path,core in pieces:                                  # core: whose point is it; path: the middle of the band, for its shading
    d,k=cKDTree(lean(core)).query(pts,workers=-1); D.append(d.reshape(H,W).astype(np.float32))
    c,k=cKDTree(lean(path)).query(pts,workers=-1); C.append(c.reshape(H,W).astype(np.float32)); V.append((pts-lean(path)[k]).reshape(H,W,2).astype(np.float32))
D=np.stack(D); order=np.argsort(D,0)[:2]; first,second=order; d1=np.take_along_axis(D,order[:1],0)[0]; d2=np.take_along_axis(D,order[1:],0)[0]
def tone(n):
    half=np.clip(C[n]+(np.where(first==n,d2,d1)-D[n])/2,.098,.2); v=V[n]/half[...,None]; nx=np.clip(v[...,0]+.55*v[...,1],-1,1)
    lo,hi=(.80,.50 if dark else .58) if n!=calm else (.80,.40)
    return lo-hi*smooth(nx,-1.05,1.0)+.10*np.sin(2.1*X+1.3*n+2.4*Y)+.07*np.cos(3.1*Y-1.7*n)
t=np.zeros((H,W)); sg=.0022*H
for n in range(len(pieces)):
    mine=np.clip(((np.where(first==n,d2,d1)-D[n])/2)*H+.5,0,1)
    if not mine.any(): continue
    b=tone(n); wide=gaussian_filter((first==n).astype(float),sg)+1e-4; b=gaussian_filter(b*(first==n),sg)/wide
    t+=b*mine
# Where borders would have to pull a letter into a point to meet, it keeps its round end and the small valley between
# takes the tone of the bands around it, a little deeper.
RM=.124; cap=np.clip((RM-d1)*H+.5,0,1); sf=.035*H
fill=gaussian_filter(t*cap,sf)/(gaussian_filter(cap,sf)+1e-3)-.10-.9*np.clip(d1-RM,0,.05)
t=t*cap+fill*(1-cap)
img=ramp(t)
# a slow drift of hue over the whole screen, so no two bands are the same blue
g=np.sin(1.5*X-1.1*Y+.4)[...,None]; w=np.cos(1.1*X+2.0*Y)[...,None]
img=img*(1+g*np.array([.055,.0,-.012])+w*np.array([-.03,.035,.0]))
img+=np.random.default_rng(3).normal(0,.004,(H,W,1))
Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(out)
