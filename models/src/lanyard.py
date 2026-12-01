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

def sweep(P,r,n,flat=1.,closed=False,k=18):
    """round bar along a flat path P (lying square to n). r: radius, a number or one per point. flat: thickness along n compared with across. Open ends are rounded."""
    P=np.array(P,float); m=len(P); r=np.broadcast_to(np.asarray(r,float),(m,)).copy(); t=unit(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else unit(np.gradient(P,axis=0))
    if not closed:
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
        for e,dist in ((0,d),(-1,d[-1]-d)): q=np.clip(dist/r[e],0,1); r=np.where(dist<r[e],r*np.sqrt(np.maximum(1-(1-q)**2,1e-4)),r)
    b=np.cross(n,t); an=np.linspace(0,2*np.pi,k+1); X=P[:,None]+(b[:,None]*np.cos(an)[None,:,None]+n[None,None]*flat*np.sin(an)[None,:,None])*r[:,None,None]
    if closed: X=np.concatenate([X,X[:1]]); P=np.concatenate([P,P[:1]])
    V=X.reshape(-1,3); T=grid(len(P),k+1); q=V[T]; c=np.repeat(P,k+1,0)[T].mean(1); N=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); good=np.linalg.norm(N,axis=1)>1e-12; T,N,q,c=T[good],N[good],q[good],c[good]
    return V,(T[:,::-1] if (N*(q.mean(1)-c)).sum()<0 else T)
def dense(pts,n=140):
    """smooth curve through a few points"""
    p=np.array(pts,float); t=np.r_[0,np.cumsum(np.sqrt(np.linalg.norm(np.diff(p,axis=0),axis=1)))]; q=CubicSpline(t,p)(np.linspace(0,t[-1],n*4)); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; u=np.linspace(0,d[-1],n); return np.stack([np.interp(u,d,q[:,k]) for k in range(q.shape[1])],1)
def lathe(c,d,s,n,prof,k=32):
    """turned part: prof = (radius, distance along d)"""
    p=dense(prof,60); an=np.linspace(0,2*np.pi,k+1); X=c+d[None,None]*p[:,1,None,None]+(s[None,None]*np.cos(an)[None,:,None]+n[None,None]*np.sin(an)[None,:,None])*np.maximum(p[:,0],1e-4)[:,None,None]; V=X.reshape(-1,3); T=grid(len(p),k+1); q=V[T]; N=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); good=np.linalg.norm(N,axis=1)>1e-12; T,N,q=T[good],N[good],q[good]; ax=c+d*((q.mean(1)-c)@d)[:,None]; return V,(T[:,::-1] if (N*(q.mean(1)-ax)).sum()<0 else T)

def build(name):
    TOTAL=80. if name=="lanyard_detach" else 90.
    P_,T_,U_,M_=[],[],[],[]; panels={}; extra={"Metal":([],[]),"Trim":([],[])}; X_=np.array([1.,0,0]); down=np.array([0,0,-1.]); front=np.array([0,-1.,0])
    def add(kind,mesh): V,F=mesh; s=extra[kind]; s[1].append(F+sum(map(len,s[0]))); s[0].append(V)
    def ribbon(panel,path,nrm,u0,seam=None,su=1):
        """path: centre line. nrm: outward. The printed side faces nrm, u runs along the path from u0 (backwards with su=-1). seam: the row that has no edge because more strap follows"""
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; n=int(d[-1]/(.16 if d[-1]>9 else .035)); q=np.linspace(0,d[-1],n); f=lambda a: np.stack([np.interp(q,d,a[:,k]) for k in range(3)],1); path,nrm=f(path),f(nrm)
        for _ in range(4): nrm[1:-1]=.25*nrm[:-2]+.5*nrm[1:-1]+.25*nrm[2:]
        t=unit(np.gradient(path,axis=0)); nn=unit(nrm-t*(nrm*t).sum(1)[:,None]); v=np.cross(nn,t); k=np.linspace(-1,1,15)*W/2
        X=path[:,None]+v[:,None]*k[None,:,None]+nn[:,None]*(.018*np.sin(q*1.1+1)[:,None]*(k/W*2)[None]**2)[:,:,None]; UV=np.stack([np.repeat((u0+su*q)[:,None],len(k),1),np.repeat(su*k[None],n,0)],-1); X=X.reshape(-1,3); T=grid(n,len(k)); N=np.repeat(nn,len(k),0); p=X[T]
        if (np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])*N[T[:,0]]).sum()<0: T=T[:,::-1]
        e0=np.abs(np.abs(np.tile(k,n))-W/2); th=TH*np.where(e0<.02,.45,1)*np.where(np.abs(e0-.36)<.12,.86,1); base=sum(map(len,P_)); m=len(X); P_.append(np.concatenate([X+N*(th/2)[:,None],X-N*(th/2)[:,None]]))      # thin selvedge, a faint line inside it
        e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); ky=np.sort(e,1); _,inv,c=np.unique(ky,axis=0,return_inverse=True,return_counts=True); b=e[c[inv.ravel()]==1]; row=b//len(k)
        if seam is not None: b=b[~((row==seam%n).all(1))]      # the other strap goes on here, no edge
        rim=np.concatenate([np.stack([b[:,1],b[:,0],b[:,0]+m],1),np.stack([b[:,1],b[:,0]+m,b[:,1]+m],1)]); tt=np.concatenate([T,T[:,::-1]+m,rim]); u2=UV.reshape(-1,2); ui=np.c_[2*u2[:,0].mean()-u2[:,0],u2[:,1]]      # the inside carries the same part of the design, the right way round
        k2=len(T); T_.append(tt+base); M_.append(np.zeros(len(tt),int)); oth=np.concatenate([u2,u2])[rim]
        U_.append((u2[T],panel)); U_.append((ui[T[:,::-1]],panel)); U_.append((oth,panel))
        for n_,u_ in ((panel,u2),): panels[n_]=np.concatenate([u_]+([panels[n_]] if n_ in panels else []))
    def fold(p,d,n,depth,back=FOLD,m=26):
        """the strap end turns round a bar at p and comes back up behind. depth = distance between the two layers"""
        a=np.linspace(0,np.pi,m); r=depth/2; c=p-n*r; arc=c+n*(r*np.cos(a))[:,None]+d*(r*np.sin(a))[:,None]; up=arc[-1]-d*np.linspace(0,back,30)[1:,None]; na=n*np.cos(a)[:,None]+d*np.sin(a)[:,None]
        return np.concatenate([arc[1:],up]),np.concatenate([na[1:],np.tile(-n,(len(up),1))])
    def rivet(p,n): s=unit(np.cross(n,down)); add("Metal",lathe(p,n,s,np.cross(n,s),[(.0,.17),(.16,.165),(.30,.14),(.40,.10),(.455,.06),(.50,.04),(.51,.0),(.49,-.03)],48))
    def bar_ring(p,d,n):
        """D-ring: the straight side lies in the fold, the bow hangs below"""
        s=unit(np.cross(d,n)); w=W/2+.24; t=np.linspace(0,np.pi,60); bow=[(w*np.cos(x),1.12*np.sin(x)) for x in t]; bar=[(x,0) for x in np.linspace(-w,w,30)[1:-1]]; q=np.array(bow+bar)
        for _ in range(5): q=.25*np.roll(q,1,0)+.5*q+.25*np.roll(q,-1,0)
        add("Metal",sweep([p+s*x+d*y for x,y in q],.1,n,closed=True)); return p+d*1.10
    def hook(top,d,n,tilt=.0):
        """swivel trigger hook: an eye round the D-ring, a turned swivel, a one-piece hook and a sprung gate with a thumb lever. 4 cm"""
        s=unit(np.cross(d,n)); d=unit(d+s*tilt); s=unit(np.cross(d,n)); at=lambda a,b,c=0.: top+s*a+d*b+n*c
        an=np.linspace(0,2*np.pi,40,endpoint=False); add("Metal",sweep([at(0,.10+.25*np.sin(x),.21*np.cos(x)) for x in an],.085,s,closed=True))      # the eye stands square to the ring, so it goes round its wire
        add("Metal",lathe(top,d,s,n,[(.0,.36),(.15,.40),(.17,.50),(.11,.58),(.11,.64),(.27,.70),(.30,.78),(.27,.86),(.13,.92),(.13,1.0),(.0,1.04)]))
        # hook: shoulders, down the left side, round the bottom, up to the tip on the right
        sh=dense([(.40,1.30),(.22,1.04),(-.02,.98),(-.28,1.08),(-.50,1.42),(-.62,1.95),(-.64,2.55),(-.54,3.15),(-.30,3.62),(.02,3.78),(.34,3.62),(.55,3.22),(.61,2.92)],200); u=np.linspace(0,1,len(sh)); r=np.interp(u,[0,.10,.2,.45,.7,.92,1],[.16,.20,.21,.175,.165,.15,.135]); add("Metal",sweep([at(x,y) for x,y in sh],r,n,.82))
        add("Metal",blob(at(.02,1.12),[s,n,d],np.array([.40,.17,.20]),.7))
        gate=dense([(.36,1.22),(.50,1.55),(.585,2.0),(.615,2.5),(.61,2.97)],80); add("Metal",sweep([at(x,y) for x,y in gate],np.interp(np.linspace(0,1,80),[0,.2,1],[.15,.125,.115]),n,.9))
        lev=dense([(.46,1.42),(.66,1.36),(.84,1.22),(.95,1.04)],50); add("Metal",sweep([at(x,y) for x,y in lev],np.interp(np.linspace(0,1,50),[0,.6,1],[.10,.105,.15]),n,1.15)); add("Metal",blob(at(.40,1.30),[s,d,n],np.array([.115,.115,.2]),.9,20,12))      # lever, and the pin the gate turns on
    def end(p,d,n,depth): rivet(p-d*1.45+n*(TH/2),n); rivet(p-d*1.45-n*(depth+TH/2),-n); return bar_ring(p-n*depth/2+d*(depth/2-TH/2-.155),d,n)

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
            ribbon(panel,pth,nr,-TOTAL/4,-1 if side==0 else 0); ribbon(panel,np.r_[[e],fp],np.r_[[nn],fn],-TOTAL/4 if side==0 else TOTAL/4,0,1 if side==0 else -1)
            hook(end(e,dd,nn,dp),down,front)
    else:      # hung from a peg: a drop-shaped loop, the same on both sides, turning from edge-on at the top to flat at the bottom where the two straps lie on each other
        pts=np.array([(0,0),(.95,.32),(1.72,1.4),(2.15,3.4),(2.25,6.5),(2.02,11),(1.5,17),(.9,24),(.42,30),(.14,36),(.06,40),(.06,44)])      # half width, depth below the top
        def side(k):
            q=pts.copy(); m=q[:,1]>6.5; q[m,1]=6.5+(q[m,1]-6.5)*k; t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; c=CubicSpline(t,q,bc_type=((1,np.array([1.,0])),(1,np.array([0,1.])))); u=np.linspace(0,t[-1],700); return c(u),c(u,1)
        def walk(k):
            p,d=side(k); w=p[:,1]; be=np.radians(150-60*smooth(1.,w[-1]*.74,w)); e=np.stack([np.cos(be),np.sin(be),0*be],1); n2=unit(np.stack([d[:,1],-d[:,0]],1)); X=e*p[:,:1]+down*w[:,None]; return X,unit(e*n2[:,:1]+down*n2[:,1:]),np.linalg.norm(np.diff(X,axis=0),axis=1).sum()
        lo,hi=.5,1.6
        for _ in range(50):
            m=(lo+hi)/2; lo,hi=(lo,m) if walk(m)[2]>TOTAL/2 else (m,hi)
        R,NR,_=walk(lo); L,NL=R[::-1]*[-1,-1,1],NR[::-1]*[-1,-1,1]; dp=.34; fp,fn=fold(L[0],down,front,dp)
        ribbon("strap_l",L,NL,-TOTAL/4,-1); ribbon("strap_l",np.r_[L[:1],fp],np.r_[[front],fn],-TOTAL/4,0); ribbon("strap_r",R[:-4],NR[:-4],-TOTAL/4,0)      # the back strap ends between the layers of the fold
        e=L[0]
        if name=="lanyard": hook(end(e,down,front,dp),down,front)
        else:
            rivet(e-down*1.45+front*(TH/2),front); rivet(e-down*1.45-front*(dp+TH/2),-front); ax=[X_,front,down]; c=e-front*dp/2; add("Trim",blob(c,[X_,front,down],np.array([1.62,.12,.12]),.6))      # the bar inside the fold
            for s in (-1,1): add("Trim",blob(c+X_*s*1.52+down*.32,ax,np.array([.17,.26,.5]),.45))
            b=c+down*.62
            fem=[(-1.68,0),(1.68,0),(1.7,.5),(1.52,1.0),(1.3,1.35),(1.22,1.75),(1.36,2.15),(1.4,2.3),(-1.4,2.3),(-1.36,2.15),(-1.22,1.75),(-1.3,1.35),(-1.52,1.0),(-1.7,.5)]
            add("Trim",plate(b,ax,fem,.86,.2)); add("Trim",plate(b+front*.40,ax,[(-1.5,.12),(1.5,.12),(1.48,.42),(-1.48,.42)],.14,.06)); add("Trim",plate(b+front*.42+down*.95,ax,[(-.72,0),(.72,0),(.6,.95),(.3,1.1),(-.3,1.1),(-.6,.95)],.12,.05))
            for s in (-1,1): add("Trim",blob(b+X_*s*1.42+down*1.78,ax,np.array([.26,.24,.5]),.8))      # the two springs you press
            male=[(-1.3,2.28),(1.3,2.28),(1.4,2.55),(1.68,2.8),(1.7,3.45),(-1.7,3.45),(-1.68,2.8),(-1.4,2.55)]; add("Trim",plate(b,ax,male,.74,.18)); add("Trim",plate(b+front*.34,ax,[(-1.5,3.0),(1.5,3.0),(1.5,3.3),(-1.5,3.3)],.14,.06))
            for s in (-1,1): add("Trim",blob(b+X_*s*1.52+down*3.78,ax,np.array([.17,.26,.5]),.45))
            low=b+down*4.05; add("Trim",blob(low,[X_,front,down],np.array([1.62,.12,.12]),.6))
            # short strap, doubled: round the lower bar, down, round the D-ring and up behind
            tz=np.linspace(0,7.,60); tab=low+front*(dp/2)+down*tz[:,None]; fp2,fn2=fold(tab[-1],down,front,dp,3.3); top_,tn=fold(tab[0],-down,front,dp,3.6)
            ribbon("tab",tab,np.tile(front,(len(tab),1)),-3.5); ribbon("tab",np.r_[tab[:1],top_],np.r_[[front],tn],-3.5,0); ribbon("tab",np.r_[tab[-1:],fp2],np.r_[[front],fn2],3.5,0,-1)
            hook(end(tab[-1],down,front,dp),down,front)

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
