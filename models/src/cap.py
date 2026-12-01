"""Six-panel curved-brim cap, modelled directly (stiff, so no cloth sim). cm. Front = -Y. Writes build/cap.npz like make.py."""
import numpy as np, json, os
import make
from pattern import resample, length
A,B,H=9.0,10.1,11.2          # half width, half depth, crown height: 60 cm circumference
NS,NT=44,40                  # vertical / angular resolution per gore
TH=.16
F=[]                         # list of (verts Nx3, tris, uv, normal offset pairs, mat, panel)

def crown(th,s):
    """th: 0 = front, increasing toward wearer's left (+x); s: 0 rim .. 1 top"""
    n=2.12; c=np.clip(s,0,1); r=(1-c**n)**(1/n*.98); z=H*(1-(1-c)**1.18)
    r=np.where(c>=1,0,r); gore=(th/(np.pi/3)-np.floor(th/(np.pi/3)))      # seams every 60 deg, starting at centre front
    puff=1+.012*np.sin(np.pi*gore)*np.clip(1-c,0,1)**.4*np.minimum(1,r*2)
    front=.55+.45*np.cos(th); rise=1+.07*front*np.clip(1-c,0,1)*c*1.5     # structured front stands taller
    return np.stack([A*r*puff*rise*np.sin(th),-B*r*puff*rise*np.cos(th)+.35*c,z],-1)

def grid(nu,nv):
    i=np.arange(nu*nv).reshape(nu,nv); a,b,c,d=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel()
    return np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)])
def orient(X,T,ref):
    n=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); return T if (n*(X[T].mean(1)-ref)).sum()>0 else T[:,::-1]

P_,T_,U_,M_,stitch=[],[],[],[],[]; panels={}
def shell(X,T,UV,panel,inner=2,outer=0,th=TH,relief=None,ref=None):
    ref=np.array([0,0,2.]) if ref is None else ref; T=orient(X,T,ref); N=make.normals(X,T); base=sum(len(p) for p in P_); nv=len(X)
    r=0 if relief is None else relief[:,None]
    P_.append(np.concatenate([X+N*(th/2+r),X-N*th/2]))
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); k=np.sort(e,1); _,inv,cnt=np.unique(k,axis=0,return_inverse=True,return_counts=True); b=e[cnt[inv.ravel()]==1]
    rim=np.concatenate([np.stack([b[:,1],b[:,0],b[:,0]+nv],1),np.stack([b[:,1],b[:,0]+nv,b[:,1]+nv],1)])
    tt=np.concatenate([T,T[:,::-1]+nv,rim]); T_.append(tt+base); uu=np.concatenate([UV,UV]); U_.append((uu[tt],panel)); M_.append(np.r_[np.full(len(T),outer),np.full(len(T),inner),np.full(len(rim),outer)])
    return X,N

# crown charts: the two front gores share one chart so a logo can sit across the centre seam
smax=.9985; s=np.linspace(0,smax,NS)
charts={"front":(-np.pi/3,np.pi/3),"side_l":(np.pi/3,2*np.pi/3),"side_r":(-2*np.pi/3,-np.pi/3),"back_l":(2*np.pi/3,np.pi),"back_r":(-np.pi,-2*np.pi/3)}
OA,OH=.50,3.6    # strap opening half angle (rad from centre back) and height
for name,(a,b) in charts.items():
    nt=NT*(2 if name=="front" else 1)+1; th=np.linspace(a,b,nt); mid=(a+b)/2 if name!="front" else 0.
    TT,SS=np.meshgrid(th,s,indexing="ij")
    if name.startswith("back"):      # lift the rim over the opening
        back=np.abs(np.abs(TT)-np.pi); lo=np.where(back<OA,np.sqrt(np.clip(1-(back/OA)**2,0,1))*OH/H*.86,0); SS=lo+(smax-lo)*SS/smax
    X=crown(TT,SS); arc=np.linalg.norm(np.diff(crown(np.full(400,mid),np.linspace(0,1,400)),axis=0),axis=1); arc=np.r_[0,np.cumsum(arc)]; v=np.interp(SS,np.linspace(0,1,400),arc)
    fine=np.linspace(min(a,0) if name=="front" else a,b,300); u=np.empty_like(v)
    for j in range(SS.shape[1]):
        for_i=np.linalg.norm(np.diff(crown(th,SS[:,j]*0+SS[nt//2,j]),axis=0),axis=1); L=np.r_[0,np.cumsum(for_i)]; u[:,j]=L-np.interp(mid,th,L)
    if name.startswith("side") or name.startswith("back"): pass
    UV=np.stack([u,v],-1).reshape(-1,2); panels[name]=UV
    seam=np.zeros_like(TT); g=TT/(np.pi/3); dd=np.abs(g-np.round(g))*np.pi/3*A*np.maximum((1-SS**2.12),.02)**.42
    relief=np.where(dd<.1,-.07,np.where(dd<.55,.035,0)).ravel(); relief[(SS.ravel()>.97)]=0
    shell(X.reshape(-1,3),grid(nt,NS),UV,name,relief=relief)
# brim
R=np.linspace(0,1,34); W=np.linspace(-1,1,81); hw=np.radians(64)
WW,RR=np.meshgrid(W,R,indexing="ij"); th=WW*hw
inner=crown(th,np.zeros_like(th)); ln=7.1*np.clip(1-np.abs(WW)**2.6,0,1)**.62
dirx=.62*np.sin(th); out=np.stack([dirx,-np.sqrt(np.clip(1-dirx**2,0,1)),np.zeros_like(th)],-1)
X=inner+out*(ln*RR)[...,None]; x=X[...,0]
rt=RR*np.clip(ln/4,0,1); X[...,2]=.15-.030*x**2*rt-.07*RR*ln+.3*RR*(1-RR)*np.clip(ln/4,0,1)
uv=np.stack([inner[...,0]+out[...,0]*ln*RR,inner[...,1]+out[...,1]*ln*RR],-1); uv-=uv.reshape(-1,2).mean(0)
cs=[]
relief=np.zeros_like(RR)
BX=X.reshape(-1,3).copy(); BT=grid(81,34); panels["brim"]=uv.reshape(-1,2)
BX,BN=shell(BX,BT,uv.reshape(-1,2),"brim",th=.34,ref=np.array([0,-10,-30.]))
# sweatband + strap + button
TB=np.linspace(-np.pi+OA*.98,np.pi-OA*.98,161); ZZ=np.linspace(0,3.1,8); a,b=np.meshgrid(TB,ZZ,indexing="ij")
SX=crown(a,b/H/1.18*.86)*[.972,.972,1]+[0,0,.05]; sb=np.stack([a*9.5,b],-1).reshape(-1,2); panels["sweatband"]=sb
shell(SX.reshape(-1,3),grid(161,8),sb,"sweatband",inner=2,outer=2,th=.1)
TS=np.linspace(np.pi-OA*1.22,np.pi+OA*1.22,61); a,b=np.meshgrid(TS,np.linspace(.15,1.75,8),indexing="ij")
SX=crown(a,b*0)*[1.016,1.016,1]; SX[...,2]=b; st=np.stack([(a-np.pi)*10,b],-1).reshape(-1,2); panels["strap"]=st
shell(SX.reshape(-1,3),grid(61,8),st,"strap",inner=2,th=.16)
ph=np.linspace(0,np.pi/2,8); tt=np.linspace(0,2*np.pi,33); a,b=np.meshgrid(tt,ph,indexing="ij"); top=crown(np.zeros(1),np.ones(1)*.995)[0]
bx=np.stack([.72*np.cos(a)*np.cos(b),.72*np.sin(a)*np.cos(b)+.35,top[2]-.06+.42*np.sin(b)],-1); bu=np.stack([a*.5,b],-1).reshape(-1,2); panels["button"]=bu
shell(bx.reshape(-1,3),grid(33,8),bu,"button",inner=2,th=.05,ref=np.array([0,.35,top[2]-1]))

# stitches
SV,ST=[],[]
def sew(path,nrm,pitch=.26,R=.026):
    path=np.array(path); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; n=int(d[-1]/pitch); q=np.linspace(0,d[-1],n+1)
    f=lambda t,arr: np.stack([np.interp(t,d,arr[:,k]) for k in range(3)],1)
    pa=f(q[:-1],path); pb=f(q[:-1]+pitch*.78,path); nn=f(q[:-1],np.array(nrm)); nn/=np.linalg.norm(nn,axis=1)[:,None]; ax=pb-pa; L=np.linalg.norm(ax,axis=1)[:,None]; ax/=np.maximum(L,1e-6); sd=np.cross(nn,ax); k=6; V=[]
    rg=[(0,0,-.02),(.15,.85,.008),(.5,1,.018),(.85,.85,.008),(1,0,-.02)]
    for t,r,up in rg:
        for j in range(k): w=2*np.pi*j/k; V.append(pa+ax*L*t+nn*(up+R*r*np.sin(w))+sd*(R*r*np.cos(w)))
    V=np.stack(V,1); t=[]
    for ri in range(4):
        for j in range(k): x0=ri*k+j; x1=ri*k+(j+1)%k; t+=[(x0,x0+k,x1),(x1,x0+k,x1+k)]
    base=sum(map(len,SV)); ST.append((np.array(t)[None]+np.arange(len(V))[:,None,None]*30+base).reshape(-1,3)); SV.append(V.reshape(-1,3))
def cn(th,s):
    e=1e-3; p=crown(th,s); a=crown(th+e,s)-p; b=crown(th,np.minimum(s+e,.9999))-p; n=np.cross(a,b); n/=np.linalg.norm(n,axis=-1,keepdims=True); c=p-[0,0,2.]; return p,np.where((n*c).sum(-1,keepdims=True)<0,-n,n)
for k in range(6):
    for sgn in (-1,1):
        ss=np.linspace(.02 if k!=3 else .36,.95,140); r=A*np.maximum(1-ss**2.12,.02)**.42; th_=k*np.pi/3+sgn*.34/r; p,n=cn(th_,ss); sew(p+n*(TH/2+.04),n)
t_=np.linspace(-np.pi+OA*1.1,np.pi-OA*1.1,500); p,n=cn(t_,np.full(500,.035)); sew(p+n*(TH/2+.02),n)
N3=BN.reshape(81,34,3); X3=BX.reshape(81,34,3)
for r in np.linspace(.93,.22,7):
    j=r*33; j0=int(j); f=j-j0; sl=slice(4,77); p=X3[sl,j0]*(1-f)+X3[sl,j0+1]*f; n=N3[sl,j0]
    for sd in (1,): sew(p+n*(.17+.02)*sd,n*sd)
# eyelets
EV,ET=[],[]
for k in range(6):
    th0=(k+.5)*np.pi/3; p,n=cn(np.array([th0]),np.array([.62])); p,n=p[0],n[0]; a1=np.cross(n,[0,0,1]); a1/=np.linalg.norm(a1); a2=np.cross(n,a1)
    V,Fc=make.tube_mesh([p+n*(TH/2+.02)+.30*(np.cos(t)*a1+np.sin(t)*a2) for t in np.linspace(0,2*np.pi,25)],.085); ET.append(Fc+sum(map(len,EV))); EV.append(V)

# pack and write
class Q: pass
objs=[]
for n,u in panels.items():
    q=Q(); q.name=n; q.mat="fabric"; lo,hi=u.min(0),u.max(0); q.edges={"box":np.array([lo,[hi[0],lo[1]],hi,[lo[0],hi[1]],lo])}; objs.append(q)
pos,S=make.pack(objs); U=np.concatenate([(u+np.array(pos[n]))/S for u,n in U_])
os.makedirs(make.BUILD,exist_ok=True)
np.savez(os.path.join(make.BUILD,"cap.npz"),P=np.concatenate(P_),T=np.concatenate(T_),U=U,M=np.concatenate(M_),SV=np.concatenate(SV),ST=np.concatenate(ST),S=S,XV_Eyelets=np.concatenate(EV),X_Eyelets=np.concatenate(ET))
def hull(n,u):
    from scipy.spatial import ConvexHull
    return u[ConvexHull(u).vertices]
meta=dict(name="cap",fabric="twill",atlas_cm=float(S),panels={n:dict(material="fabric",offset_cm=list(map(float,pos[n])),bbox_cm=[float(x) for x in np.r_[u.min(0)+pos[n],u.max(0)+pos[n]]],outline_uv=np.round((hull(n,u)+pos[n])/S,5).tolist()) for n,u in panels.items()})
json.dump(meta,open(os.path.join(make.BUILD,"cap.json"),"w")); print("cap",len(np.concatenate(T_)),"tris atlas",S)
