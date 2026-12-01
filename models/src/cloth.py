"""Cloth solver: XPBD on the GPU (Warp). Units: cm, g, s. Front = -Y, up = +Z, z=0 at the neck/shoulder point."""
import numpy as np, warp as wp
from scipy.interpolate import PchipInterpolator
import scipy.sparse as sp
wp.config.quiet = True
wp.init()
DEV = "cuda:0" if wp.is_cuda_available() else "cpu"

# ---- body (invisible mannequin): z, half width, half depth, y centre
# Lean athletic torso, size M (never shown): broad shoulders and chest (~101 cm), slim waist (~80) and hips (~94), so cloth hangs from the chest and falls in slightly.
TORSO = np.array([
 [-110,14.8,8.9,0.6],[-85,17.4,9.6,0.7],[-72,18.4,10.0,0.2],[-62,18.1,9.8,0.0],[-52,17.0,9.2,-0.2],[-43,16.5,8.8,-0.3],[-35,17.4,9.2,-0.2],
 [-27,19.6,10.2,0.0],[-20,21.4,11.0,0.1],[-15,20.5,10.7,0.4],[-11,18.3,9.8,0.8],[-7,15.5,8.4,1.1],[-4,11.8,7.2,1.1],[-1.5,8.1,6.6,0.8],[2,6.5,6.1,0.2],[8,6.0,5.9,-0.8],[14,5.6,5.6,-1.2]])
# Loose garments hang past the waist, so under them the sides run nearly straight; the stomach stays flat. z: half width, half depth.
STRAIGHT = {-110:(17.0,9.0),-85:(20.6,9.2),-72:(21.4,9.4),-62:(21.3,9.2),-52:(20.8,8.9),-43:(20.4,8.8),-35:(20.4,9.2),-27:(20.8,10.0)}
TAPER = 0.      # 1 = fitted garment that shows the waist, 0 = loose
ZT = np.arange(-110, 14.01, 1.0)
DROP = .35      # how much of the form's size reaches the waist: 0 = lean, 1 = straight and boxy
def make_tab(form):
    """form = chest half width of the body in cm (21 = size M/L); scales the torso below the shoulders"""
    t = TORSO.copy(); k = form/20.8
    for r in t:
        if r[0] in STRAIGHT: r[1:3] = TAPER*r[1:3]+(1-TAPER)*np.array(STRAIGHT[r[0]])
    w = np.clip((-t[:,0]-8)/10, 0, 1)*(1-(1-DROP)*np.clip((-t[:,0]-26)/14, 0, 1)); t[:,1] *= 1+(k-1)*w; t[:,2] *= 1+(k-1)*w*.5      # a bigger form widens the chest, not the waist
    return np.stack([PchipInterpolator(t[:,0], t[:,i])(ZT) for i in (1,2,3)], 1).astype(np.float32)

@wp.func
def smin(a: float, b: float, k: float):
    h = wp.max(k - wp.abs(a - b), 0.0) / k
    return wp.min(a, b) - h*h*k*0.25

@wp.func
def cone(p: wp.vec3, a: wp.vec3, b: wp.vec3, ra: float, rb: float):
    ab = b - a
    t = wp.clamp(wp.dot(p - a, ab)/wp.dot(ab, ab), 0.0, 1.0)
    return wp.length(p - a - ab*t) - (ra + (rb - ra)*t)

@wp.func
def body_sdf(p0: wp.vec3, tab: wp.array(dtype=wp.vec3), arm: float, head: float):
    p = wp.vec3(wp.abs(p0[0]), p0[1], p0[2])
    f = wp.clamp(p[2] + 110.0, 0.0, 123.99)
    i = int(f)
    t = f - float(i)
    r = tab[i]*(1.0-t) + tab[i+1]*t
    x = p[0]/r[0]
    y = wp.abs(p[1]-r[2])/r[1]
    e = wp.pow(wp.pow(x+1e-4,2.35)+wp.pow(y+1e-4,2.35), 1.0/2.35)
    d = (e - 1.0)*wp.min(r[0], r[1])
    d = smin(d, cone(p, wp.vec3(4.6,-6.4,-18.5), wp.vec3(10.5,-5.6,-16.5), 4.6, 4.2), 5.0)     # pecs
    d = smin(d, cone(p, wp.vec3(7.5,6.6,-12.5), wp.vec3(9.5,7.2,-24.0), 4.0, 3.6), 5.0)        # shoulder blades
    d = smin(d, cone(p, wp.vec3(7.4,4.6,-66.0), wp.vec3(7.8,4.8,-72.0), 6.2, 6.2), 5.0)        # seat
    if p[2] > 14.0:
        d = wp.max(d, p[2]-14.0)
    j = wp.vec3(17.6, 0.9, -9.0)
    ad = wp.vec3(wp.sin(arm), 0.0, -wp.cos(arm))
    el = j + ad*28.0
    b = wp.clamp((1.0-arm)/0.5, 0.0, 1.0)   # forearm is straight while sewing, relaxed afterwards
    fa = arm - 0.14*b
    wr = el + wp.normalize(wp.vec3(wp.sin(fa), -0.2*b, -wp.cos(fa)))*27.0
    d = smin(d, cone(p, wp.vec3(6.0,1.0,-4.4), wp.vec3(16.8,0.9,-8.3), 4.2, 4.4), 3.5)
    d = smin(d, cone(p, j, el, 4.7, 4.3), 2.5)
    d = smin(d, cone(p, el, wr, 4.4, 2.9), 4.0)
    if head > 0.0:
        q = p - wp.vec3(0.0, -1.4, 15.5)
        k = wp.vec3(q[0]/9.6, q[1]/11.6, q[2]/12.2)
        d = smin(d, (wp.length(k)-1.0)*9.6, 5.0)
    return d

@wp.func
def sdf_n(p: wp.vec3, tab: wp.array(dtype=wp.vec3), arm: float, head: float):
    e = 0.15
    return wp.vec3(
     body_sdf(p+wp.vec3(e,0.,0.),tab,arm,head)-body_sdf(p-wp.vec3(e,0.,0.),tab,arm,head),
     body_sdf(p+wp.vec3(0.,e,0.),tab,arm,head)-body_sdf(p-wp.vec3(0.,e,0.),tab,arm,head),
     body_sdf(p+wp.vec3(0.,0.,e),tab,arm,head)-body_sdf(p-wp.vec3(0.,0.,e),tab,arm,head))/(2.0*e)

@wp.kernel
def predict(x: wp.array(dtype=wp.vec3), p: wp.array(dtype=wp.vec3), v: wp.array(dtype=wp.vec3), g: float, dt: float, damp: float):
    i = wp.tid()
    vv = (v[i] + wp.vec3(0.,0.,-g*dt))*damp
    l = wp.length(vv)
    if l > 300.0:
        vv = vv*(300.0/l)
    p[i] = x[i]
    x[i] = x[i] + vv*dt

@wp.kernel
def finish(x: wp.array(dtype=wp.vec3), p: wp.array(dtype=wp.vec3), v: wp.array(dtype=wp.vec3), dt: float):
    i = wp.tid()
    v[i] = (x[i]-p[i])/dt

@wp.kernel
def edges_k(off: int, E: wp.array(dtype=wp.vec2i), L: wp.array(dtype=float), A: wp.array(dtype=float), w: wp.array(dtype=float),
          x: wp.array(dtype=wp.vec3), dt: float):
    c = off + wp.tid()
    i = E[c][0]
    j = E[c][1]
    d = x[i]-x[j]
    l = wp.length(d)
    if l < 1e-6:
        return
    s = (l - L[c])/(w[i]+w[j]+A[c]/(dt*dt))
    n = d/l
    x[i] = x[i] - n*(s*w[i])
    x[j] = x[j] + n*(s*w[j])

@wp.kernel
def bend_k(off: int, H: wp.array(dtype=wp.vec4i), K: wp.array(dtype=wp.vec4), A: wp.array(dtype=float), w: wp.array(dtype=float),
          x: wp.array(dtype=wp.vec3), dt: float):
    c = off + wp.tid()
    h = H[c]
    k = K[c]
    v = x[h[0]]*k[0]+x[h[1]]*k[1]+x[h[2]]*k[2]+x[h[3]]*k[3]
    W = w[h[0]]*k[0]*k[0]+w[h[1]]*k[1]*k[1]+w[h[2]]*k[2]*k[2]+w[h[3]]*k[3]*k[3]
    s = v/(W + A[c]/(dt*dt))
    x[h[0]] = x[h[0]] - s*(w[h[0]]*k[0])
    x[h[1]] = x[h[1]] - s*(w[h[1]]*k[1])
    x[h[2]] = x[h[2]] - s*(w[h[2]]*k[2])
    x[h[3]] = x[h[3]] - s*(w[h[3]]*k[3])

@wp.kernel
def body_k(x: wp.array(dtype=wp.vec3), p: wp.array(dtype=wp.vec3), tab: wp.array(dtype=wp.vec3), arm: float, head: float, th: float, mu: float, maxpush: float):
    i = wp.tid()
    d = body_sdf(x[i], tab, arm, head)
    if d > th + 1.0:
        return
    g = sdf_n(x[i], tab, arm, head)
    gl = wp.max(wp.length(g), 0.2)
    d = d/gl
    if d >= th:
        return
    n = g/gl
    push = wp.min(th-d, maxpush)
    x[i] = x[i] + n*push
    t = x[i]-p[i]
    t = t - n*wp.dot(t,n)
    tl = wp.length(t)
    if tl > 1e-7:
        x[i] = x[i] - t*wp.min(1.0, mu*push/tl)

@wp.kernel
def self_k(grid: wp.uint64, x: wp.array(dtype=wp.vec3), p: wp.array(dtype=wp.vec3), ptr: wp.array(dtype=int), nb: wp.array(dtype=int), r: float, dx: wp.array(dtype=wp.vec3)):
    i = wp.tid()
    q = wp.hash_grid_query(grid, x[i], r)
    j = int(0)
    s = wp.vec3(0.,0.,0.)
    c = int(0)
    while wp.hash_grid_query_next(q, j):
        if j == i:
            continue
        d = x[i]-x[j]
        l = wp.length(d)
        if l >= r or l < 1e-6:
            continue
        skip = int(0)
        for k in range(ptr[i], ptr[i+1]):
            if nb[k] == j:
                skip = 1
        if skip == 1:
            continue
        s = s + d/l*(0.5*(r-l))
        rel = (x[i]-p[i])-(x[j]-p[j])
        s = s - rel*0.05
        c += 1
    if c > 0:
        dx[i] = s/float(c)
    else:
        dx[i] = wp.vec3(0.,0.,0.)

@wp.kernel
def add_k(x: wp.array(dtype=wp.vec3), dx: wp.array(dtype=wp.vec3)):
    i = wp.tid()
    x[i] = x[i] + dx[i]

@wp.kernel
def sdf_k(x: wp.array(dtype=wp.vec3), tab: wp.array(dtype=wp.vec3), arm: float, head: float, out: wp.array(dtype=float)):
    i = wp.tid()
    out[i] = body_sdf(x[i], tab, arm, head)

def body_distance(X, arm_deg, head=0.0, form=21.):
    x = wp.array(X.astype(np.float32), dtype=wp.vec3, device=DEV)
    out = wp.zeros(len(X), dtype=float, device=DEV)
    wp.launch(sdf_k, len(X), [x, wp.array(make_tab(form), dtype=wp.vec3, device=DEV), float(np.radians(arm_deg)), head, out], device=DEV)
    return out.numpy()

def color(cons, n):
    used = [0]*n
    col = np.empty(len(cons), np.int32)
    for c, vs in enumerate(cons.tolist()):
        m = 0
        for v in vs: m |= used[v]
        k = ((~m) & (m+1)).bit_length()-1
        col[c] = k
        for v in vs: used[v] |= 1 << k
    o = np.argsort(col, kind="stable")
    return o, np.concatenate([[0], np.cumsum(np.bincount(col))])

def hinge_weights(T, EL):
    """Isometric bending (rest = flat) from rest edge lengths, so it also works across sewn seams."""
    em = {}
    for a,b,c in T.tolist():
        for i,j,k in ((a,b,c),(b,c,a),(c,a,b)):
            em.setdefault((min(i,j),max(i,j)), []).append(k)
    H, K, C = [], [], []
    def cot(a,b,c):  # cotangent of the angle opposite side a, and the area
        s=(a+b+c)/2; A=max(s*(s-a)*(s-b)*(s-c),1e-8)**.5
        return (b*b+c*c-a*a)/(4*A), A
    g = lambda i,j: EL[(min(i,j),max(i,j))]
    for (i,j), ks in em.items():
        if len(ks) != 2: continue
        k,l = ks
        e=g(i,j); ik=g(i,k); jk=g(j,k); il=g(i,l); jl=g(j,l)
        c0i,A0 = cot(jk,e,ik); c0j,_ = cot(ik,e,jk)
        c1i,A1 = cot(jl,e,il); c1j,_ = cot(il,e,jl)
        H.append((i,j,k,l)); K.append((c0j+c1j, c0i+c1i, -(c0i+c0j), -(c1i+c1j))); C.append(3/(A0+A1))
    return np.array(H,np.int32), np.array(K,np.float32), np.array(C)

def simulate(X, T, EL, kbend, kstretch, mass, stages, head=0.0, th=0.35, r_self=0.55, substeps=40, log=print, mu=0.35, form=21.):
    """kbend/kstretch/mass are per vertex. stages: dicts of frames, g=(from,to), arm=(deg,deg), damp, selfc."""
    n = len(X)
    E = np.array(list(EL.keys()), np.int32); L = np.array(list(EL.values()), np.float32)
    o, eoff = color(E, n); E, L = E[o], L[o]
    EA = (1/np.minimum(kstretch[E[:,0]], kstretch[E[:,1]])).astype(np.float32)
    H, K, C = hinge_weights(T, EL)
    K = np.clip(K, -12, 12)
    o, hoff = color(H, n); H, K, C = H[o], K[o], C[o]
    HA = (1/(np.maximum(kbend[H[:,0]], kbend[H[:,1]])*C)).astype(np.float32)
    A = sp.coo_matrix((np.ones(len(E)), (E[:,0],E[:,1])), (n,n)).tocsr(); A = A + A.T + sp.eye(n)
    R = (A@A@A).tocsr()
    a = lambda q,t: wp.array(q, dtype=t, device=DEV)
    x=a(X.astype(np.float32),wp.vec3); p=wp.zeros_like(x); v=wp.zeros_like(x); dx=wp.zeros_like(x)
    w=a((1/mass).astype(np.float32),float); tab=a(make_tab(form),wp.vec3)
    E_,L_,EA_=a(E,wp.vec2i),a(L,float),a(EA,float); H_,K_,HA_=a(H,wp.vec4i),a(K,wp.vec4),a(HA,float)
    ptr,nb=a(R.indptr.astype(np.int32),int),a(R.indices.astype(np.int32),int)
    grid=wp.HashGrid(128,128,128,DEV)
    log(f"  sim: {n} verts, {len(E)} edges/{len(eoff)-1} colors, {len(H)} hinges/{len(hoff)-1} colors")
    dt=1/60/substeps
    for si,s in enumerate(stages):
        for f in range(s["frames"]):
            t=(f+1)/s["frames"]; t=t*t*(3-2*t)
            arm=float(np.radians(s["arm"][0]+(s["arm"][1]-s["arm"][0])*t)); g=float(s["g"][0]+(s["g"][1]-s["g"][0])*t)
            for k in range(substeps):
                wp.launch(predict,n,[x,p,v,g,dt,s["damp"]],device=DEV)
                for c in range(len(eoff)-1):
                    wp.launch(edges_k,int(eoff[c+1]-eoff[c]),[int(eoff[c]),E_,L_,EA_,w,x,dt],device=DEV)
                for c in range(len(hoff)-1):
                    wp.launch(bend_k,int(hoff[c+1]-hoff[c]),[int(hoff[c]),H_,K_,HA_,w,x,dt],device=DEV)
                if s["selfc"] and k%4==0:
                    if k%20==0: grid.build(x, 1.0)
                    wp.launch(self_k,n,[grid.id,x,p,ptr,nb,r_self,dx],device=DEV)
                    wp.launch(add_k,n,[x,dx],device=DEV)
                wp.launch(body_k,n,[x,p,tab,arm,head,th,mu,0.5],device=DEV)
                wp.launch(finish,n,[x,p,v,dt],device=DEV)
        q=x.numpy(); sp_=np.linalg.norm(v.numpy(),axis=1)
        l=np.linalg.norm(q[E[:,0]]-q[E[:,1]],axis=1)/L
        log(f"  stage {si}: speed mean {sp_.mean():.2f} cm/s, strain p1 {np.percentile(l,1):.3f} p50 {np.median(l):.3f} p99 {np.percentile(l,99):.3f} max {l.max():.2f}")
        bd=body_distance(q,s["arm"][1],head,form); wv=int(bd.argmin()); log(f"    deepest {bd.min():.2f} at {q[wv].round(0).tolist()}, inside: {(bd<-.3).sum()}")
        if not np.isfinite(q).all(): raise RuntimeError("simulation blew up")
    return x.numpy()
