"""Draws the "prism" wallpaper: one word in soft bands so tall and so close together that they fill the screen edge to edge.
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
P=.2; h=P/2; T=.045; A=.15
x=.055
p=J([line((x,1.4),(x,T+A)),arc(x+h,T+A,h,A,180,0),line((x+P,T+A),(x+P,.85-.13)),arc(x+h,.85-.13,h,.13,0,-180)]); x+=2*P
r=J([line((x,1.4),(x,T+A)),arc(x+.085,T+A,.085,A,180,0),line((x+.17,T+A),(x+.17,T+A+.05))]); x+=P*1.40
i=line((x,1.4),(x,.40)); dot=line((x,-.3),(x,.135)); x+=P*1.03
s=J([line((x+P,.30),(x+P,T+A)),arc(x+h,T+A,h,A,0,180),bez((x,T+A),(x,.55),(x+P+.01,.40),(x+P+.01,.965-A)),arc(x+h,.965-A,h+.01,A,0,-180),line((x-.01,.965-A),(x-.01,.765))]); x+=2*P+.005; T=.0
m=J([line((x,1.4),(x,T+A)),arc(x+h,T+A,h,A,180,0),line((x+P,T+A),(x+P,1.4)),line((x+P,1.4),(x+P,T+A)),arc(x+P+h,T+A,h,A,180,0),line((x+2*P,T+A),(x+2*P,1.6))])
R=.128
layers=[(p,R),(r,R+.004),(dot,R),(i,R+.004),(s,R),(m,R)]                                     # each band lies over the one to its left
LIGHT=[(0,(74,112,214)),(.3,(98,146,232)),(.6,(134,178,246)),(.85,(172,200,252)),(1,(204,218,254))]
DARK=[(0,(17,24,66)),(.3,(25,38,96)),(.6,(38,57,134)),(.85,(56,79,166)),(1,(80,102,190))]
st=DARK if dark else LIGHT
def ramp(t):
    t=np.clip(t,0,1); xs=[a for a,_ in st]; return np.stack([np.interp(t,xs,[c[k]/255 for _,c in st]) for k in range(3)],-1)
Y,X=np.mgrid[0:H,0:W]; X=(X+.5)/H; Y=(Y+.5)/H; pts=np.stack([X.ravel(),Y.ravel()],1)
def smooth(v,a,b): v=np.clip((v-a)/(b-a),0,1); return v*v*(3-2*v)
t=np.full((H,W),.97); idx=np.zeros((H,W))
for n,(path,R) in enumerate(layers):
    path=path.copy(); path[:,0]+=SK*(.5-path[:,1])
    d,k=cKDTree(path).query(pts,workers=-1); d=d.reshape(H,W); v=(pts-path[k]).reshape(H,W,2)/R
    cov=np.clip((R-d)*H+.5,0,1)
    nx=np.clip(v[...,0]+.35*v[...,1]*(np.abs(v[...,1])>0),-1,1)
    # light on the left edge, deepening across the band; softer where a band turns
    b=.80-(.50 if dark else .58)*smooth(nx,-1.05,1.0)
    b+=.10*np.sin(2.1*X+1.3*n+2.4*Y)+.07*np.cos(3.1*Y-1.7*n)  # every band catches the light a little differently
    sg=.0022*H; cw=gaussian_filter(cov,sg)+1e-4; b=gaussian_filter(b*cov,sg)/cw
    shade=.16*np.clip(1-(d-R)/(R*.9),0,1)**2                # a soft shadow on the band underneath
    t=(t-shade*(1-cov))*(1-cov)+b*cov
img=ramp(t)
# a slow drift of hue over the whole screen, so no two bands are the same blue
g=np.sin(1.5*X-1.1*Y+.4)[...,None]; w=np.cos(1.1*X+2.0*Y)[...,None]
img=img*(1+g*np.array([.055,.0,-.012])+w*np.array([-.03,.035,.0]))
img+=np.random.default_rng(3).normal(0,.004,(H,W,1))
Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(out)
