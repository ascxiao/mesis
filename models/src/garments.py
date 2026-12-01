"""Garment sewing patterns (cm). Every panel is drawn as seen from outside the garment."""
import numpy as np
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

def half_outline(cw,hw,L,sw,slope,ah,nw,nd,scoop,ww):
    """cw chest/2, hw hem/2, L length, sw shoulder/2, ah armhole depth, nw neck/2, nd neck drop, scoop armhole inset"""
    tip=(sw,-slope); ua=(cw,-ah); hps=(nw,0.)
    return dict(hem=line((0,-L),(hw,-L)), side=bez((hw,-L),(hw-.1,-L*.82),(ww,-L*.66),ua) if ww else line((hw,-L),ua),
        arm=bez(ua,(cw-(cw-sw)*.55-scoop*.9,-ah+.2),(sw-scoop*1.35,-ah*.62-slope*.3),tip),
        sh=line(tip,hps), neck=bez(hps,(nw-.15,-nd*.62),(nw*.55,-nd),(0.,-nd)))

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

def collar(nF,nB,ratio,hgt,lift,r=9.,name="collar"):
    a,b=nF*ratio,nB*ratio; w=a+b; x0=-w/2
    def place(u,v):
        t=(u-x0)/w*2*np.pi          # starts at the wearer's right shoulder (-x), front first
        f=np.pi+t
        rr=r+.0
        return (rr*np.cos(f), rr*np.sin(f)*.95+ .5, v+lift)
    return Panel(name,[("botF",line((x0,0),(x0+a,0))),("botB",line((x0+a,0),(x0+w,0))),("endR",line((x0+w,0),(x0+w,hgt))),
        ("top",line((x0+w,hgt),(x0,hgt))),("endL",line((x0,hgt),(x0,0)))],place,"rib")

def band(name,a,b,hgt,z,rx,ry,mat="rib"):
    """waistband: top edge sews to the front hem then the back hem"""
    w=a+b; x0=-w/2
    def place(u,v):
        f=np.pi+(u-x0)/w*2*np.pi; return (rx*np.cos(f),ry*np.sin(f),z+v-hgt)
    return Panel(name,[("bot",line((x0,0),(x0+w,0))),("endR",line((x0+w,0),(x0+w,hgt))),("topB",line((x0+w,hgt),(x0+a,hgt))),("topF",line((x0+a,hgt),(x0,hgt))),("endL",line((x0,hgt),(x0,0)))],place,mat)

def cuff(name,s,w,hgt,SL,deg,lift,R):
    o,d,e=arm_frame(s,deg)
    def place(u,v):
        f=u/w*2*np.pi
        return o+[0,0,lift*.6]+d*(SL+1+hgt-v)+R*(np.cos(f)*e+s*np.sin(f)*np.array([0,1,0]))
    return Panel(name,[("bot",line((-w/2,0),(w/2,0))),("endR",line((w/2,0),(w/2,hgt))),("top",line((w/2,hgt),(-w/2,hgt))),("endL",line((-w/2,hgt),(-w/2,0)))],place,"rib")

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
        ch=10.0,SL=21,cuffw=18.5,deg=58,collar_h=2.0,collar_ratio=.90,cuff_h=0,cuff_w=0,band_h=0,band_ratio=.93,hood_h=0,sleeves=True,bind_h=0,lift=3.5,y0=15.):
    """T-shirt block. Widths are flat-lay measurements like a size chart; L and SL exclude rib bands."""
    F=half_outline(cw/2,hw/2,L,sw/2,slope,ah,nw/2,ndf,scoopf,ww); B=half_outline(cw/2,hw/2,L,sw/2,slope,ah,nw/2,ndb,scoopb,ww)
    sp=bool(hood_h)
    P=[bodice("front",F,"F",-y0,lift,sp),bodice("back",B,"B",-y0,lift,sp)]
    S=[(("front","sideR"),("back","sideL")),(("front","sideL"),("back","sideR")),(("front","shR"),("back","shL")),(("front","shL"),("back","shR"))]
    info={}; lf,lb=length(F["arm"]),length(B["arm"]); info["armhole"]=lf+lb
    if sleeves:
        for n,s in (("sleeve_l",1),("sleeve_r",-1)):
            p,bw=sleeve(n,s,lf*1.01,lb*1.01,ch,SL,cuffw,deg,lift); P.append(p); info["bicep"]=bw/2
            S.append(((n,"underR"),(n,"underL")))
            if cuff_h:
                c="cuff"+n[-2:]; P.append(cuff(c,s,cuff_w*2,cuff_h,SL,deg,lift,bw/(2*np.pi)*1.1)); S+=[((n,"cuff"),(c,"top")),((c,"endR"),(c,"endL"))]
        S+=[(("sleeve_l","capR"),("back","armL")),(("sleeve_l","capL"),("front","armR")),(("sleeve_r","capR"),("front","armL")),(("sleeve_r","capL"),("back","armR"))]
    if bind_h:
        for n,s in (("binding_l",1),("binding_r",-1)):
            P.append(arm_binding(n,s,lf,lb,.87,bind_h,deg,lift)); S.append(((n,"endR"),(n,"endL")))
        S+=[(("binding_l","bot1"),("front","armR")),(("binding_l","bot2"),("back","armL")),(("binding_r","bot1"),("back","armR")),(("binding_r","bot2"),("front","armL"))]
    hf,hb=length(F["neck"]),length(B["neck"]); info["neck"]=2*(hf+hb)
    if hood_h:
        P+=[hood("hood_l",1,hf,hb,hood_h,lift),hood("hood_r",-1,hf,hb,hood_h,lift)]
        S+=[(("hood_l","botF"),("front","neckR")),(("hood_l","botB"),("back","neckL")),(("hood_r","botB"),("back","neckR")),(("hood_r","botF"),("front","neckL")),(("hood_l","crown"),("hood_r","crown"))]
    elif collar_h:
        P.append(collar(2*hf,2*hb,collar_ratio,collar_h,lift))
        S+=[(("collar","botF"),("front","neck")),(("collar","botB"),("back","neck")),(("collar","endR"),("collar","endL"))]
    if band_h:
        P.append(band("waistband",hw*band_ratio,hw*band_ratio,band_h,lift-L,hw*.5,13.)); S+=[(("front","hem"),("waistband","topF")),(("back","hem"),("waistband","topB")),(("waistband","endR"),("waistband","endL"))]
    return P,S,info

def both(edge,*r): return [(n,edge,*r) for n in ("sleeve_l","sleeve_r")]
def fb(edge,*r): return [(n,edge,*r) for n in ("front","back")]
TEE_ST=fb("hem",2.1,2)+both("cuff",2.0,2)+fb("neck",.25,2); TEE_HEM=fb("hem",2.4)+both("cuff",2.3)
RIB_ST=fb("hem",.3,2)+both("cuff",.3,2)
ARM_ST=fb("armR",.3,2)+fb("armL",.3,2)
def pouch():
    pts=[line((-17,0),(17,0)),line((17,0),(17,5)),line((17,5),(11,18)),line((11,18),(-11,18)),line((-11,18),(-17,5)),line((-17,5),(-17,0))]
    return Panel("pocket",list(zip(("bottom","sideR","openR","top","openL","sideL"),pts)),lambda u,v:(u,0,v))

# Reference (size M, flat): Gildan 5000 / BC3001 50.8x73.7; modern regular 54x71; boxy 60x67; shoulder 45; armhole 22-23.5;
# sleeve 20.5-21.6; neck 18 wide, 9 front / 2 back drop, 2 rib; hoodie (Gildan 18500) 55.9x71.1, sleeve 86.4 from centre back.
GARMENTS={
 "tee":dict(fn=lambda:top(), form=21, h=.72, gsm=185, bend=30, rib_bend=260, arm=31, t=.11, stitches=TEE_ST, hems=TEE_HEM),
 "tee_oversized":dict(fn=lambda:top(cw=61,hw=59.5,ww=28.9,L=63,sw=55,slope=6.3,ah=29.5,ch=9.5,SL=21,cuffw=21,collar_h=2.5,nw=19.5,ndf=10.2,scoopf=1.6,scoopb=.9), form=22.4, h=.75, gsm=240, bend=110, rib_bend=350, arm=33, t=.14, stitches=TEE_ST, hems=TEE_HEM, fabric="heavy", seed=21),
 "longsleeve":dict(fn=lambda:top(SL=57,cuffw=10.5,cuff_h=5,cuff_w=8.2), form=21, h=.78, gsm=200, bend=35, rib_bend=260, arm=31, t=.12, stitches=fb("hem",2.1,2)+fb("neck",.25,2)+both("cuff",.3,1), hems=fb("hem",2.4), seed=6),
 "crewneck":dict(fn=lambda:top(cw=58,hw=54,ww=26.8,L=59.5,sw=52,slope=5.7,ah=27.5,ch=8.5,SL=52.5,cuffw=12,nw=19.5,ndf=9.6,collar_h=2.6,collar_ratio=.88,cuff_h=6.5,cuff_w=8.6,band_h=6.5), form=21.2, h=.82, gsm=320, bend=170, rib_bend=420, arm=31, t=.22, crease=.016, stitches=RIB_ST+fb("neck",.3,2)+ARM_ST, hems=[], fabric="fleece", seed=7),
 "hoodie":dict(fn=lambda:top(cw=59,hw=55,ww=27.3,L=59.5,sw=53,slope=5.9,ah=28,ch=8.5,SL=52,cuffw=12.2,nw=21.5,ndf=10,hood_h=32,cuff_h=6.5,cuff_w=8.8,band_h=6.5), form=21.2, h=.85, gsm=330, bend=190, rib_bend=420, arm=31, t=.24, crease=.016, head=1.,
        stitches=RIB_ST+fb("neckR",.3,2)+fb("neckL",.3,2)+[("hood_l","face",2.4,2),("hood_r","face",2.4,2),("hood_l","crown",.35,1),("hood_r","crown",.35,1)]+ARM_ST+[("pocket","top",.4,2),("pocket","sideL",.4,1),("pocket","sideR",.4,1),("pocket","openL",1.6,2),("pocket","openR",1.6,2)],
        hems=[("hood_l","face",2.7),("hood_r","face",2.7)], patches=[(pouch,"front",(0.,-59.3))], strings=True, fabric="fleece", seed=12),
 "tank":dict(fn=lambda:top(cw=49.5,hw=50,ww=23.9,L=62,sw=34,slope=3.6,ah=24.5,nw=23,ndf=15.5,ndb=7,scoopf=4.2,scoopb=3.0,sleeves=False,bind_h=1.1,collar_h=1.1,collar_ratio=.93), form=20.8, h=.72, gsm=180, bend=28, rib_bend=160, arm=31, t=.11, stitches=fb("hem",2.1,2), hems=fb("hem",2.4), seed=5),
}
