"""Flat panels -> one sewn mesh with rest lengths and per-corner UVs (cm, per panel)."""
import numpy as np
from scipy.spatial import Delaunay, cKDTree

def bez(a,b,c,d,n=60):
    t=np.linspace(0,1,n)[:,None]; a,b,c,d=map(np.asarray,(a,b,c,d))
    return (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
def line(a,b): return np.array([a,b],float)
def length(p): return np.linalg.norm(np.diff(p,axis=0),axis=1).sum()
def resample(p,n):
    s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]); q=np.linspace(0,s[-1],n+1)
    return np.stack([np.interp(q,s,p[:,k]) for k in (0,1)],1)
def mirror(p): return (p*[-1,1])[::-1]

class Panel:
    def __init__(s,name,edges,place,mat="fabric"):
        """edges: CCW [(name, polyline)] seen from the OUTSIDE of the garment; place(u,v)->start xyz"""
        s.name,s.edges,s.place,s.mat=name,dict(edges),place,mat
        s.shrink=None      # (fraction, height): the sewn length of rows falls linearly with v, so a rib band lies flat instead of standing up
        pts=[p for _,p in edges]
        for a,b in zip(pts,pts[1:]+pts[:1]): assert np.allclose(a[-1],b[0],atol=1e-6),(name,a[-1],b[0])
        P=np.concatenate(pts); area=0.5*np.sum(P[:,0]*np.roll(P[:,1],-1)-P[:,1]*np.roll(P[:,0],-1)); assert area>0,(name,"must be CCW")

def inside(P,poly):
    x,y=P.T; r=np.zeros(len(P),bool); a=poly; b=np.roll(poly,-1,0)
    for (x1,y1),(x2,y2) in zip(a,b):
        if y1==y2: continue
        r^=((y1>y)!=(y2>y))&(x<(x2-x1)*(y-y1)/(y2-y1)+x1)
    return r

def build(panels,seams,h):
    """seams: ((panelA,edgeA),(panelB,edgeB)), always glued in opposite directions."""
    byname={p.name:p for p in panels}; N={}
    for a,b in seams:
        n=max(2,round(max(length(byname[a[0]].edges[a[1]]),length(byname[b[0]].edges[b[1]]))/h)); N[a]=N[b]=n
    V2,PID,TRI,EI,X0=[],[],[],{},[]; off=0
    for pi,p in enumerate(panels):
        B=[]; idx=0
        for en,pl in p.edges.items():
            n=N.get((p.name,en),max(2,round(length(pl)/h))); q=resample(pl,n)
            EI[(p.name,en)]=np.arange(idx,idx+n+1); B.append(q[:-1]); idx+=n
        B=np.concatenate(B); nb=len(B)
        for en in p.edges: EI[(p.name,en)]=EI[(p.name,en)]%nb+off
        lo,hi=B.min(0),B.max(0); g=[]
        for r,y in enumerate(np.arange(lo[1]+h*.43,hi[1],h*.866)):
            xs=np.arange(lo[0]+(r%2)*h/2,hi[0],h); g.append(np.stack([xs,np.full(len(xs),y)],1))
        G=np.concatenate(g); G=G[inside(G,B)]
        dense=np.concatenate([resample(np.array([a,b]),3)[:-1] for a,b in zip(B,np.roll(B,-1,0))])
        d,_=cKDTree(dense).query(G); G=G[d>h*.6]
        P=np.concatenate([B,G]); T=Delaunay(P+np.random.default_rng(1).normal(0,1e-7,P.shape)).simplices
        T=T[inside(P[T].mean(1),B)]
        a=P[T[:,1]]-P[T[:,0]]; b=P[T[:,2]]-P[T[:,0]]; ar=a[:,0]*b[:,1]-a[:,1]*b[:,0]
        T[ar<0]=T[ar<0][:,::-1]; T=T[np.abs(ar)>1e-3*h*h]
        es={(min(i,j),max(i,j)) for t in T.tolist() for i,j in ((t[0],t[1]),(t[1],t[2]),(t[2],t[0]))}
        miss=[k for k in range(nb) if (min(k,(k+1)%nb),max(k,(k+1)%nb)) not in es]
        assert not miss,(p.name,"boundary edges missing",len(miss))
        V2.append(P);PID+=[pi]*len(P);TRI.append(T+off);X0.append(np.array([p.place(u,v) for u,v in P],float)); off+=len(P)
    V2,TRI,X0=np.concatenate(V2),np.concatenate(TRI),np.concatenate(X0); PID=np.array(PID)
    par=np.arange(off)
    def find(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    for a,b in seams:
        for i,j in zip(EI[a],EI[b][::-1]): par[find(i)]=find(j)
    root=np.array([find(i) for i in range(off)]); u,W=np.unique(root,return_inverse=True)
    n=len(u); X=np.zeros((n,3)); c=np.bincount(W,minlength=n)
    for k in range(3): X[:,k]=np.bincount(W,X0[:,k],n)/c
    T=W[TRI]; acc={}
    for t2,t in zip(TRI.tolist(),T.tolist()):
        for k in range(3):
            i,j=t[k],t[(k+1)%3]; e2=V2[t2[k]]-V2[t2[(k+1)%3]]; sk=panels[PID[t2[0]]].shrink; l=np.linalg.norm(e2) if not sk else np.hypot(e2[0]*(1-sk[0]*(V2[t2[k]][1]+V2[t2[(k+1)%3]][1])/2/sk[1]),e2[1])
            acc.setdefault((min(i,j),max(i,j)),[]).append(l)
    assert all(len(v)<=2 for v in acc.values()),"non-manifold sew"
    EL={e:float(np.mean(l)) for e,l in acc.items()}
    tp=PID[TRI[:,0]]; vm=np.zeros(n)
    a=V2[TRI[:,1]]-V2[TRI[:,0]]; b=V2[TRI[:,2]]-V2[TRI[:,0]]; ar=.5*np.abs(a[:,0]*b[:,1]-a[:,1]*b[:,0])
    for k in range(3): vm+=np.bincount(T[:,k],ar/3,n)
    return dict(X=X,T=T,EL=EL,uv=V2[TRI],tp=tp,area=vm,W=W,PID=PID,V2=V2,EI=EI,panels=panels,seams=seams)
