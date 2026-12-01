"""Things added to a draped garment: turned-down collar, zip, buttons, welts, topstitch lines. All in cm, laid on the finished surface."""
import numpy as np
from pattern import Panel, line, resample
import make

def poly(name,pts,names,sewn):
    p=Panel(name,[(n,line(pts[i],pts[(i+1)%len(pts)])) for i,n in enumerate(names)],lambda u,v:(u,0,v)); p.sewn=sewn; return p
def rect(name,x0,y0,x1,y1,sewn=("bottom","right","top","left")): return poly(name,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],("bottom","right","top","left"),sewn)
def slant(name,w,h,dx,s=1):
    """welt leaning outward at the bottom"""
    a=np.array([(-w/2+dx/2,-h/2),(w/2+dx/2,-h/2),(w/2-dx/2,h/2),(-w/2-dx/2,h/2)])
    if s<0: a=(a*[-1,1])[[1,0,3,2]]
    return poly(name,[tuple(q) for q in a],("bottom","right","top","left"),("bottom","right","top","left"))

class Surf:
    """3D position and normal of flat points on a panel of the finished mesh"""
    def __init__(s,X,T,UV,tp,names): s.X,s.T,s.UV,s.tp,s.names,s.N=X,T,UV,tp,names,make.normals(X,T); s.f={}
    def __call__(s,panel,Q,off=0.):
        Q=np.atleast_2d(np.asarray(Q,float)); f=s.f.setdefault(panel,np.where(s.tp==s.names.index(panel))[0]); fa,b,sc=make.locate(s.UV,f,Q); b=np.clip(b,0,1); b/=b.sum(1)[:,None]
        n=(s.N[s.T[fa]]*b[:,:,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]; return (s.X[s.T[fa]]*b[:,:,None]).sum(1)+n*off,n

def grid_tris(nu,nv):
    i=np.arange(nu*nv).reshape(nu,nv); a,b,c,d=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel(); return np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)])
def soft(A,n):
    for _ in range(n): A[1:-1]=.25*A[:-2]+.5*A[1:-1]+.25*A[2:]
    return A

def fold_collar(S,panels,stand=3.0,back=6.0,point=7.2,spread=3.0,gap=.5,name="collar",mat="fabric"):
    """stand rising from the neck seam, rolled over, falling on the shoulders"""
    E={p.name:p.edges["neck"] for p in panels if p.name in ("front","back")}
    f=resample(E["front"],240); cf=int(np.argmin(np.abs(f[:,0]))); f=f if f[0,0]>0 else f[::-1]
    right=f[:cf+1][::-1]; left=f[cf:][::-1]      # right: centre front -> shoulder (u>0, wearer's left); left: shoulder (u<0) -> centre front
    b=resample(E["back"],160); b=b if b[0,0]<0 else b[::-1]      # back panel is drawn from behind: u<0 is the wearer's left
    PN=[];Q=[];NN=[]
    for k,(pn,pl) in enumerate((("front",right),("back",b),("front",left))):
        t=np.gradient(pl,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; n=np.stack([-t[:,1],t[:,0]],1); w=((pl-np.array([0,4.]))*n).sum(1); n[w<0]*=-1      # into the cloth, away from the neck hole
        o=1 if k else 0; PN+=[pn]*(len(pl)-o); Q.append(pl[o:]); NN.append(n[o:])
    Q=np.concatenate(Q); NN=np.concatenate(NN); PN=np.array(PN); m=len(Q); P0=np.zeros((m,3))
    for pn in ("front","back"): k=PN==pn; P0[k],_=S(pn,Q[k])
    arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P0,axis=0),axis=1))]; A=arc[-1]; ax=P0.mean(0)
    na=170; ta=np.linspace(gap,A-gap,na); P=soft(np.stack([np.interp(ta,arc,P0[:,k]) for k in range(3)],1),6)
    o=P-ax; o[:,2]=0; o/=np.linalg.norm(o,axis=1)[:,None]; z=np.array([0,0,1.]); e=np.minimum(ta,A-ta); W=back+(point-back)*np.exp(-(e/5.)**2)
    rise=stand*(.35+.65*np.clip(e/7,0,1)); top=P+z*rise[:,None]-o*(.3*rise/stand)[:,None]      # the stand drops toward centre front
    def land(w):      # where the fall touches the body, w cm from the neck seam
        ash=np.clip(ta+np.where(ta<A/2,1,-1)*spread*(w/W)*np.exp(-(e/5.)**2),0,A); i=np.clip(np.searchsorted(arc,ash),0,m-1); q=Q[i]+NN[i]*w[:,None]; out=np.zeros((na,3))
        for pn in ("front","back"):
            k=PN[i]==pn
            if k.any(): p3,n3=S(pn,q[k]); out[k]=p3+n3*.45
        return soft(out,10)
    L2=land(W); L1=land(W*.5); rows=[P*(1-r)+top*r for r in np.linspace(0,1,6)]; c1=top+z*.6+o*.8; c2=L1+o*.4+z*.5
    for r in np.linspace(0,1,18)[1:]: rows.append((1-r)**3*top+3*(1-r)**2*r*c1+3*(1-r)*r*r*c2+r**3*L2)
    G=np.stack(rows,1); v=np.r_[0,np.cumsum(np.linalg.norm(np.diff(G,axis=1),axis=2).mean(0))]; u=ta-A/2
    UV=np.stack([np.repeat(u[:,None],len(v),1),np.repeat(-v[None],na,0)],-1).reshape(-1,2); X=G.reshape(-1,3); T=grid_tris(na,len(v))
    if (make.normals(X,T).reshape(na,-1,3)[:,-3]*o).sum()<0: T=T[:,::-1]      # the visible side of the fall is the outside
    a=UV[T[0,1]]-UV[T[0,0]]; c=UV[T[0,2]]-UV[T[0,0]]
    if a[0]*c[1]-a[1]*c[0]<0: UV=UV*[-1,1]
    p=rect(name,-abs(u).max(),-v[-1],abs(u).max(),0.); p.mat=mat; return p,X,T,UV

def box(c,a,b,n,sa,sb,sn):
    V=np.array([c+a*x*sa+b*y*sb+n*w*sn for x in (-1,1) for y in (-1,1) for w in (-1,1)]); return V,np.array([(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(0,2,6),(0,6,4),(1,5,7),(1,7,3)])
def add(store,V,F): store[1].append(F+sum(map(len,store[0]))); store[0].append(V)
def disc(c,n,r,h,k=22):
    a=np.cross(n,[.3,.2,1.]); a/=np.linalg.norm(a); b=np.cross(n,a); an=np.linspace(0,2*np.pi,k,endpoint=False); rings=[(r,-.05),(r,h*.7),(r*.88,h),(r*.62,h*.82),(.001,h*.86)]
    V=np.concatenate([c+np.outer(np.cos(an),a)*q+np.outer(np.sin(an),b)*q+n*w for q,w in rings]); F=[]
    for i in range(len(rings)-1):
        for j in range(k): x,y=i*k+j,i*k+(j+1)%k; F+=[(x,y,x+k),(y,y+k,x+k)]
    return V,np.array(F)

def zipper(S,path,trim,metal,width=1.2):
    """path: [(panel, [(u,v)...])] from bottom to top along centre front. The tape follows the cloth, teeth and puller sit on it."""
    R,Nn=[],[]
    for c in np.linspace(-width,width,5):
        pts,nn=zip(*[S(pn,np.asarray(qs,float)+[c,0],.10) for pn,qs in path]); R.append(np.concatenate(pts)); Nn.append(np.concatenate(nn))
    R=np.stack(R,1); Nn=np.stack(Nn,1); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(R[:,2],axis=0),axis=1))]; keep=np.r_[True,np.diff(d)>1e-3]; R,Nn,d=R[keep],Nn[keep],d[keep]
    n=int(d[-1]/.25); q=np.linspace(0,d[-1],n); f=lambda a:np.stack([np.stack([np.interp(q,d,a[:,j,k]) for k in range(3)],1) for j in range(5)],1); R,Nn=soft(f(R),8),soft(f(Nn),14); Nn/=np.linalg.norm(Nn,axis=2)[:,:,None]
    V=R.reshape(-1,3); T=grid_tris(n,5)
    if (make.normals(V,T)*Nn.reshape(-1,3)).sum()<0: T=T[:,::-1]
    add(trim,V,T); mid,mn=R[:,2],Nn[:,2]; tg=np.gradient(mid,axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]; sd=np.cross(tg,mn)
    for i in range(1,n-1): add(metal,*box(mid[i]+mn[i]*.07+sd[i]*(.12 if i%2 else -.12),tg[i],sd[i],mn[i],.085,.17,.07))
    i=n-5; add(metal,*box(mid[i]+mn[i]*.2,tg[i],sd[i],mn[i],.5,.36,.17)); j=i-6; add(metal,*box(mid[j]+mn[j]*.22,tg[j],sd[j],mn[j],1.05,.22,.05))
