"""Lanyards, modelled directly: lanyard (one hook), lanyard_double (two hooks, as worn), lanyard_detach (side-release buckle and a short strap). cm. Front = -Y.
Strap 25 mm x 900 mm (the 1 in size; Koozify, Lanyvo and iBetterPlus list 90 cm as standard), about 45 cm drop. Detachable: 40 cm drop plus a 7 cm strap (AMGS 400 + 70 mm; Lanyard Store 15.5 + 3 in).
Ends are folded through a D-ring (or the buckle bar) and riveted. Writes build/<name>.npz like make.py. Usage: python lanyard.py"""
import numpy as np, json, os
from scipy.interpolate import CubicSpline
import make
W, TH, FOLD = 2.5, .10, 2.8

def grid(nu,nv):
    i=np.arange(nu*nv).reshape(nu,nv); a,b,c,d=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel(); return np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)])
def unit(a): return a/np.linalg.norm(a,axis=-1,keepdims=True)
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def outward(X,T,c):
    q=X[T]; n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); keep=np.linalg.norm(n,axis=1)>1e-10; T,n,q=T[keep],n[keep],q[keep]; return X,(T[:,::-1] if (n*(q.mean(1)-c)).sum()<0 else T)
def blob(c,ax,half,e=.35,nu=32,nv=20):
    """rounded box: superellipsoid. ax = 3 unit vectors, half = half sizes"""
    u=np.linspace(-np.pi,np.pi,nu); v=np.linspace(-np.pi/2,np.pi/2,nv); U,V=np.meshgrid(u,v,indexing="ij"); p=lambda x,k: np.sign(x)*np.abs(x)**k
    L=np.stack([p(np.cos(V),e)*p(np.cos(U),e),p(np.cos(V),e)*p(np.sin(U),e),p(np.sin(V),e)],-1)*half; return outward((L@np.array(ax)+c).reshape(-1,3),grid(nu,nv),c)
def plate(c,ax,out,th,bev=.12):
    """flat part cut from an outline (x across, y down), with rounded edges. The outline must be visible from its centre."""
    P=np.array(out,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[P,P[:1]],axis=0),axis=1))]; s=np.linspace(0,d[-1],160,endpoint=False); P=np.stack([np.interp(s,d,np.r_[P,P[:1]][:,k]) for k in (0,1)],1)
    for _ in range(3): P=.25*np.roll(P,1,0)+.5*P+.25*np.roll(P,-1,0)
    t=np.roll(P,-1,0)-np.roll(P,1,0); n=unit(np.stack([t[:,1],-t[:,0]],1)); m=P.mean(0); n*=np.sign((n*(P-m)).sum())
    a=np.linspace(0,np.pi/2,6); rings=[(bev*(1-np.sin(x)),-th/2+bev*(1-np.cos(x))) for x in a[::1]]; prof=[(bev*(1-np.sin(x)),-th/2+bev*(1-np.cos(x))) for x in a]+[(bev*(1-np.sin(x)),th/2-bev*(1-np.cos(x))) for x in a[::-1]]
    prof=[(1e3,-th/2)]+prof+[(1e3,th/2)]; R=[]
    for o,z in prof: q=(m+(P-m)*.001 if o>100 else P-n*o); R.append(np.c_[q,np.full(len(q),z)])
    R=np.stack(R); R=np.concatenate([R,R[:,:1]],1); X=R.reshape(-1,3)[:,[0,2,1]]@np.array(ax)+c; return outward(X,grid(len(prof),R.shape[1]),c+np.array(ax[0])*m[0]+np.array(ax[2])*m[1])

def build(name):
    TOTAL=80. if name=="lanyard_detach" else 90.
    P_,T_,U_,M_=[],[],[],[]; panels={}; extra={"Metal":([],[]),"Trim":([],[])}; X_=np.array([1.,0,0]); down=np.array([0,0,-1.]); front=np.array([0,-1.,0])
    def add(kind,mesh): V,F=mesh; s=extra[kind]; s[1].append(F+sum(map(len,s[0]))); s[0].append(V)
    def ribbon(panel,path,nrm,u0):
        """path: centre line. nrm: outward. The printed side faces nrm, u runs along the path from u0."""
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; n=int(d[-1]/.16); q=np.linspace(0,d[-1],n); f=lambda a: np.stack([np.interp(q,d,a[:,k]) for k in range(3)],1); path,nrm=f(path),f(nrm)
        for _ in range(4): nrm[1:-1]=.25*nrm[:-2]+.5*nrm[1:-1]+.25*nrm[2:]
        t=unit(np.gradient(path,axis=0)); nn=unit(nrm-t*(nrm*t).sum(1)[:,None]); v=np.cross(nn,t); k=np.linspace(-1,1,15)*W/2
        X=path[:,None]+v[:,None]*k[None,:,None]+nn[:,None]*(.018*np.sin(q*1.1+1)[:,None]*(k/W*2)[None]**2)[:,:,None]; UV=np.stack([np.repeat((q+u0)[:,None],len(k),1),np.repeat(k[None],n,0)],-1); X=X.reshape(-1,3); T=grid(n,len(k)); N=np.repeat(nn,len(k),0); p=X[T]
        if (np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])*N[T[:,0]]).sum()<0: T=T[:,::-1]
        e0=np.abs(np.abs(np.tile(k,n))-W/2); th=TH*np.where(e0<.02,.45,1)*np.where(np.abs(e0-.36)<.12,.86,1); base=sum(map(len,P_)); m=len(X); P_.append(np.concatenate([X+N*(th/2)[:,None],X-N*(th/2)[:,None]]))      # thin selvedge, a faint line inside it
        e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); ky=np.sort(e,1); _,inv,c=np.unique(ky,axis=0,return_inverse=True,return_counts=True); b=e[c[inv.ravel()]==1]
        rim=np.concatenate([np.stack([b[:,1],b[:,0],b[:,0]+m],1),np.stack([b[:,1],b[:,0]+m,b[:,1]+m],1)]); tt=np.concatenate([T,T[:,::-1]+m,rim]); u2=UV.reshape(-1,2); other={"strap_l":"strap_r","strap_r":"strap_l"}.get(panel,panel); ui=u2*[-1,1]+([0,0] if other!=panel else [2*u0+q[-1],0])      # the inside carries the same ribbon run backwards, so it reads the right way round and passes the neck without a break
        k2=len(T); T_.append(tt+base); M_.append(np.zeros(len(tt),int)); oth=np.concatenate([u2,u2])[rim]
        U_.append((u2[T],panel)); U_.append((ui[T[:,::-1]],other)); U_.append((oth,panel))
        for n_,u_ in ((panel,u2),(other,ui)): panels[n_]=np.concatenate([u_]+([panels[n_]] if n_ in panels else []))
    def fold(p,d,n,depth,back=FOLD,m=26):
        """the strap end turns round a bar at p and comes back up behind. depth = distance between the two layers"""
        a=np.linspace(0,np.pi,m); r=depth/2; c=p-n*r; arc=c+n*(r*np.cos(a))[:,None]+d*(r*np.sin(a))[:,None]; up=arc[-1]-d*np.linspace(0,back,30)[1:,None]; na=n*np.cos(a)[:,None]+d*np.sin(a)[:,None]
        return np.concatenate([arc[1:],up]),np.concatenate([na[1:],np.tile(-n,(len(up),1))])
    def rivet(p,n): s=unit(np.cross(n,down)); add("Metal",blob(p+n*.03,[s,np.cross(n,s),n],np.array([.42,.42,.13]),.95,40,24)); add("Metal",blob(p+n*.02,[s,np.cross(n,s),n],np.array([.5,.5,.05]),.9,40,12))
    def bar_ring(p,d,n):
        """D-ring hanging from the fold at p: bar inside the fold, half-round below"""
        s=unit(np.cross(d,n)); a=np.linspace(0,np.pi,44); w=W/2+.22; half=[p+s*w*np.cos(x)+d*(1.15*np.sin(x)) for x in a]; add("Metal",make.tube_mesh(half,.125,12)); add("Metal",make.tube_mesh([p-s*w,p-s*w*.5,p+s*w*.5,p+s*w],.125,12)); return p+d*1.15
    def hook(top,d,n,tilt=.05):
        """swivel trigger hook hanging from the ring at `top`. 3.9 cm"""
        s=unit(np.cross(d,n)); d=unit(d+s*tilt); s=unit(np.cross(d,n)); ax=[s,n,d]; at=lambda a,b,c=0.: top+s*a+d*b+n*c
        add("Metal",make.tube_mesh([at(.24*np.cos(x),.02+.26*np.sin(x),0) for x in np.linspace(0,2*np.pi,26)],.1,10)); add("Metal",blob(at(0,.52),ax,np.array([.3,.28,.16]),.7)); add("Metal",make.tube_mesh([at(0,.55),at(0,.85)],.15,14)); add("Metal",blob(at(0,.98),ax,np.array([.42,.26,.2]),.55))
        body=[(-.05,1.05),(-.45,1.35),(-.72,1.9),(-.74,2.55),(-.55,3.2),(-.2,3.65),(.1,3.72),(.4,3.5),(.6,3.0),(.66,2.55)]; add("Metal",make.tube_mesh([at(*q) for q in body],.17,14)); add("Metal",make.tube_mesh([at(.0,1.0),at(.38,1.2),at(.56,1.55)],.2,14))
        add("Metal",make.tube_mesh([at(.54,1.5),at(.62,2.0),at(.66,2.62)],.13,12)); add("Metal",make.tube_mesh([at(.5,1.55),at(.8,1.45),at(.98,1.2)],.12,12)); add("Metal",blob(at(.98,1.16),ax,np.array([.16,.2,.16]),.8))      # gate with its thumb lever
    def end(p,d,n,depth): rivet(p-d*1.45+n*(TH/2),n); return bar_ring(p-n*depth/2+d*.0,d,n)

    if name=="lanyard_double":      # worn: flat on the chest, over the shoulders, round the back of the neck
        def half(zb):
            pts=np.array([(-4.4,-7.0,zb),(-4.5,-7.15,zb*.8),(-4.9,-7.5,zb*.55),(-5.6,-7.4,zb*.33),(-6.5,-6.3,-6.2),(-7.0,-3.9,-1.8),(-6.6,-.8,.6),(-5.2,2.4,1.5),(-2.9,4.3,1.9),(0,5.0,2.1)])
            s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; p=CubicSpline(s,pts,bc_type=((2,np.zeros(3)),(1,np.array([1.,0,0]))))(np.linspace(0,s[-1],500)); return p,np.linalg.norm(np.diff(p,axis=0),axis=1).sum()
        lo,hi=-70.,-15.
        for _ in range(50):
            m=(lo+hi)/2; lo,hi=(m,hi) if half(m)[1]>TOTAL/2 else (lo,m)
        L,_=half(lo); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; g=TOTAL/2-d      # distance from the middle of the neck
        key=np.array([0,3.,6.5,9.5,13.,18.,24.,46.]); vec=np.array([(0,.90,.44),(0,.90,.44),(-.38,.66,.65),(-.62,.05,.80),(-.55,-.55,.62),(-.38,-.86,.30),(-.14,-.98,.06),(0,-1,0)]); NL=unit(np.stack([np.interp(g,key,vec[:,k]) for k in range(3)],1))
        for _ in range(60): NL[1:-1]=.25*NL[:-2]+.5*NL[1:-1]+.25*NL[2:]; NL[-1]=unit(NL[-2]*[0,1,1])
        tw=.05*np.sin(d*.22); NL=unit(NL+np.stack([tw,0*tw,0*tw],1)); R=L[::-1]*[-1,1,1]; NR=NL[::-1]*[-1,1,1]; dp=.34
        for side,(pth,nr,panel) in enumerate(((L,NL,"strap_l"),(R,NR,"strap_r"))):
            e=pth[0] if side==0 else pth[-1]; nn=front; dd=unit((pth[0]-pth[4]) if side==0 else (pth[-1]-pth[-5])); fp,fn=fold(e,dd,nn,dp)
            if side==0: ribbon(panel,np.concatenate([fp[::-1],pth]),np.concatenate([fn[::-1],nr]),-TOTAL/4-np.linalg.norm(np.diff(np.r_[[e],fp],axis=0),axis=1).sum())
            else: ribbon(panel,np.concatenate([pth,fp]),np.concatenate([nr,fn]),-TOTAL/4)
            hook(end(e,dd,nn,dp),dd,nn,-.04 if side else .04)
    else:      # hung from a peg: the front strap covers most of the back one, the loop opens near the top
        def loop(zb):
            q=lambda f: zb*f
            F=[(.02,-.11,zb),(.03,-.11,q(.93)),(-.12,-.16,q(.80)),(-.55,-.38,q(.64)),(-1.15,-.78,q(.46)),(-1.62,-1.15,q(.30)),(-1.55,-1.42,q(.16)),(-.95,-1.45,q(.07)),(-.38,-1.02,-.75),(0,0,0)]
            Bk=[(.42,1.0,-.8),(1.1,1.42,q(.075)),(1.75,1.38,q(.17)),(1.8,1.05,q(.31)),(1.3,.72,q(.47)),(.72,.36,q(.65)),(.2,.15,q(.80)),(.03,.11,q(.93)),(.02,.11,zb)]
            pts=np.array(F+Bk); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; k=len(F)-1; p=CubicSpline(s,pts,bc_type="natural")(np.linspace(0,s[-1],1200)); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; return p,d
        lo,hi=-70.,-15.
        for _ in range(50):
            m=(lo+hi)/2; lo,hi=(m,hi) if loop(m)[1][-1]>TOTAL else (lo,m)
        p,d=loop(lo); it=int(p[:,2].argmax()); g=d-d[it]      # signed distance from the top
        ph=np.interp(g,[-60,-4.6,-2.2,0,2.2,4.6,60],[-np.pi/2,-np.pi/2,-np.pi*.36,0,np.pi*.36,np.pi/2,np.pi/2]); wide=np.exp(-((np.abs(g)-13)/9)**2); tilt=np.where(g<0,-.42,-.36)*wide+.05*np.sin(d*.31)+.28*np.exp(-(g/3.5)**2)
        n0=np.stack([np.sin(tilt)*np.where(g<0,1,-1)*np.abs(np.sin(ph)),np.sin(ph)*np.cos(tilt),np.cos(ph)],1); n0[:,0]+=0*g
        for _ in range(40): n0[1:-1]=.25*n0[:-2]+.5*n0[1:-1]+.25*n0[2:]
        NN=unit(n0); z0=p[0,2]; dp=.62; mid=int(np.searchsorted(d,TOTAL/2)); L,NL,R,NR=p[:mid+1],NN[:mid+1],p[mid:],NN[mid:]; fp,fn=fold(L[0],down,front,dp)
        ribbon("strap_l",np.concatenate([fp[::-1],L]),np.concatenate([fn[::-1],NL]),-TOTAL/4-np.linalg.norm(np.diff(np.r_[L[:1],fp],axis=0),axis=1).sum()); ribbon("strap_r",R,NR,-TOTAL/4)
        e=L[0]
        if name=="lanyard": hook(end(e,down,front,dp),down,front)
        else:
            rivet(e-down*1.45+front*(TH/2),front); ax=[X_,front,down]; c=e-front*dp/2; add("Trim",blob(c,[X_,front,down],np.array([1.62,.17,.15]),.5))      # the bar inside the fold
            for s in (-1,1): add("Trim",blob(c+X_*s*1.52+down*.32,ax,np.array([.17,.26,.5]),.45))
            b=c+down*.62
            fem=[(-1.68,0),(1.68,0),(1.7,.5),(1.52,1.0),(1.3,1.35),(1.22,1.75),(1.36,2.15),(1.4,2.3),(-1.4,2.3),(-1.36,2.15),(-1.22,1.75),(-1.3,1.35),(-1.52,1.0),(-1.7,.5)]
            add("Trim",plate(b,ax,fem,.86,.2)); add("Trim",plate(b+front*.40,ax,[(-1.5,.12),(1.5,.12),(1.48,.42),(-1.48,.42)],.14,.06)); add("Trim",plate(b+front*.42+down*.95,ax,[(-.72,0),(.72,0),(.6,.95),(.3,1.1),(-.3,1.1),(-.6,.95)],.12,.05))
            for s in (-1,1): add("Trim",blob(b+X_*s*1.42+down*1.78,ax,np.array([.26,.24,.5]),.8))      # the two springs you press
            male=[(-1.3,2.28),(1.3,2.28),(1.4,2.55),(1.68,2.8),(1.7,3.45),(-1.7,3.45),(-1.68,2.8),(-1.4,2.55)]; add("Trim",plate(b,ax,male,.74,.18)); add("Trim",plate(b+front*.34,ax,[(-1.5,3.0),(1.5,3.0),(1.5,3.3),(-1.5,3.3)],.14,.06))
            for s in (-1,1): add("Trim",blob(b+X_*s*1.52+down*3.78,ax,np.array([.17,.26,.5]),.45))
            low=b+down*4.05; add("Trim",blob(low,[X_,front,down],np.array([1.62,.17,.15]),.5))
            # short strap, doubled: round the lower bar, down, round the D-ring and up behind
            tz=np.linspace(0,7.,60); tab=low+front*.31+down*tz[:,None]+front*(.10*np.sin(tz/7*np.pi))[:,None]; fp2,fn2=fold(tab[-1],down,front,.62,3.3); top_,tn=fold(tab[0],-down,front,.62,3.6)
            ribbon("tab",np.concatenate([top_[::-1],tab,fp2]),np.concatenate([tn[::-1],np.tile(front,(len(tab),1)),fn2]),-3.5-np.linalg.norm(np.diff(np.r_[tab[:1],top_],axis=0),axis=1).sum())
            hook(end(tab[-1],down,front,.62),down,front)

    class Q: pass
    objs=[]
    for n,u in panels.items():
        q=Q(); q.name=n; q.mat="fabric"; lo_,hi_=u.min(0),u.max(0); q.edges={"box":np.array([lo_,[hi_[0],lo_[1]],hi_,[lo_[0],hi_[1]],lo_])}; objs.append(q)
    pos,S=make.pack(objs); U=np.concatenate([(u+np.array(pos[n]))/S for u,n in U_]); ex={}
    for k,(V,F) in extra.items():
        if V: ex["XV_"+k]=np.concatenate(V); ex["X_"+k]=np.concatenate(F)
    np.savez(os.path.join(make.BUILD,name+".npz"),P=np.concatenate(P_),T=np.concatenate(T_),U=U,M=np.concatenate(M_),SV=np.zeros((0,3)),ST=np.zeros((0,3),int),S=S,**ex)
    meta=dict(name=name,fabric="ribbon",atlas_cm=float(S),panels={q.name:dict(material="fabric",offset_cm=list(map(float,pos[q.name])),bbox_cm=[float(x) for x in np.r_[q.edges["box"].min(0)+pos[q.name],q.edges["box"].max(0)+pos[q.name]]],outline_uv=np.round((q.edges["box"][:-1]+pos[q.name])/S,5).tolist()) for q in objs})
    json.dump(meta,open(os.path.join(make.BUILD,name+".json"),"w")); print(name,"atlas",round(S,1),{q.name:np.ptp(q.edges["box"],axis=0).round(1).tolist() for q in objs},"size",np.ptp(np.concatenate(P_),axis=0).round(1))
if __name__=="__main__":
    for n in ("lanyard","lanyard_double","lanyard_detach"): build(n)
