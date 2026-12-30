"""The "prism" wallpaper in Prism glass: the same letters as wall.py, as tubes of clear glass that bend the light behind them.
Usage: glass.py <width> <out folder> [color ...]   (numpy, scipy, pillow); writes prism-<color>-light.png and -dark.png"""
import sys, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
from PIL import Image
W=int(sys.argv[1]); out=sys.argv[2]; only=sys.argv[3:]; SS=2; H=W*9//16; w2,h2=W*SS,H*SS
SK=.17; B=.204; R=.48*B; X0=.012; T=-.055; E=1.055; FAR=1.6          # lean, band, corner, left, top, foot of the s, past the screen
PB=.70; M=(T+E)/2                                                       # foot of the p's bowl, middle of the s
col=lambda n: X0+n*B
PAD=int(2.2*R*h2); Y,X=np.mgrid[-PAD:h2+PAD,-PAD:w2+PAD].astype(np.float32); X=(X+.5)/h2; Y=(Y+.5)/h2; U=X-SK*(.5-Y)
def corner(m,inner):                                                    # every corner gets the same radius, the ones inside an elbow too
    px=R*h2; m=edt(~(edt(m)>px))<=px
    if inner: m=~(edt(~(edt(~m)>px))<=px)
    m[:PAD]=m[-PAD:]=False; m[:,:PAD]=m[:,-PAD:]=False; return m
def box(c0,c1,y0,y1): return (U>=col(c0))&(U<col(c1))&(Y>=y0)&(Y<y1)
TURN={}; FOLD=[]
def path(*pts,r=.5*B):                                                  # middle line of a band, turning softly; only used for the light
    pts=[np.array(p,float) for p in pts]; o=[]; z=[]; prev=pts[0]
    for a,b,c in zip(pts,pts[1:],pts[2:]):
        u=(a-b)/np.linalg.norm(a-b); v=(c-b)/np.linalg.norm(c-b); s=b+u*r; e=b+v*r; k=b+(u+v)*r; FOLD.append(k) if r<=.5*B else 0
        o.append(np.linspace(prev,s,500)); z+=[0]*500+[1]*300; t=np.linspace(0,np.pi/2,300)[:,None]; o.append(k-v*r*np.cos(t)-u*r*np.sin(t)); prev=e
    o.append(np.linspace(prev,pts[-1],500)); o=np.concatenate(o); TURN[id(o)]=(o,np.array(z+[0]*500,bool)); return o
mid=lambda n: col(n)+B/2
t0=T+B/2
s_top=(mid(5),M-B); s_low=(mid(4),M+B)
hook=lambda a,b,end: path((mid(a),FAR),(mid(a),t0),(mid(b),t0),(mid(b),end))
pieces=[ # shape, middle line, seed, then an arm that grows out of the column: its line and its columns
 (box(0,1,-1,3)|box(1,2,T,PB), hook(0,1,PB-B),0,(path((mid(1),t0),(mid(1),PB-B/2),(mid(0)-B,PB-B/2)),0,PB-B,PB)),
 (box(2,3,T,3)|box(3,4,T,T+B), path((mid(2),FAR),(mid(2),t0),(mid(3),t0),r=.5*B+R),1,None),
 (box(3,4,T+B,T+2*B), path((mid(3),T+1.49*B),(mid(3),T+1.51*B)),9,None),
 (box(3,4,T+2*B,3), path((mid(3),T+2.5*B),(mid(3),FAR)),2,None),
 (box(4,5,T,M+B/2)|box(4,6,M-B/2,M+B/2)|box(5,6,M-B/2,E), path((mid(5),t0),(mid(4),t0),(mid(4),M),(mid(5),M),(mid(5),E-B/2),(mid(4),E-B/2)),3,None),
 (box(4,6,T,T+B)|box(5,6,T,M-B/2), path((mid(4),M-B),(mid(4),t0),(mid(5),t0),(mid(5),M-B)),3,None),
 (box(4,6,E-B,E)|box(4,5,M+B/2,E), path((mid(5),M+B),(mid(5),E-B/2),(mid(4),E-B/2),(mid(4),M+B)),3,None),
 (box(6,9.5,T,3), hook(6,7,FAR),4,(hook(7,8,FAR),7,T,T+B))]

def smooth(v,a,b): v=np.clip((v-a)/(b-a),0,1); return v*v*(3-2*v)
VX=np.zeros_like(X); VY=np.zeros_like(X); ON=np.zeros(X.shape,bool); ID=np.zeros_like(X)
def lat(q,line): d,k=cKDTree(line).query(q,workers=-1); return ((q-line[k])/(B/2)).astype(np.float32),TURN[id(line)][1][k]&(d>B/2)
for shape,line,n,arm in pieces:
    m=corner(shape,n==1); q=np.stack([U[m],Y[m]],1); v,cut=lat(q,line)
    if arm:
        l,k,y0,y1=arm; a,cut2=lat(q,l); f=smooth(q[:,0],mid(k)-.1*B,col(k+1))*((q[:,1]>=y0)&(q[:,1]<y1)|(q[:,0]>=col(k+1)))
        dx=q[:,0]-col(k+1); dy=q[:,1]-y1
        cut=np.where(f>.5,cut2,cut)
        v=v*(1-f[:,None])+a*f[:,None]
    on=~cut|((n==4)&(q[:,0]>mid(7))); m[m]=on; VX[m],VY[m]=v[on].T; ON[m]=True; ID[m]=n
c=lambda v: v[PAD:-PAD,PAD:-PAD]
X,Y,VX,VY,ON,ID=map(c,(X,Y,VX,VY,ON,ID))
dot=ID==9; cy=T+1.5*B; cx=mid(3)+SK*(.5-cy); VX=np.where(dot,(X-cx)/(.49*B),VX); VY=np.where(dot,(Y-cy)/(.49*B),VY)
calm=np.ones_like(X); u=X-SK*(.5-Y)                                     # where a band folds on itself the edge light fades out instead of ending in a point
for fx,fy in {(round(float(x),4),round(float(y),4)) for x,y in FOLD}: calm=np.minimum(calm,smooth(np.hypot(u-fx,Y-fy),.02*B,.8*B))
a=np.sqrt(VX**2+VY**2); k=np.maximum(a,1); VX/=k; VY/=k; a=np.minimum(a,1); h=np.sqrt(1-a*a)
def back(x,y):                                                          # the light behind the glass: a wide beam running against the lean of the letters
    u=x*.62+y*.78; w=.78*x-.62*y
    return .50+.30*np.exp(-((u-.62-.10*np.sin(2.2*w))/.20)**2)+.24*np.exp(-((u-1.42+.08*np.sin(2.6*w+1))/.17)**2)-.20*np.exp(-((u-1.03)/.15)**2)+.05*np.sin(2.3*w)
bend=.95*B*a**2.2                                                       # glass this thick throws the light at its edge across to the other side
t=back(X-VX*bend/np.maximum(a,1e-4),Y-VY*bend/np.maximum(a,1e-4))
side=VX*.80+VY*.60                                                      # + is the side away from the light
t+=.10*(-side)*a-.20*calm*smooth(a,.70,1.0)*np.clip(side+.15,0,1)
t=np.where(ON,t,back(X,Y)-.17)
glow=np.where(ON,.34*smooth(a,.88,.985)*np.clip(-side+.05,0,1)**1.3+.16*smooth(a,.90,.985)*np.clip(side,0,1)**2 ,0)     # lit rims
glow+=np.where(ON,.26*np.exp(-((side+.60)/.10)**2)*np.exp(-((VX*.6-VY*.8)/.8)**2),0)                                     # one long soft highlight
glow*=calm
box2=lambda v: v.reshape(H,SS,W,SS).mean((1,3))
t,glow,X,Y=(box2(v) if v.shape[0]==h2 else v for v in (t,glow,X,Y))
# Prism's own colors (src/theme-presets.js): hue, how strong, hue shift from deep to bright, lightness, hue drift over the screen
COLORS=dict(blue=(263,1,12,0,16),glacier=(238,.62,-14,.02,22),matcha=(135,.62,-22,.02,22),dusk=(305,.78,16,0,24),clay=(50,.72,18,.02,14),rose=(355,.80,-20,.02,22),graphite=(262,.10,10,0,8),
 aurora=(216,.62,70,0,40),sunset=(30,.95,30,.03,20),paper=(82,.24,-6,.07,8),honey=(76,.80,12,.05,10),midnight=(272,1.05,10,-.13,14))
def color(t,name,dark):                                                 # tone to color in OKLCH, so every color keeps the same contrast
    h,c,turn,up,drift=COLORS[name]; T=[0,.3,.6,.85,1]
    L=np.interp(t,T,[.24,.31,.41,.50,.58] if dark else [.565,.665,.765,.835,.885])+(up*.4 if dark else up); C=np.interp(t,T,[.075,.10,.12,.125,.12] if dark else [.165,.145,.115,.085,.062])*c
    h=np.radians(h+turn*(t-.45)+DRIFT*drift); a,b=C*np.cos(h),C*np.sin(h)
    l=(L+.3963377774*a+.2158037573*b)**3; m=(L-.1055613458*a-.0638541728*b)**3; s=(L-.0894841775*a-1.2914855480*b)**3
    g=np.clip(np.stack([4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s],-1),0,1)
    return np.where(g<=.0031308,12.92*g,1.055*g**(1/2.4)-.055)
DRIFT=.5*np.sin(1.5*X-1.1*Y+.4)-.5*np.cos(1.1*X+2.0*Y)
noise=np.random.default_rng(3).normal(0,.004,(H,W,1))
for name in only or COLORS:
    for dark in (False,True):
        g=glow[...,None]*(.42 if dark else 1); c=color(t,name,dark); c=c+(np.array([.86,.92,1.]) -c)*np.clip(g,0,1)
        Image.fromarray((np.clip(c+noise,0,1)*255+.5).astype(np.uint8)).save(f"{out}/prism-{name}-{'dark' if dark else 'light'}.png",compress_level=4)
