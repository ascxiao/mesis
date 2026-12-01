"""A pair of crew socks on an unseen foot, modelled directly (knitted to shape, so no cloth sim). cm.
The left sock's outer side faces the front (-Y) with its toes to -X; the right sock stands behind it. Writes build/socks.npz like make.py."""
import numpy as np, json, os
from scipy.interpolate import PchipInterpolator
import make

# Side profile of a relaxed foot, toes pointing gently down. Rows: front of the leg / instep / top of the toes (x,z), calf / heel / sole (x,z), half width across.
PROF=np.array([
 [-4.75,33.0,  4.95,33.0, 4.75],[-4.60,28.5,  5.05,28.5, 4.75],[-4.20,23.5,  4.75,23.5, 4.45],[-3.65,18.0,  4.00,18.0, 3.85],[-3.45,13.5,  3.55,13.0, 3.50],
 [-3.95,10.6,  4.05, 9.0, 3.55],[-5.30, 8.5,  4.75, 5.6, 3.55],[-7.40, 6.9,  4.35, 2.2, 3.45],[-9.60, 5.7,  1.60, 0.35,3.50],[-11.9,4.6, -3.20, 0.25,3.75],
 [-14.2,3.55,-8.20,-.15,4.20],[-16.4,2.55,-12.2,-1.35,4.55],[-18.4,1.55,-15.4,-2.65,4.45],[-20.2,.35,-18.3,-3.75,3.85],[-21.6,-1.2,-20.4,-4.25,2.75],[-22.05,-2.9,-22.0,-3.1,.06]])
NT,NA=300,128; CUFF=5.2
t0=np.r_[0,np.cumsum(np.linalg.norm(np.diff((PROF[:,:2]+PROF[:,2:4])/2,axis=0),axis=1))]; t0/=t0[-1]
def prof():
    t=np.linspace(0,1,NT); c=[PchipInterpolator(t0,PROF[:,k])(t) for k in range(5)]
    for k in range(5):      # take the corners out of the interpolation, keep both ends
        for _ in range(30): c[k][1:-1]=.25*c[k][:-2]+.5*c[k][1:-1]+.25*c[k][2:]
    f,b,w=np.stack(c[:2],1),np.stack(c[2:4],1),c[4]; t1=.925; i=int(t1*(NT-1)); m,d=(f+b)/2,(b-f)/2      # round toe: a quarter circle instead of the last rows
    go=m[i]-m[i-6]; go/=np.linalg.norm(go); ph=np.clip((t-t[i])/(1-t[i]),0,1)*np.pi/2; k=np.arange(NT)>=i
    m[k]=m[i]+go*(2.5*np.sin(ph[k]))[:,None]; d[k]=d[i]*np.cos(ph[k])[:,None]; w[k]=w[i]*np.cos(ph[k]); return m-d,m+d,w
def rings(f,b,w,s):
    """s=+1 left sock (outer side -Y). Angle 0 = outer side, +90 = back/sole, 180 = inner side."""
    a=np.linspace(-np.pi,np.pi,NA+1); c=(f+b)/2; d=(b-f)/2; ex=2/2.15; ca,sa=np.cos(a),np.sin(a)
    X=c[:,None,0]+d[:,None,0]*np.sign(sa)*np.abs(sa)**ex; Z=c[:,None,1]+d[:,None,1]*np.sign(sa)*np.abs(sa)**ex; Y=-s*w[:,None]*np.sign(ca)*np.abs(ca)**ex
    Y=Y+np.interp(np.linspace(0,1,NT),[0,.55,.85,1],[0,0,.35,1.2])[:,None]*s      # feet curve in toward the big toe
    return np.stack([X,Y,Z],-1),a
def grid(nu,nv):
    i=np.arange(nu*nv).reshape(nu,nv); a,b,c,d=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel(); return np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)])

P_,T_,U_,M_=[],[],[],[]; panels={}; mats={}; regions={}
def shell(X,UV,panel,out,inn,th=.22,relief=None,rims=()):
    nu,nv=X.shape[:2]; V=X.reshape(-1,3); T=grid(nu,nv); q=V[T]; axis=X.mean(1).repeat(nv,0)[T[:,0]]; flip=(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])*(q.mean(1)-axis)).sum()<0
    if flip: T=T[:,::-1]
    N=make.normals(V,T).reshape(nu,nv,3); m=N[:,0]+N[:,-1]; m/=np.linalg.norm(m,axis=1)[:,None]; N[:,0]=N[:,-1]=m      # the two edges meet along the inner side
    N=N.reshape(-1,3); r=0 if relief is None else relief.reshape(-1,1); base=sum(map(len,P_)); n=len(V); P_.append(np.concatenate([V+N*(th/2+r),V-N*th/2])); rim=[]
    for row in rims:
        for j in range(nv-1):
            a,b=row*nv+j,row*nv+j+1; rim+=[(b,a,a+n),(b,a+n,b+n)] if (row==0)!=flip else [(a,b,b+n),(a,b+n,a+n)]
    tt=np.concatenate([T,T[:,::-1]+n]+([np.array(rim)] if rim else [])); T_.append(tt+base); U_.append((np.concatenate([UV.reshape(-1,2)]*2)[tt],panel)); M_.append(np.r_[np.full(len(T),out),np.full(len(T),inn),np.full(len(rim),out)]); panels[panel]=UV.reshape(-1,2)

def turn(X,deg,shift): a=np.radians(deg); c,s=np.cos(a),np.sin(a); return np.stack([X[...,0]*c-X[...,1]*s,X[...,0]*s+X[...,1]*c,X[...,2]],-1)+np.array(shift)
ti=np.linspace(0,1,NT)
for side,s,deg,shift in (("left",1,0,(-3.,-6.2,0)),("right",-1,0,(9.5,6.2,0))):
    f,b,w=prof(); X,a=rings(f,b,w,s)
    per=np.linalg.norm(np.diff(X,axis=1),axis=2); u=np.concatenate([np.zeros((NT,1)),np.cumsum(per,1)],1); u-=u[:,[NA//2]]; mid=X[:,NA//2]; v=-np.r_[0,np.cumsum(np.linalg.norm(np.diff(mid,axis=0),axis=1))]
    u=u if s>0 else -u; UV=np.stack([u,np.repeat(v[:,None],NA+1,1)],-1); k=int(np.searchsorted(-v,CUFF)); L="_"+side[0]; TT=np.repeat(ti[:,None],NA+1,1); AA=np.repeat(a[None],NT,0)
    # fine ribs down the leg, soft creases at the ankle, linked seams at heel and toe
    leg=np.clip((ti-.10)/.05,0,1)*np.clip((.46-ti)/.07,0,1); rel=.022*np.cos(AA*30)*leg[:,None]
    rel=rel+.10*np.exp(-((ti-.455)/.05)**2)[:,None]*np.clip(-np.sin(AA),0,1)**1.2*np.sin(TT*230+.8*np.cos(AA*2)+s)+.03*np.exp(-((ti-.40)/.07)**2)[:,None]*np.sin(TT*120+AA+s*2)
    toe_t,hc,hh=.845,.575,.105; back=np.abs(((AA-np.pi/2+np.pi)%(2*np.pi))-np.pi); heel=lambda t: np.pi*.48*np.sqrt(np.clip(1-((t-hc)/hh)**2,0,1))
    rel=rel-.045*np.exp(-((TT-toe_t)/.006)**2)-.04*np.exp(-((back-heel(TT))/.05)**2)*(np.abs(TT-hc)<hh)
    X=turn(X,deg,shift); shell(X[k:],UV[k:],side,0,2,relief=rel[k:]); mats[side]="fabric"; shell(X[:k+4],UV[:k+4],"cuff"+L,1,3,th=.36,rims=(0,k+3)); mats["cuff"+L]="rib"
    def iu(t,ang):
        r=t*(NT-1); i=int(r); q=r-i; return float(np.interp(ang,a,UV[i,:,0]*(1-q)+UV[min(i+1,NT-1),:,0]*q)),float(v[i]*(1-q)+v[min(i+1,NT-1)]*q)
    tr=hc-hh*np.cos(np.linspace(0,np.pi,90)); edge=lambda sg:[iu(t,np.clip(np.pi/2+sg*heel(t),-np.pi,np.pi)) for t in tr]
    i0=int(round(toe_t*(NT-1))); regions[side]=[[(round(x,3),round(y,3)) for x,y in q] for q in (edge(-1)+edge(1)[::-1],[(-30,float(v[i0])),(30,float(v[i0])),(30,float(v[-1])-3),(-30,float(v[-1])-3)])]

class Q: pass
objs=[]
for n,uv in panels.items():
    q=Q(); q.name=n; q.mat=mats[n]; lo,hi=uv.min(0),uv.max(0); q.edges={"box":np.array([lo,[hi[0],lo[1]],hi,[lo[0],hi[1]],lo])}; objs.append(q)
pos,S=make.pack(objs); U=np.concatenate([(u+np.array(pos[n]))/S for u,n in U_])
np.savez(os.path.join(make.BUILD,"socks.npz"),P=np.concatenate(P_),T=np.concatenate(T_),U=U,M=np.concatenate(M_),SV=np.zeros((0,3)),ST=np.zeros((0,3),int),S=S)
def outline(n): uv=panels[n].reshape(-1,NA+1,2); return np.concatenate([uv[:,0][::4],uv[-1:,::6][0],uv[:,-1][::-4],uv[:1,::-6][0]])
meta=dict(name="socks",fabric="jersey",atlas_cm=float(S),panels={n:dict(material=mats[n],offset_cm=list(map(float,pos[n])),bbox_cm=[float(x) for x in np.r_[panels[n].min(0)+pos[n],panels[n].max(0)+pos[n]]],outline_uv=np.round((outline(n)+pos[n])/S,5).tolist(),**({"regions":regions[n]} if n in regions else {})) for n in panels})
json.dump(meta,open(os.path.join(make.BUILD,"socks.json"),"w")); print("socks",len(np.concatenate(T_)),"tris atlas",round(S,1),{n:(np.ptp(u,axis=0).round(1)).tolist() for n,u in panels.items()},"size",np.ptp(np.concatenate(P_),axis=0).round(1))
