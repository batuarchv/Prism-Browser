"""Draws the "prism" wallpaper: one word on a single grid, in bands that are all the same width, all straight, all with the same corner.
Bands only ever touch along an edge or at a corner; nothing lies over anything else. The i stands under the r's arm.
Usage: wall.py <width> light|dark <out.png>   (numpy, scipy, pillow)"""
import sys, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
from PIL import Image
W=int(sys.argv[1]); dark=sys.argv[2]=='dark'; out=sys.argv[3]; SS=2; H=W*9//16; w2,h2=W*SS,H*SS
SK=.17; B=.204; R=.36*B; X0=.012; T=-.055; E=1.055; FAR=1.6          # lean, band, corner, left, top, foot of the s, past the screen
PB=.70; M=(T+E)/2                                                       # foot of the p's bowl, middle of the s
col=lambda n: X0+n*B
Y,X=np.mgrid[0:h2,0:w2].astype(np.float32); X=(X+.5)/h2; Y=(Y+.5)/h2; U=X-SK*(.5-Y)
def corner(m):                                                          # every outer corner gets the same radius
    px=R*h2; pad=int(px*2)+4; m=np.pad(m,pad,mode='edge'); return (edt(~(edt(m)>px))<=px)[pad:-pad,pad:-pad]
def box(c0,c1,y0,y1): return (U>=col(c0))&(U<col(c1))&(Y>=y0)&(Y<y1)
def path(*pts,r=.5*B):                                                  # middle line of a band, turning softly; only used for the light
    pts=[np.array(p,float) for p in pts]; o=[]; prev=pts[0]
    for a,b,c in zip(pts,pts[1:],pts[2:]):
        u=(a-b)/np.linalg.norm(a-b); v=(c-b)/np.linalg.norm(c-b); s=b+u*r; e=b+v*r; k=b+(u+v)*r
        o.append(np.linspace(prev,s,500)); t=np.linspace(0,np.pi/2,300)[:,None]; o.append(k-v*r*np.cos(t)-u*r*np.sin(t)); prev=e
    o.append(np.linspace(prev,pts[-1],500)); return np.concatenate(o)
mid=lambda n: col(n)+B/2
t0=T+B/2
s_top=(mid(5),M-B); s_low=(mid(4),M+B)
hook=lambda a,b,end: path((mid(a),FAR),(mid(a),t0),(mid(b),t0),(mid(b),end))
pieces=[ # shape, middle line, seed, then an arm that grows out of the column: its line and its columns
 (box(0,1,-1,3)|box(1,2,T,PB), hook(0,1,PB-B),0,(path((mid(1),t0),(mid(1),PB-B/2),(mid(0)-B,PB-B/2)),0,PB-B,PB)),
 (box(2,3,T,3)|box(3,4,T,T+B), path((mid(2),FAR),(mid(2),t0),(mid(3)+B/2,t0)),1,None),
 (box(3,4,T+B,T+2*B), path((mid(3),T+B),(mid(3),T+2*B)),2,None),
 (box(3,4,T+2*B,3), path((mid(3),T+2*B),(mid(3),FAR)),2,None),
 (box(4,5,T,M+B/2)|box(4,6,M-B/2,M+B/2)|box(5,6,M-B/2,E)|box(4,6,E-B,E), path((mid(5),t0),(mid(4),t0),(mid(4),M),(mid(5),M),(mid(5),E-B/2),(mid(4),E-B/2)),3,None),
 (box(4,6,T,T+B)|box(5,6,T,M-B/2), path((mid(4),M-B),(mid(4),t0),(mid(5),t0),(mid(5),M-B/2)),3,None),
 (box(4,6,E-B,E)|box(4,5,M+B/2,E), path((mid(5),M+B),(mid(5),E-B/2),(mid(4),E-B/2),(mid(4),M+B/2)),3,None),
 (box(6,9.5,T,3), hook(6,7,FAR),4,(hook(7,8,FAR),7,T,T+B))]
LIGHT=[(0,(74,112,214)),(.3,(98,146,232)),(.6,(134,178,246)),(.85,(172,200,252)),(1,(204,218,254))]
DARK=[(0,(17,24,66)),(.3,(25,38,96)),(.6,(38,57,134)),(.85,(56,79,166)),(1,(80,102,190))]
st=DARK if dark else LIGHT
def ramp(t):
    t=np.clip(t,0,1); xs=[a for a,_ in st]; return np.stack([np.interp(t,xs,[c[k]/255 for _,c in st]) for k in range(3)],-1).astype(np.float32)
def smooth(v,a,b): v=np.clip((v-a)/(b-a),0,1); return v*v*(3-2*v)
t=(.40+.10*np.sin(2.1*X+2.4*Y)).astype(np.float32)                      # the ground, seen under the p's bowl and in the small corners
def light(q,line,n):
    _,k=cKDTree(line).query(q,workers=-1); v=(q-line[k])/(B/2); nx=np.clip(v[:,0]+.45*v[:,1],-1,1); x=q[:,0]+SK*(.5-q[:,1])
    return .82-(.50 if dark else .58)*smooth(nx,-1.05,1.0)+.10*np.sin(2.1*x+1.3*n+2.4*q[:,1])+.07*np.cos(3.1*q[:,1]-1.7*n)
for shape,line,n,arm in pieces:
    m=corner(shape); q=np.stack([U[m],Y[m]],1); c=light(q,line,n)
    if arm:
        l,k,y0,y1=arm; a=light(q,l,n); f=smooth(q[:,0],mid(k)-.1*B,col(k+1))*((q[:,1]>=y0)&(q[:,1]<y1)|(q[:,0]>=col(k+1))); c=c*(1-f)+a*f
    t[m]=c
t=t.reshape(H,SS,W,SS).mean((1,3)); X=X[::SS,::SS]; Y=Y[::SS,::SS]
img=ramp(t)
g=np.sin(1.5*X-1.1*Y+.4)[...,None]; w=np.cos(1.1*X+2.0*Y)[...,None]     # a slow drift of hue over the whole screen
img=img*(1+g*np.array([.055,.0,-.012])+w*np.array([-.03,.035,.0]))
img+=np.random.default_rng(3).normal(0,.004,(H,W,1))
Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(out)
