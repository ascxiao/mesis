"""python make.py tee  -> sews, drapes and finishes a garment into build/<name>.npz"""
import sys, json, time, os, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
import pattern, garments, cloth, details
BUILD=os.path.join(os.path.dirname(__file__),"..","build")

def weld(q): # ids for rows of q
    _,i=np.unique(np.round(q,5),axis=0,return_inverse=True); return i

def loop(X,T,UV):
    """One Loop subdivision; UVs are per corner and split at their flat midpoints."""
    n=len(X); E=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1); opp=np.concatenate([T[:,2],T[:,0],T[:,1]])
    U,inv,cnt=np.unique(E,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); m=len(U); bnd=cnt==1
    so=np.zeros((m,3)); np.add.at(so,inv,X[opp])
    mid=.5*(X[U[:,0]]+X[U[:,1]]); M=np.where(bnd[:,None],mid,.375*(X[U[:,0]]+X[U[:,1]])+.125*so)
    A=coo_matrix((np.ones(2*m),(np.r_[U[:,0],U[:,1]],np.r_[U[:,1],U[:,0]])),(n,n)).tocsr(); k=np.asarray(A.sum(1)).ravel()
    be=(3/8+np.cos(2*np.pi/np.maximum(k,3))/4)**2; be=(5/8-be)/np.maximum(k,1)
    Y=(1-k*be)[:,None]*X+be[:,None]*(A@X)
    b=U[bnd]; s=np.zeros((n,3)); np.add.at(s,b[:,0],X[b[:,1]]); np.add.at(s,b[:,1],X[b[:,0]]); bv=np.zeros(n,bool); bv[b.ravel()]=1
    Y[bv]=.75*X[bv]+.125*s[bv]
    f=len(T); e0,e1,e2=inv[:f]+n,inv[f:2*f]+n,inv[2*f:]+n; a,b_,c=T.T
    u0,u1,u2=UV[:,0],UV[:,1],UV[:,2]; m0,m1,m2=(u0+u1)/2,(u1+u2)/2,(u2+u0)/2
    nT=np.concatenate([np.stack(t,1) for t in ((a,e0,e2),(e0,b_,e1),(e2,e1,c),(e0,e1,e2))])
    nU=np.concatenate([np.stack(t,1) for t in ((u0,m0,m2),(m0,u1,m1),(m2,m1,u2),(m0,m1,m2))])
    return np.concatenate([Y,M]),nT,nU

def normals(X,T):
    fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); N=np.zeros_like(X)
    for k in range(3): np.add.at(N,T[:,k],fn)
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]

def polydist(P,poly):
    d,_=cKDTree(pattern.resample(poly,max(8,int(pattern.length(poly)/.1)))).query(P); return d

def locate(uvt,faces,Q):
    """barycentric lookup of flat points Q among triangles uvt[faces]"""
    F=uvt[faces]; _,nn=cKDTree(F.mean(1)).query(Q,k=24); best=np.full(len(Q),-1); bc=np.zeros((len(Q),3)); sc=np.full(len(Q),-1e9)
    for k in range(nn.shape[1]):
        t=F[nn[:,k]]; a=t[:,1]-t[:,0]; b=t[:,2]-t[:,0]; q=Q-t[:,0]; D=a[:,0]*b[:,1]-a[:,1]*b[:,0]
        w1=(q[:,0]*b[:,1]-q[:,1]*b[:,0])/D; w2=(a[:,0]*q[:,1]-a[:,1]*q[:,0])/D; w=np.stack([1-w1-w2,w1,w2],1); s=w.min(1)
        u=s>sc; best[u]=faces[nn[u,k]]; bc[u]=w[u]; sc[u]=s[u]
    return best,bc,sc

def tube_mesh(path,R,k=10):
    from scipy.interpolate import CubicSpline
    P=np.array(path); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    if len(P)>2: P=CubicSpline(d,P)(np.linspace(0,d[-1],max(30,int(d[-1]/.3))))
    tg=np.gradient(P,axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]; up=np.array([.31,.9,.3]); V=[]; n=len(P); F=[]
    for p,t in zip(P,tg):
        a=np.cross(t,up); a/=np.linalg.norm(a); b=np.cross(t,a); V+=[p+R*(np.cos(x)*a+np.sin(x)*b) for x in np.linspace(0,2*np.pi,k,endpoint=False)]
    for i in range(n-1):
        for j in range(k):
            A=i*k+j; B=i*k+(j+1)%k; F+=[(A,B,A+k),(B,B+k,A+k)]
    for r,fl in ((0,1),(n-1,0)):
        m=len(V); V.append(P[r]); F+=[(m,r*k+(j+1)%k,r*k+j) if fl else (m,r*k+j,r*k+(j+1)%k) for j in range(k)]
    return np.array(V),np.array(F)

def pack(panels,gap=2.0):
    """shelf-pack panels (already real size) into a square; returns {name:(dx,dy)} and side in cm"""
    R=[]
    for p in panels:
        q=np.concatenate(list(p.edges.values())); R.append((p.name,q.min(0),q.max(0)-q.min(0)))
    order=sorted(R,key=lambda r:-r[2][1]); best=None
    for W in np.arange(max(r[2][0] for r in R)+2*gap,400,2):
        x=y=gap; sh=0; pos={}
        for n,lo,sz in order:
            if x+sz[0]+gap>W: x=gap; y+=sh+gap; sh=0
            pos[n]=(x-lo[0],y-lo[1]); x+=sz[0]+gap; sh=max(sh,sz[1])
        S=max(W,y+sh+gap)
        if best is None or S<best[1]-1e-6: best=(pos,S)
    return best

def run(name):
    g=garments.GARMENTS[name]; t0=time.time()
    cloth.DROP=g.get("drop",.35); cloth.TAPER=g.get("taper",0.)
    panels,seams,info=g["fn"](); print(name,{k:round(v,1) for k,v in info.items()})
    m=pattern.build(panels,seams,g["h"]); n=len(m["X"])
    rib=np.zeros(n,bool)
    for pi,p in enumerate(panels):
        if p.mat=="rib": rib[m["W"][m["PID"]==pi]]=1
    kb=np.where(rib,g["rib_bend"],g["bend"]).astype(float); ks=np.full(n,g.get("stretch",4e5))
    form=g["form"]; arm=g["arm"]; a0=g.get("arm0",58)
    hemv=[]
    for pn,en,w in g["hems"]:   # double layer at the hem: stiffer
        pl=[p for p in panels if p.name==pn][0].edges[en]; pi=[p.name for p in panels].index(pn); ids=np.where(m["PID"]==pi)[0]
        hemv.append(m["W"][ids[polydist(m["V2"][ids],pl)<w]])
    if hemv: kb[np.concatenate(hemv)]*=3
    # break the perfect symmetry so folds form the way real fabric does
    rng=np.random.default_rng(g.get("seed",4)); X0=m["X"].copy()
    for _ in range(14):
        k=rng.normal(size=3)*.16; X0+=np.outer(np.sin(X0@k+rng.uniform(0,6)),rng.normal(size=3))*.28
    EL=dict(m["EL"]); W=[(rng.normal(size=3)*.45,rng.uniform(0,6),rng.normal()) for _ in range(40)]   # uneven yarn tension -> natural small creases
    nz=sum(np.sin(m["X"]@k+f)*a for k,f,a in W); nz/=nz.std(); nz=np.clip(nz,-2,2)*g.get("crease",.012)
    for (i,j) in EL: EL[(i,j)]*=1+(0 if rib[i] or rib[j] else .5*(nz[i]+nz[j]))
    X=cloth.simulate(X0,m["T"],EL,kb,ks,m["area"]*g["gsm"]*1e-4,g.get("stages",lambda a0,arm:[
        dict(frames=90,g=(0,0),arm=(a0,a0),damp=.972,selfc=False),
        dict(frames=60,g=(0,981),arm=(a0,a0),damp=.994,selfc=True),
        dict(frames=70,g=(981,981),arm=(a0,62),damp=.9984,selfc=True),
        dict(frames=110,g=(981,981),arm=(62,arm-2),damp=.9988,selfc=True),
        dict(frames=60,g=(981,981),arm=(arm-2,arm),damp=.9988,selfc=True),
        dict(frames=150,g=(981,981),arm=(arm,arm),damp=.9984,selfc=True),
        dict(frames=50,g=(981,981),arm=(arm,arm),damp=.984,selfc=True)])(a0,arm),head=g.get("head",0.),mu=g.get("mu",.2),form=form)
    E=np.array(list(EL)); r=np.linalg.norm(X[E[:,0]]-X[E[:,1]],axis=1)/np.array(list(EL.values())); w=np.argsort(-r)[:400]; own=np.zeros(n,int); own[m["W"]]=m["PID"]
    tv=np.zeros(n,bool); tv[m["W"][np.isin(m["PID"],[k for k,q in enumerate(panels) if q.name in ("front","back","waistband")])]]=True
    Q=X[tv]; lo=Q[Q[:,2]<-35]; print(f"  SILHOUETTE width {np.ptp(lo[:,0]):.1f} x length {np.ptp(Q[:,2]):.1f} cm, ratio {np.ptp(Q[:,2])/np.ptp(lo[:,0]):.2f}")
    print("  most stretched:",{panels[k].name:int((own[E[w,0]]==k).sum()) for k in range(len(panels))}, "near", X[E[w,0]].mean(0).round(0).tolist(), "|x|",np.abs(X[E[w,0],0]).mean().round(0))
    d=cloth.body_distance(X,arm,g.get('head',0.),form); print("  deepest body penetration cm",round(float(d.min()),2))
    np.savez(os.path.join(BUILD,name+"_sim.npz"),X=X); print("  sim done",round(time.time()-t0,1),"s")
    finish(name,g,m,panels,seams,X)

def finish(name,g,m,panels,seams,X):
    T,UV,tp=m["T"],m["uv"],m["tp"]
    for _ in range(g.get("subdiv",1)): X,T,UV=loop(X,T,UV); tp=np.tile(tp,4)
    N=normals(X,T); panels=list(panels); names=[p.name for p in panels]
    for mk,host,(ou,ov) in g.get("patches",[]):      # patch pockets: their own panel, laid on the host surface
        p=mk(); q=pattern.build([p],[],.45); faces=np.where(tp==names.index(host))[0]
        fa,ba,sc=locate(UV,faces,q["V2"]+[ou,ov]); b3=ba[:,:,None]; base=(X[T[fa]]*b3).sum(1); nn=(N[T[fa]]*b3).sum(1); nn/=np.linalg.norm(nn,axis=1)[:,None]
        mine=hasattr(p,"sewn"); sewn=np.minimum.reduce([polydist(q["V2"],p.edges[k]) for k in (p.sewn if mine else ("top","bottom","sideL","sideR"))])
        Xp=base+nn*(g["t"]+.06+(g["t"]*1.7 if p.name.startswith("flap") else 0)+np.minimum(sewn,5)*(.03 if mine else .07))[:,None]; order=np.argsort(q["W"]); assert len(q["X"])==len(q["V2"])
        T=np.concatenate([T,q["T"]+len(X)]); X=np.concatenate([X,Xp[order]]); UV=np.concatenate([UV,q["uv"]]); tp=np.concatenate([tp,np.full(len(q["T"]),len(panels))]); panels.append(p); names.append(p.name)
    if g.get("fold"):
        p,Xc,Tc,Uc=details.fold_collar(details.Surf(X,T,UV,tp,names),panels,**g["fold"]); T=np.concatenate([T,Tc+len(X)]); X=np.concatenate([X,Xc]); UV=np.concatenate([UV,Uc[Tc]]); tp=np.concatenate([tp,np.full(len(Tc),len(panels))]); panels.append(p); names.append(p.name)
    cl=g.get("close") or {}; lines=g.get("lines",[])
    N=normals(X,T); nv=len(X)
    # --- per-vertex relief measured in flat pattern space: seam grooves, folded hems, rib step
    disp=np.zeros(nv); thick=np.full(nv,g["t"])
    for pi,p in enumerate(panels):
        f=tp==pi; vid=T[f].ravel(); uv=UV[f].reshape(-1,2)
        if p.mat=="rib": thick[vid]=g["t"]*g.get("rib_thick",1.9)
        for a,b in seams:
            for pn,en in (a,b):
                if pn!=p.name: continue
                dd=polydist(uv,p.edges[en]); gr=g.get("groove",.13)
                r=np.where(dd<.12,-gr,np.where(dd<.75,gr*.22,0)); sel=dd<.75
                old=disp[vid[sel]]; disp[vid[sel]]=np.where((old<0)|(r[sel]<0),-gr,np.maximum(old,r[sel]))
        for pn,pl,_ in lines:      # seams inside a panel: yokes, shaping seams
            if pn==p.name: disp[vid]=np.where(polydist(uv,np.array(pl,float))<.12,-.10,disp[vid])
        w=cl.get("placket")
        if w and p.name in ("front","waistband") and p.mat=="fabric":      # overlapped centre front
            uc=np.abs(uv[:,0]-(0 if p.name=="front" else -cl["hw"]/2)); on=uv[:,1]>cl.get("end",-1e9); disp[vid]+=np.where((uc<w)&on,g["t"]*.9,0)-np.where((np.abs(uc-w)<.1)&on,.05,0)
        for pn,en,w in g["hems"]:
            if pn!=p.name: continue
            dd=polydist(uv,p.edges[en]); s=1/(1+np.exp(np.clip((dd-w)/.06,-40,40))); np.maximum.at(thick,vid,g["t"]*(1+.75*s))
    Xo=X+N*(disp+thick*.5)[:,None]; Xi=X+N*(disp*.6-thick*.5)[:,None]
    # --- rims
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); eu=np.concatenate([UV[:,[0,1]],UV[:,[1,2]],UV[:,[2,0]]]); et=np.tile(tp,3)
    key=np.sort(e,1); _,inv,cnt=np.unique(key,axis=0,return_inverse=True,return_counts=True); b=cnt[inv.ravel()]==1
    e,eu,et=e[b],eu[b],et[b]
    rimT=np.concatenate([np.stack([e[:,1],e[:,0],e[:,0]+nv],1),np.stack([e[:,1],e[:,0]+nv,e[:,1]+nv],1)])
    rimU=np.concatenate([np.stack([eu[:,1],eu[:,0],eu[:,0]],1),np.stack([eu[:,1],eu[:,0],eu[:,1]],1)]); rimP=np.tile(et,2)
    pos,S=pack(panels); shift=np.array([pos[n] for n in names])
    ismr=np.array([p.mat=="rib" for p in panels])
    # material: 0 fabric, 1 rib, 2 inside, 3 inside rib
    P=np.concatenate([Xo,Xi]); FT=np.concatenate([T,T[:,::-1]+nv,rimT]); FU=np.concatenate([UV+shift[tp][:,None],(UV+shift[tp][:,None])[:,::-1],rimU+shift[rimP][:,None]])/S
    FM=np.concatenate([ismr[tp]*1,2+ismr[tp]*1,ismr[rimP]*1])
    # --- stitches: short thread capsules laid on the surface along offset lines
    SV,ST=[],[]; oN=normals(Xo,T)
    runs=[(pn,panels[names.index(pn)].edges[en],off,rows) for pn,en,off,rows in g["stitches"]]+[(pn,np.array(pl,float),.28,r) for pn,pl,r in lines]
    if cl: w=cl.get("placket",2.05)-.35; runs+=[("front",np.array([(s*w,cl.get("end",-cl["L"]+.3)+.25),(s*w,-cl["nd"]-.8)]),0.,1) for s in (-1,1)]+([("front",np.array([(-w,v),(w,v)]),0.,1) for v in (cl["end"]+.25,cl["end"]+1.9)] if "end" in cl else [])
    for pn,pl,off,rows in runs:
        pi=names.index(pn); faces=np.where(tp==pi)[0]
        for r in range(rows):
            q=pattern.resample(pl,max(20,int(pattern.length(pl)/.15))); tg=np.gradient(q,axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]
            q=q+np.stack([-tg[:,1],tg[:,0]],1)*(off+r*.5)      # inward for a CCW boundary
            c=pattern.resample(q,int(pattern.length(q)/.34)); A,Bp=c[:-1],c[:-1]+(c[1:]-c[:-1])*.8
            fa,ba,sa=locate(UV,faces,A); fb,bb,sb=locate(UV,faces,Bp); ok=(sa>-.02)&(sb>-.02)
            pa=(Xo[T[fa]]*ba[:,:,None]).sum(1)[ok]; pb=(Xo[T[fb]]*bb[:,:,None]).sum(1)[ok]; nn=(oN[T[fa]]*ba[:,:,None]).sum(1)[ok]
            nn/=np.linalg.norm(nn,axis=1)[:,None]; ax=pb-pa; L=np.linalg.norm(ax,axis=1)[:,None]; good=(L[:,0]>.1)&(L[:,0]<.5); pa,pb,nn,ax,L=pa[good],pb[good],nn[good],ax[good],L[good]
            ax=ax/L; sd=np.cross(nn,ax); R=.034; k=6; rings=[(-.0,.0,-.02),(.15,.85,.008),(.5,1.,.018),(.85,.85,.008),(1.,.0,-.02)]
            base=sum(len(v) for v in SV); V=[]
            for tt,rr,up in rings:
                for j in range(k):
                    an=2*np.pi*j/k; V.append(pa+ax*L*tt+nn*(up+R*rr*np.sin(an))+sd*(R*rr*np.cos(an)))
            V=np.stack(V,1); cnt_=len(V); SV.append(V.reshape(-1,3)); t=[]
            for ri in range(len(rings)-1):
                for j in range(k):
                    a=ri*k+j; b2=ri*k+(j+1)%k; t+=[(a,b2,a+k),(b2,b2+k,a+k)]
            t=np.array(t)[None]+np.arange(cnt_)[:,None,None]*len(rings)*k+base; ST.append(t.reshape(-1,3)[:,::-1])
    SV=np.concatenate(SV) if SV else np.zeros((0,3)); ST=np.concatenate(ST) if ST else np.zeros((0,3),int)
    ex={}
    if g.get("strings"):
        SP,ST2,EV,ET=[],[],[],[]
        fh=np.where(tp==names.index("front"))[0]
        for s,hn in ((1,"hood_l"),(-1,"hood_r")):
            hh=np.where(tp==names.index(hn))[0]
            def pt(fs,u,v,off):
                f,b_,_=locate(UV,fs,np.array([[u,v]])); n_=(oN[T[f]]*b_[:,:,None]).sum(1)[0]; n_/=np.linalg.norm(n_); return (Xo[T[f]]*b_[:,:,None]).sum(1)[0]+n_*off,n_
            eye,en=pt(hh,s*1.3,3.0,.02); low=panels[0].edges["neckR"][-1][1]
            path=[eye-en*.3,eye+en*.5]+[pt(fh,s*(2.2+.10*k+.5*np.sin(k*.45+s)),low-2.2-2.0*k,.36)[0] for k in range(11)]
            V,F=tube_mesh(path,.27); ST2.append(F+sum(map(len,SP))); SP.append(V)
            tipd=path[-1]-path[-2]; V,F=tube_mesh([path[-1]-tipd*.1,path[-1]+tipd*.9],.31); ET.append(F+sum(map(len,EV))); EV.append(V)
            a1=np.cross(en,[0,0,1.]); a1/=np.linalg.norm(a1); a2=np.cross(en,a1); ring=[eye+en*.06+.52*(np.cos(t)*a1+np.sin(t)*a2) for t in np.linspace(0,2*np.pi,25)]
            V,F=tube_mesh(ring,.13); ET.append(F+sum(map(len,EV))); EV.append(V)
        ex=dict(XV_Drawstrings=np.concatenate(SP),X_Drawstrings=np.concatenate(ST2),XV_Metal=np.concatenate(EV),X_Metal=np.concatenate(ET))
    if cl:
        c=cl
        S3=details.Surf(Xo,T,UV,tp,names); trim=([],[]); metal=([],[])
        if c["kind"]=="zip":
            ce=panels[names.index("collar")].edges["botF"]; details.zipper(S3,garments.cf_path(c,c.get("col",0),(ce[0][0]+ce[-1][0])/2),trim,metal if c.get("metal") else trim)
        else:
            bt=c["kind"]=="button"; store=metal if bt else trim; low=-c["L"]+(3.2 if c.get("band") else 4.); spots=[("front",(0,v)) for v in np.linspace(-c["nd"]-1.6,low,c["n"]-(1 if c.get("band") else 0))]
            if c.get("band"): spots.append(("waistband",(-c["hw"]/2,c["band"]/2)))
            if c.get("flaps"): spots+=[("flap_l",(0,-3.9)),("flap_r",(0,-3.9))]
            if c["kind"]=="polo": spots=[("front",(0,v)) for v in np.linspace(-c["nd"]-1.1,c["end"]+3.2,c["n"])]
            if bt: spots+=[(n,(0.,2.7)) for n in ("cuff_l","cuff_r")]
            for pn,q in spots: P3,n3=S3(pn,[q],.02); details.add(store,*details.disc(P3[0],n3[0],.85 if bt else .56 if c["kind"]=="polo" else .75,.22))
        for nm,s_ in (("Trim",trim),("Metal",metal)):
            if s_[0]: ex["XV_"+nm]=np.concatenate(s_[0]); ex["X_"+nm]=np.concatenate(s_[1])
    np.savez(os.path.join(BUILD,name+".npz"),**ex,P=P,T=FT,U=FU,M=FM,SV=SV,ST=ST,S=S)
    meta=dict(name=name,fabric=g.get("fabric","jersey"),atlas_cm=float(S),panels={p.name:dict(material=p.mat,offset_cm=list(map(float,shift[i])),
        bbox_cm=[float(v) for v in np.r_[np.concatenate(list(p.edges.values())).min(0)+shift[i],np.concatenate(list(p.edges.values())).max(0)+shift[i]]],
        outline_uv=np.round((np.concatenate([pattern.resample(q,24)[:-1] for q in p.edges.values()])+shift[i])/S,5).tolist()) for i,p in enumerate(panels)})
    json.dump(meta,open(os.path.join(BUILD,name+".json"),"w"))
    print(f"  mesh {len(P)} verts {len(FT)} tris, stitches {len(ST)} tris, atlas {S:.0f} cm")

if __name__=="__main__":
    for nm in sys.argv[1:]:
        if nm.endswith("!"):  # redo finishing only
            nm=nm[:-1]; g=garments.GARMENTS[nm]; p,s,_=g["fn"](); finish(nm,g,pattern.build(p,s,g["h"]),p,s,np.load(os.path.join(BUILD,nm+"_sim.npz"))["X"])
        else: run(nm)
