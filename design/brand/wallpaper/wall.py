"""Draws the "prism" wallpaper: five letters as soft tubes that lock into each other and fill the screen. Usage: wall.py <width> light|dark <out.png> (numpy, scipy, pillow)"""
import sys, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from scipy.interpolate import splprep,splev
from PIL import Image
W,H=int(sys.argv[1]),int(sys.argv[1])*9//16; dark=sys.argv[2]=='dark'; out=sys.argv[3]
# units: height 1, width 16/9. Letters are single strokes, leaning right, packed until they touch.
A=16/9; SK=.17
def line(a,b,n=400): t=np.linspace(0,1,n)[:,None]; return np.array(a)*(1-t)+np.array(b)*t
def arc(cx,cy,rx,ry,a0,a1,n=400): t=np.radians(np.linspace(a0,a1,n)); return np.stack([cx+rx*np.cos(t),cy-ry*np.sin(t)],1)
U=.222; R=.1165; c=[.105+U*k for k in range(8)]; h=U/2      # eight columns, one tube apart, so every border touches
SK=.09; T=.112; M=.425; B=.985
J=np.concatenate
# p: the stem runs off the bottom, the bowl closes high up
p=J([line((c[0],1.3),(c[0],T+h)),arc(c[0]+h,T+h,h,h,180,0),line((c[1],T+h),(c[1],.54-h)),arc(c[0]+h,.54-h,h,h,0,-180)])
# r: under the bowl, cut off by its curve, with an arm that runs on to the right
ry=.54+U
r=J([line((c[1],1.3),(c[1],.56)),arc(c[1]+.12,ry+.12,.12,.12,180,90),line((c[1]+.12,ry),(c[2]+.12,ry))])
# i: stands on the arm of the r, beside the p
i=line((c[2],T+U*1.03),(c[2],ry-U)); dot=np.array([[c[2],T-.004]]*2)
# s: its foot slides under the r, its head runs on over the m
v=(M-T)/2; w=(B-M)/2
def bez(a,b,e,d,n=600): t=np.linspace(0,1,n)[:,None]; a,b,e,d=map(np.array,(a,b,e,d)); return a*(1-t)**3+3*b*t*(1-t)**2+3*e*t*t*(1-t)+d*t**3
q=c[4]+.012; S=J([line((2.0,T),(c[3]+h*1.2,T)),arc(c[3]+h*1.2,T+v,h*1.2,v,90,180),bez((c[3],T+v),(c[3],T+v+.23),(q,M+w-.33),(q,M+w)),arc(q-h*1.2,M+w,h*1.2,w,0,-90),line((q-h*1.2,B),(c[2]+.01,B))])
# m: three legs under the head of the s
my=T+U
def leg(k): return J([line((c[k],1.3),(c[k],my+h)),arc(c[k]+h,my+h,h,h,180,0),line((c[k+1],my+h),(c[k+1],1.3))])
layers=[(leg(6),R),(leg(5),R),(S,R),(r,R),(i,R),(dot,R),(p,R)]
def ramp(stops,t):
    t=np.clip(t,0,1); xs=[a for a,_ in stops]; return np.stack([np.interp(t,xs,[c[k]/255 for _,c in stops]) for k in range(3)],-1).astype(np.float32)
LIGHT=[(0,(58,86,190)),(.22,(84,120,222)),(.48,(128,164,243)),(.74,(176,203,252)),(1,(228,238,255))]
DARK=[(0,(7,10,30)),(.25,(17,26,72)),(.5,(38,58,142)),(.76,(78,108,212)),(1,(156,186,255))]
st=DARK if dark else LIGHT
Y,X=np.mgrid[0:H,0:W].astype(np.float32); X=(X+.5)/H; Y=(Y+.5)/H
img=ramp(st,(.60-.25*Y+.1*X/A))
px=1/H
for path,rad in layers:
    path=path.copy(); path[:,0]+=SK*(.45-path[:,1])
    d,k=cKDTree(path).query(np.stack([X.ravel(),Y.ravel()],1),workers=-1,distance_upper_bound=rad*2.6)
    miss=~np.isfinite(d); k[miss]=0; d=np.where(miss,rad*2.6,d).reshape(H,W).astype(np.float32)
    v=(np.stack([X.ravel(),Y.ravel()],1)-path[k]).reshape(H,W,2)/rad; v[miss.reshape(H,W)]=0
    u=np.clip(d/rad,0,1); cov=np.clip((rad-d)/px+.5,0,1)
    # soft shadow on what lies underneath, falling to the right
    sh=np.clip(1-(d-rad)/(rad*.75),0,1)**2.2; g=(sh*(1-cov))[...,None]; img*=(1-(.30 if not dark else .55)*g)*np.array([.62,.76,.98] if not dark else [.7,.8,1])**g
    nx,ny=v[...,0],v[...,1]; z=np.sqrt(np.clip(1-u*u,0,1))
    lit=-.50*nx-.30*ny                              # broad light from the upper left
    t=.56+lit*.72+.10*(z-.5)
    t+=-.20*(Y-.45)                                 # each column gets deeper toward its foot
    t+=.10*np.exp(-((u-.95)/.14)**2)*np.clip(lit+.05,0,1)*2      # fine bright rim on the light side
    t+=.12*np.exp(-((u-1)/.13)**2)*np.clip(-lit,0,1)*2                   # bounce on the dark side
    sg=.011*H; w=gaussian_filter(cov,sg)+1e-4; t=gaussian_filter(t*cov,sg)/w
    col=ramp(st,t)
    img=img*(1-cov[...,None])+col*cov[...,None]
rng=np.random.default_rng(3); img+=rng.normal(0,.0045,(H,W,1))
Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save(out)
