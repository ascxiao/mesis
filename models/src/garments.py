"""Garment sewing patterns (cm). Every panel is drawn as seen from outside the garment."""
import numpy as np
import details as D
from pattern import Panel, bez, line, length, mirror

J = np.array([17.6,0.9,-9.0])   # shoulder joint of the mannequin

def bodice(name, half, side, y0, lift, split=False):
    """half = right-hand outline from (0,hem) up to the neck centre: hem, side, arm, sh, neck"""
    s = 1 if side=="F" else -1
    R = half; e=[("hem", np.concatenate([mirror(R["hem"])[:-1], R["hem"]])), ("sideR",R["side"])]
    if R.get("arm") is not None: e.append(("armR",R["arm"]))
    e.append(("shR",R["sh"]))
    e+=[("neckR",R["neck"]),("neckL",mirror(R["neck"]))] if split else [("neck",np.concatenate([R["neck"],mirror(R["neck"])[1:]]))]
    e.append(("shL",mirror(R["sh"])))
    if R.get("arm") is not None: e.append(("armL",mirror(R["arm"])))
    e.append(("sideL",mirror(R["side"])))
    return Panel(name,e,lambda u,v:(s*u, s*y0, v+lift))

def half_outline(cw,hw,L,sw,slope,ah,nw,nd,scoop,ww,v=False):
    """cw chest/2, hw hem/2, L length, sw shoulder/2, ah armhole depth, nw neck/2, nd neck drop, scoop armhole inset"""
    tip=(sw,-slope); ua=(cw,-ah); hps=(nw,0.)
    return dict(hem=line((0,-L),(hw,-L)), side=bez((hw,-L),(hw-.1,-L*.82),(ww,-L*.66),ua) if ww else line((hw,-L),ua),
        arm=bez(ua,(cw-(cw-sw)*.55-scoop*.9,-ah+.2),(sw-scoop*1.35,-ah*.62-slope*.3),tip),
        sh=line(tip,hps), neck=bez(hps,(nw-.5,-nd*.34),(nw*.36,-nd*.74),(0.,-nd)) if v else bez(hps,(nw-.15,-nd*.62),(nw*.55,-nd),(0.,-nd)))

def arm_frame(s,deg):
    a=np.radians(deg); d=np.array([s*np.sin(a),0,-np.cos(a)]); e=np.array([s*np.cos(a),0,np.sin(a)])
    return J*[s,1,1],d,e

def sleeve(name,s,capf,capb,ch,SL,cuff,deg,lift,off=1.0,open_=True):
    """cap curve half widths solved so the cap length matches the armhole. Right half of the pattern = back for s=+1."""
    capR,capL=(capb,capf) if s>0 else (capf,capb)
    def half(target):
        lo,hi=4.,60.
        for _ in range(60):
            m=(lo+hi)/2; c=bez((m,0),(m*.52,0.),(m*.5,ch),(0,ch))
            if length(c)<target: lo=m
            else: hi=m
        return m,c
    mR,cR=half(capR); mL,cL=half(capL); cL=mirror(cL)
    bot=-(SL-ch)
    R=(mR+mL)/(2*np.pi)*1.12
    o,d,e=arm_frame(s,deg)
    def place(u,v):
        hw=(mR if u>0 else mL) if v>0 else cuff+((mR if u>0 else mL)-cuff)*(v-bot)/(-bot); f=u/hw*np.pi*.97; y=s*np.sin(f)   # u>0 is back for s=+1, front for s=-1
        return o+[0,0,lift*.6]+d*(ch-v+off)+R*(np.cos(f)*e+y*np.array([0,1,0]))
    return Panel(name,[("cuff",line((-cuff,bot),(cuff,bot))),("underR",line((cuff,bot),(mR,0))),("capR",cR),("capL",cL),("underL",line((-mL,0),(-cuff,bot)))],place), (mR+mL)

def collar(nF,nB,ratio,hgt,lift,r=9.,name="collar",mat="rib"):
    a,b=nF*ratio,nB*ratio; w=a+b; x0=-w/2
    def place(u,v):
        t=(u-x0)/w*2*np.pi          # starts at the wearer's right shoulder (-x), front first
        f=np.pi+t
        rr=r+.0
        return (rr*np.cos(f), rr*np.sin(f)*.95+ .5, v+lift)
    return Panel(name,[("botF",line((x0,0),(x0+a,0))),("botB",line((x0+a,0),(x0+w,0))),("endR",line((x0+w,0),(x0+w,hgt))),
        ("top",line((x0+w,hgt),(x0,hgt))),("endL",line((x0,hgt),(x0,0)))],place,mat)

def v_collar(nF,nB,ratio,hgt,lift,nd,theta,name="collar"):
    """rib for a V: starts and ends at centre front, mitred there. nF = one front half, theta = angle of the neckline to the centre line"""
    a,b=nF*ratio,nB*ratio; w=2*a+b; x0=-w/2; cut=hgt/np.tan(theta)
    def place(u,v):
        t=(u-x0)/w; f=-np.pi/2+t*2*np.pi; d=min(t,1-t)*w/a; return (9.*np.cos(f),9.*np.sin(f)*.95+.5,v+lift-nd*.75*max(0.,1-d))
    p=Panel(name,[("botFL",line((x0,0),(x0+a,0))),("botB",line((x0+a,0),(x0+a+b,0))),("botFR",line((x0+a+b,0),(x0+w,0))),("endR",line((x0+w,0),(x0+w-cut,hgt))),("top",line((x0+w-cut,hgt),(x0+cut,hgt))),("endL",line((x0+cut,hgt),(x0,0)))],place,"rib")
    p.shrink=(2*np.pi*hgt*.42/w,hgt); return p

def band(name,a,b,hgt,z,rx,ry,mat="rib"):
    """waistband: top edge sews to the front hem then the back hem"""
    w=a+b; x0=-w/2
    def place(u,v):
        f=np.pi+(u-x0)/w*2*np.pi; return (rx*np.cos(f),ry*np.sin(f),z+v-hgt)
    return Panel(name,[("bot",line((x0,0),(x0+w,0))),("endR",line((x0+w,0),(x0+w,hgt))),("topB",line((x0+w,hgt),(x0+a,hgt))),("topF",line((x0+a,hgt),(x0,hgt))),("endL",line((x0,hgt),(x0,0)))],place,mat)

def cuff(name,s,w,hgt,SL,deg,lift,R,mat="rib"):
    o,d,e=arm_frame(s,deg)
    def place(u,v):
        f=u/w*2*np.pi
        return o+[0,0,lift*.6]+d*(SL+1+hgt-v)+R*(np.cos(f)*e+s*np.sin(f)*np.array([0,1,0]))
    return Panel(name,[("bot",line((-w/2,0),(w/2,0))),("endR",line((w/2,0),(w/2,hgt))),("top",line((w/2,hgt),(-w/2,hgt))),("endL",line((-w/2,hgt),(-w/2,0)))],place,mat)

def arm_binding(name,s,lf,lb,ratio,hgt,deg,lift):
    A,B=(lf,lb) if s>0 else (lb,lf); A*=ratio; B*=ratio; w=A+B; x0=-w/2; o,d,e=arm_frame(s,deg)
    def place(u,v):
        f=(u-x0)/w*2*np.pi
        return o+[0,0,lift*.6-2]+d*(2+v)+11*(np.cos(f)*e-s*np.sin(f)*np.array([0,1,0])*s)
    return Panel(name,[("bot1",line((x0,0),(x0+A,0))),("bot2",line((x0+A,0),(x0+w,0))),("endR",line((x0+w,0),(x0+w,hgt))),("top",line((x0+w,hgt),(x0,hgt))),("endL",line((x0,hgt),(x0,0)))],place,"rib")

def hood(name,s,nf,nb,H,lift):
    """side panel of a two-piece hood. s=+1: wearer's left, front opening on the viewer's left"""
    w=nf+nb
    back=np.concatenate([bez((w,0),(w+3.6,8),(w+4.6,H*.60),(w-1.0,H*.82))[:-1],bez((w-1.0,H*.82),(w-6.5,H*1.04),(w-13,H*1.04),(0,H*.985))])
    if s>0: ed=[("botF",line((0,0),(nf,0))),("botB",line((nf,0),(w,0))),("crown",back),("face",line((0,H*.985),(0,0)))]
    else: ed=[("botB",mirror(line((nf,0),(w,0)))),("botF",mirror(line((0,0),(nf,0)))),("face",mirror(line((0,H*.985),(0,0)))),("crown",mirror(back))]
    return Panel(name,ed,lambda u,v:(s*14., -14+s*u*1.05, v+lift+1.5))

def top(cw=56,hw=53.5,ww=25.6,L=62,sw=46.5,slope=4.6,ah=26.0,nw=19.0,ndf=10.0,ndb=2.4,scoopf=2.2,scoopb=1.2,
        ch=10.0,SL=21,cuffw=18.5,deg=58,collar_h=2.0,collar_ratio=.90,cuff_h=0,cuff_w=0,band_h=0,band_ratio=.93,hood_h=0,sleeves=True,bind_h=0,lift=3.5,y0=15.,collar_mat="rib",cuff_mat="rib",band_mat="rib",flat=0.,v=False):
    """T-shirt block. Widths are flat-lay measurements like a size chart; L and SL exclude rib bands."""
    F=half_outline(cw/2,hw/2,L,sw/2,slope,ah,nw/2,ndf,scoopf,ww,v); B=half_outline(cw/2,hw/2,L,sw/2,slope,ah,nw/2,ndb,scoopb,ww)
    sp=bool(hood_h)
    P=[bodice("front",F,"F",-y0,lift,sp or v),bodice("back",B,"B",-y0,lift,sp)]
    S=[(("front","sideR"),("back","sideL")),(("front","sideL"),("back","sideR")),(("front","shR"),("back","shL")),(("front","shL"),("back","shR"))]
    info={}; lf,lb=length(F["arm"]),length(B["arm"]); info["armhole"]=lf+lb
    if sleeves:
        for n,s in (("sleeve_l",1),("sleeve_r",-1)):
            p,bw=sleeve(n,s,lf*1.01,lb*1.01,ch,SL,cuffw,deg,lift); P.append(p); info["bicep"]=bw/2
            S.append(((n,"underR"),(n,"underL")))
            if cuff_h:
                c="cuff"+n[-2:]; P.append(cuff(c,s,cuff_w*2,cuff_h,SL,deg,lift,bw/(2*np.pi)*1.1,cuff_mat)); S+=[((n,"cuff"),(c,"top")),((c,"endR"),(c,"endL"))]
        S+=[(("sleeve_l","capR"),("back","armL")),(("sleeve_l","capL"),("front","armR")),(("sleeve_r","capR"),("front","armL")),(("sleeve_r","capL"),("back","armR"))]
    if bind_h:
        for n,s in (("binding_l",1),("binding_r",-1)):
            P.append(arm_binding(n,s,lf,lb,.87,bind_h,deg,lift)); S.append(((n,"endR"),(n,"endL")))
        S+=[(("binding_l","bot1"),("front","armR")),(("binding_l","bot2"),("back","armL")),(("binding_r","bot1"),("back","armR")),(("binding_r","bot2"),("front","armL"))]
    hf,hb=length(F["neck"]),length(B["neck"]); info["neck"]=2*(hf+hb)
    if hood_h:
        P+=[hood("hood_l",1,hf,hb,hood_h,lift),hood("hood_r",-1,hf,hb,hood_h,lift)]
        S+=[(("hood_l","botF"),("front","neckR")),(("hood_l","botB"),("back","neckL")),(("hood_r","botB"),("back","neckR")),(("hood_r","botF"),("front","neckL")),(("hood_l","crown"),("hood_r","crown"))]
    elif v:
        P.append(v_collar(hf,2*hb,collar_ratio,collar_h,lift,ndf,np.arctan2(nw/2*.36,ndf*.26)*.9+.1))
        S+=[(("collar","botFL"),("front","neckR")),(("collar","botB"),("back","neck")),(("collar","botFR"),("front","neckL")),(("collar","endR"),("collar","endL"))]
    elif collar_h:
        P.append(collar(2*hf,2*hb,collar_ratio,collar_h,lift,mat=collar_mat))
        if flat: w_=(2*hf+2*hb)*collar_ratio; P[-1].shrink=(2*np.pi*collar_h*flat/w_,collar_h)
        S+=[(("collar","botF"),("front","neck")),(("collar","botB"),("back","neck")),(("collar","endR"),("collar","endL"))]
    if band_h:
        P.append(band("waistband",hw*band_ratio,hw*band_ratio,band_h,lift-L,hw*.5,13.,band_mat)); S+=[(("front","hem"),("waistband","topF")),(("back","hem"),("waistband","topB")),(("waistband","endR"),("waistband","endL"))]
    return P,S,info

def both(edge,*r): return [(n,edge,*r) for n in ("sleeve_l","sleeve_r")]
def fb(edge,*r): return [(n,edge,*r) for n in ("front","back")]
TEE_ST=fb("hem",2.1,2)+both("cuff",2.0,2)+fb("neck",.25,2); TEE_HEM=fb("hem",2.4)+both("cuff",2.3)
V_ST=[("front","neckR",.25,2),("front","neckL",.25,2),("back","neck",.25,2)]
RIB_ST=fb("hem",.3,2)+both("cuff",.3,2)
ARM_ST=fb("armR",.3,2)+fb("armL",.3,2)
def pouch():
    pts=[line((-17,0),(17,0)),line((17,0),(17,5)),line((17,5),(11,18)),line((11,18),(-11,18)),line((-11,18),(-17,5)),line((-17,5),(-17,0))]
    return Panel("pocket",list(zip(("bottom","sideR","openR","top","openL","sideL"),pts)),lambda u,v:(u,0,v))

def cf_path(c,col=0,cu=0):
    """centre front from hem to collar: zip and buttons run along it"""
    p=[]
    if c.get("band"): p.append(("waistband",[(-c["hw"]/2,v) for v in np.linspace(.15,c["band"]-.1,12)]))
    p.append(("front",[(0,v) for v in np.linspace(-c["L"]+.15,-c["nd"]-.15,120)]))
    if col: p.append(("collar",[(cu,v) for v in np.linspace(.15,col-.15,12)]))
    return p
def welts(w,h,dx,x,v): return [(lambda:D.slant("welt_l",w,h,dx),"front",(x,v)),(lambda:D.slant("welt_r",w,h,dx,-1),"front",(-x,v))]
WELT_ST=[(n,e,.25,1) for n in ("welt_l","welt_r") for e in ("left","right","top","bottom")]
FOLD_ST=[("collar",e,.5,1) for e in ("bottom","left","right")]
POCKET=[(0,-7.6),(6.2,-5.6),(6.2,6),(-6.2,6),(-6.2,-5.6)]; FLAP=[(0,-5.6),(6.6,-4),(6.6,0),(-6.6,0),(-6.6,-4)]; PEN=("br","right","top","left","bl")
def chest(x): return [(lambda n=n,pts=pts,sw=sw:D.poly(n,pts,PEN,sw),"front",(sx*x,v)) for pts,sw,v,nm in ((POCKET,PEN,-26.5,"pocket"),(FLAP,("top",),-19.6,"flap")) for sx,n in ((1,nm+"_l"),(-1,nm+"_r"))]

# Benchmarks behind these blocks (size M, flat, cm). Collar rib: 2.5 standard, 2.8-3.2 heavyweight, 2.5-3 fleece. Cuffs 6-6.5, waistband 6-7 (GarmentSpec, Clothink).
# Tee: Uniqlo U ~56 x 72, sleeve 22 (scaled from a measured L: 59 x 75, 23); Thundernoise 53.5 x 73; Adstronaut 51 x 72, armhole 23.5, neck 18. Fleece: Independent SS4500 56 x 73.5; Clothink 58 x 71, sleeve 61, hood 37, hem 47.
# Polo: Muji washed pique M 55 x 74, shoulder 47, sleeve 24.5. Tank: Bella+Canvas 3480 51 x 71. Jackets: GarmentSpec 54 x 68; bombers 56-59 x 63-68; Independent EXP99 coach 56 x 76; Levi's trucker 57-58 x 62-65, shoulder 45, sleeve 88 from centre back.
# Reference (size M, flat): Gildan 5000 / BC3001 50.8x73.7; modern regular 54x71; boxy 60x67; shoulder 45; armhole 22-23.5;
# oversized M: Uniqlo U AIRism 72 x 58.5, shoulder 54, sleeve 55 from centre back (28 from the seam); AS Colour 5082 74 x 55, sleeve 24.
# sleeve 20.5-21.6; neck 18 wide, 9 front / 2 back drop, 2 rib; hoodie (Gildan 18500) 55.9x71.1, sleeve 86.4 from centre back.
GARMENTS={
 "tee":dict(fn=lambda:top(cw=55.5,hw=54,ww=25.8,L=71,SL=22,nw=20,ndf=12.8,ndb=3,collar_h=2.5,collar_ratio=.95,flat=.9), form=21, h=.72, gsm=185, bend=30, rib_bend=90, arm=31, t=.11, stitches=TEE_ST, hems=TEE_HEM),
 "tee_oversized":dict(fn=lambda:top(cw=59,hw=58,ww=28.7,L=71,sw=54,slope=6.0,ah=28.5,ch=9.5,SL=27,cuffw=20.5,collar_h=3,nw=20.5,ndf=13,ndb=3,collar_ratio=.95,flat=.85,scoopf=1.6,scoopb=.9), form=23.3, drop=1., h=.75, gsm=240, bend=140, rib_bend=150, arm=33, t=.14, stitches=TEE_ST, hems=TEE_HEM, fabric="heavy", seed=21),
 "tee_v":dict(fn=lambda:top(cw=55.5,hw=54,ww=25.8,L=71,SL=22,nw=20,ndf=17,ndb=3,collar_h=2.5,collar_ratio=.96,v=True), form=21, h=.72, gsm=185, bend=30, rib_bend=70, arm=31, t=.11, stitches=fb("hem",2.1,2)+both("cuff",2.0,2)+V_ST, hems=TEE_HEM),
 "tee_oversized_v":dict(fn=lambda:top(cw=59,hw=58,ww=28.7,L=71,sw=54,slope=6.0,ah=28.5,ch=9.5,SL=27,cuffw=20.5,collar_h=3,nw=20.5,ndf=17.5,ndb=3,collar_ratio=.96,v=True,scoopf=1.6,scoopb=.9), form=23.3, drop=1., h=.75, gsm=240, bend=140, rib_bend=110, arm=33, t=.14, stitches=fb("hem",2.1,2)+both("cuff",2.0,2)+V_ST, hems=TEE_HEM, fabric="heavy", seed=21),
 "polo":dict(fn=lambda:top(cw=55.5,hw=54.5,ww=26.6,L=72,sw=47,SL=20.5,cuffw=17.6,nw=18.2,ndf=8.4,ndb=2.2,collar_h=0,cuff_h=2.6,cuff_w=16.2), form=21, h=.74, gsm=220, bend=60, rib_bend=160, arm=31, t=.13,
        stitches=fb("hem",2.1,2)+ARM_ST+both("cuff",.25,1), hems=fb("hem",2.4), fold=dict(stand=2.6,back=5.0,point=6.4,spread=3.0,mat="rib"), close=dict(kind="polo",L=72,nd=8.4,n=3,placket=1.7,end=-25.), fabric="pique", seed=13),
 "longsleeve_v":dict(fn=lambda:top(cw=55.5,hw=54,ww=25.8,L=71,nw=20,ndf=17,ndb=3,collar_h=2.5,collar_ratio=.96,v=True,SL=57,cuffw=10.5,cuff_h=5,cuff_w=8.2), form=21, h=.78, gsm=200, bend=35, rib_bend=90, arm=31, t=.12, stitches=fb("hem",2.1,2)+V_ST+both("cuff",.3,1), hems=fb("hem",2.4), seed=6),
 "longsleeve":dict(fn=lambda:top(cw=55.5,hw=54,ww=25.8,L=71,nw=20,ndf=12.8,ndb=3,collar_h=2.5,collar_ratio=.95,flat=.9,SL=57,cuffw=10.5,cuff_h=5,cuff_w=8.2), form=21, h=.78, gsm=200, bend=35, rib_bend=110, arm=31, t=.12, stitches=fb("hem",2.1,2)+fb("neck",.25,2)+both("cuff",.3,1), hems=fb("hem",2.4), seed=6),
 "crewneck":dict(fn=lambda:top(cw=58,hw=54,ww=27.4,L=64,sw=52,slope=5.7,ah=27.5,ch=8.5,SL=54.5,cuffw=12,nw=20.5,ndf=12.8,ndb=3,collar_h=3,collar_ratio=.94,flat=.85,cuff_h=6.5,cuff_w=8.6,band_h=7), form=21.2, h=.82, gsm=320, bend=170, rib_bend=260, arm=31, t=.22, crease=.016, stitches=RIB_ST+fb("neck",.3,2)+ARM_ST, hems=[], fabric="fleece", seed=7),
 "hoodie":dict(fn=lambda:top(cw=58,hw=55,ww=27.5,L=64,sw=52,slope=5.9,ah=28,ch=8.5,SL=54.5,cuffw=12.2,nw=21.5,ndf=10,hood_h=32.5,cuff_h=6.5,cuff_w=8.8,band_h=7), form=21.2, h=.85, gsm=330, bend=190, rib_bend=420, arm=31, t=.24, crease=.016, head=1.,
        stitches=RIB_ST+fb("neckR",.3,2)+fb("neckL",.3,2)+[("hood_l","face",2.4,2),("hood_r","face",2.4,2),("hood_l","crown",.35,1),("hood_r","crown",.35,1)]+ARM_ST+[("pocket","top",.4,2),("pocket","sideL",.4,1),("pocket","sideR",.4,1),("pocket","openL",1.6,2),("pocket","openR",1.6,2)],
        hems=[("hood_l","face",2.7),("hood_r","face",2.7)], patches=[(pouch,"front",(0.,-63.8))], strings=True, fabric="fleece", seed=12),
 "tank":dict(fn=lambda:top(cw=51,hw=51,ww=24.5,L=71,sw=34,slope=3.6,ah=24.5,nw=23,ndf=15.5,ndb=7,scoopf=4.2,scoopb=3.0,sleeves=False,bind_h=1.4,collar_h=1.4,collar_ratio=.93), form=20.8, taper=1., h=.72, gsm=180, bend=28, rib_bend=160, arm=31, t=.11, stitches=fb("hem",2.1,2), hems=fb("hem",2.4), seed=5),

 # Outerwear, closed. The front is one piece of pattern; zip, snaps or buttons are laid on its centre line.
 "windbreaker":dict(fn=lambda:top(cw=58,hw=56,ww=28.2,L=64.5,sw=50,slope=5.8,ah=28.5,ch=8.5,SL=59,cuffw=13.2,nw=20,ndf=8.5,ndb=2.2,collar_h=6.5,collar_ratio=.97,collar_mat="fabric",cuff_h=3.5,cuff_w=10.2,cuff_mat="fabric",band_h=3.5,band_ratio=.9,band_mat="fabric"),
        form=21.6, h=.82, gsm=120, bend=60, rib_bend=200, arm=31, t=.10, crease=.03, stitches=RIB_ST+ARM_ST+fb("neck",.3,1)+WELT_ST, hems=[], patches=welts(2.2,15,4.5,16.5,-50.),
        close=dict(kind="zip",L=64.5,band=3.5,hw=56*.9,col=6.5,nd=8.5), lines=[("front",[(-31,-22),(31,-22)],1),("back",[(-31,-18),(31,-18)],1)], fabric="nylon", seed=31),
 "bomber":dict(fn=lambda:top(cw=58,hw=55,ww=28,L=59,sw=49.5,slope=5.8,ah=28.5,ch=8.5,SL=56,cuffw=12.6,nw=20,ndf=8.8,ndb=2.2,collar_h=5,collar_ratio=.9,cuff_h=6.5,cuff_w=8.6,band_h=6.5,band_ratio=.86),
        form=21.6, h=.82, gsm=230, bend=150, rib_bend=420, arm=31, t=.20, crease=.022, stitches=RIB_ST+ARM_ST+fb("neck",.3,1)+WELT_ST, hems=[], patches=welts(2.4,15,5,16.5,-45.),
        close=dict(kind="zip",L=59,band=6.5,hw=55*.86,col=5,nd=8.8,metal=True), fabric="nylon", seed=17),
 "varsity":dict(fn=lambda:top(cw=58,hw=55,ww=28,L=60.5,sw=50,slope=5.8,ah=28.5,ch=8.5,SL=56,cuffw=12.4,nw=20,ndf=9.5,ndb=2.2,collar_h=4.5,collar_ratio=.88,cuff_h=6.5,cuff_w=8.6,band_h=6.5,band_ratio=.88),
        form=21.6, h=.84, gsm=420, bend=320, rib_bend=420, arm=32, t=.28, crease=.014, stitches=RIB_ST+ARM_ST+fb("neck",.3,1)+WELT_ST, hems=[], patches=welts(2.8,15,5,16.5,-45.),
        close=dict(kind="snap",L=60.5,band=6.5,hw=55*.88,nd=9.5,n=6,placket=2.6), fabric="wool", seed=9),
 "coach":dict(fn=lambda:top(cw=58,hw=57.5,ww=28.6,L=73,sw=50,slope=5.6,ah=28.5,ch=8.5,SL=59,cuffw=13,nw=18.5,ndf=8.6,ndb=2.2,collar_h=0,cuff_h=3,cuff_w=10.4,cuff_mat="fabric"),
        form=21.6, h=.84, gsm=150, bend=80, rib_bend=200, arm=31, t=.11, crease=.026, stitches=fb("hem",2.4,1)+both("cuff",.3,2)+ARM_ST+FOLD_ST+WELT_ST, hems=fb("hem",2.6), patches=welts(2.2,15,4.5,17,-54.),
        fold=dict(stand=2.6,back=5.6,point=7.4,spread=3.4), close=dict(kind="snap",L=73,nd=8.6,n=6,placket=2.4), fabric="nylon", seed=23),
 "denim_jacket":dict(fn=lambda:top(cw=57.5,hw=52,ww=27.2,L=58.5,sw=47.5,slope=5.4,ah=27,ch=9,SL=58,cuffw=13,nw=18.5,ndf=9,ndb=2.2,collar_h=0,cuff_h=5.5,cuff_w=11.6,cuff_mat="fabric",band_h=4.5,band_ratio=.97,band_mat="fabric"),
        form=21.2, h=.86, gsm=420, bend=420, rib_bend=500, arm=32, t=.22, crease=.018, hems=[], patches=chest(12.6),
        stitches=fb("hem",.3,2)+both("cuff",.3,2)+ARM_ST+FOLD_ST+[(n+s,e,.3,2) for n in ("pocket","flap") for s in ("_l","_r") for e in ("bl","br","right","left")]+[("waistband","bot",.3,1),("cuff_l","bot",.3,1),("cuff_r","bot",.3,1)],
        fold=dict(stand=2.8,back=6.0,point=8.0,spread=3.6), close=dict(kind="button",L=58.5,band=4.5,hw=52*.97,nd=9,n=6,placket=2.8,flaps=True),
        lines=[("front",[(-29,-19.4),(29,-19.4)],2),("back",[(-29,-16.5),(29,-16.5)],2),("front",[(8.2,-19.6),(6.0,-58.5)],2),("front",[(-6.0,-58.5),(-8.2,-19.6)],2),("front",[(17.4,-19.6),(12.2,-58.5)],2),("front",[(-12.2,-58.5),(-17.4,-19.6)],2),("back",[(-14.5,-16.7),(-12,-58.5)],2),("back",[(12,-58.5),(14.5,-16.7)],2)], fabric="denim", seed=14),
}
