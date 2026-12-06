"""blender -b -P blend.py -- <name> [export] [save] [render:<tag>:<hexcolor>:<grid|plain>:<view,view..>:<px>]"""
import bpy, sys, os, json, math, numpy as np
from mathutils import Vector
A=sys.argv[sys.argv.index("--")+1:]; NAME=A[0]
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); OUT=os.path.join(ROOT,"out"); REN=os.path.join(ROOT,"renders"); BUILD=os.path.join(ROOT,"build")
TEX=os.path.join(BUILD,"tex"); os.makedirs(TEX,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

def save_img(name,arr,noncolor):
    h,w=arr.shape[:2]; im=bpy.data.images.new(name,w,h,alpha=False); im.colorspace_settings.name="Non-Color" if noncolor else "sRGB"
    px=np.ones((h,w,4),np.float32); px[...,:3]=arr; im.pixels.foreach_set(px.ravel()); im.filepath_raw=os.path.join(TEX,name+".png"); im.file_format="PNG"; im.save(); return im
def height_to_normal(H,strength):
    dx=(np.roll(H,-1,1)-np.roll(H,1,1))*strength; dy=(np.roll(H,-1,0)-np.roll(H,1,0))*strength
    n=np.stack([-dx,-dy,np.ones_like(H)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); return n*.5+.5
def knit():
    """tileable jersey: 12 columns x 16 rows of V stitches"""
    N=512; y,x=np.mgrid[0:N,0:N]/N; cx=x*12; cy=y*16; H=np.zeros((N,N))
    u=(cx%1)-.5; s=np.sign(u)
    for k in (-1,0,1):
        v=((cy-np.abs(u)*1.5)%1)-.5+k; d=np.hypot((np.abs(u)-.25)*1.75,v*.95); H=np.maximum(H,np.sqrt(np.clip(1-(d/.52)**2,0,1)))
    rng=np.random.default_rng(3); f=np.fft.fftfreq(N)*N; r=np.hypot(*np.meshgrid(f,f)); nz=np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*np.exp(-(r/60)**2))); nz/=nz.std()
    return H+.07*nz
def ribknit():
    N=512; y,x=np.mgrid[0:N,0:N]/N; c=np.cos(x*2*np.pi*5); H=1.6*np.tanh(c*1.6)
    u=((x*20)%1)-.5; v=((y*16-np.abs(u)*1.4)%1)-.5; return H+.45*np.sqrt(np.clip(1-((np.abs(u)-.25)*2)**2*2-(v*1.5)**2,0,1))
def twill(nx=16,ny=16):
    """diagonal weave: denim"""
    N=512; y,x=np.mgrid[0:N,0:N]/N; d=((x*nx+y*ny)%1)-.5; H=np.sqrt(np.clip(1-(d*2)**2,0,1)); w=((x*nx-y*ny*3)%1)-.5; H+=.25*np.sqrt(np.clip(1-(w*2)**2,0,1))
    rng=np.random.default_rng(8); f=np.fft.fftfreq(N)*N; r=np.hypot(*np.meshgrid(f,f)); nz=np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*np.exp(-(r/90)**2))); return H+.12*nz/nz.std()
def plain():
    """fine weave with a faint ripstop grid"""
    N=512; y,x=np.mgrid[0:N,0:N]/N; g=np.maximum(np.exp(-(((x*4)%1)-.5)**2*900),np.exp(-(((y*4)%1)-.5)**2*900)); return .35*np.cos(x*2*np.pi*40)*np.cos(y*2*np.pi*40)+.8*g
def fleece():
    N=512; rng=np.random.default_rng(5); f=np.fft.fftfreq(N)*N; r=np.hypot(*np.meshgrid(f,f)); nz=np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*(np.exp(-(r/40)**2)+.4*np.exp(-(r/120)**2)))); return nz/nz.std()*.6

D=np.load(os.path.join(BUILD,NAME+".npz")); META=json.load(open(os.path.join(BUILD,NAME+".json"))); S=float(D["S"])
KN=save_img("knit_normal",height_to_normal(knit(),1.6),True); RB=save_img("rib_normal",height_to_normal(ribknit(),2.6),True); FL=save_img("fleece_normal",height_to_normal(fleece(),.8),True)

def mat(name,img,tile_cm,strength,rough,color=(.9,.9,.9,1)):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=color; b.inputs["Roughness"].default_value=rough; b.inputs["Specular IOR Level"].default_value=.25
    pass
    if img:
        t=nt.nodes.new("ShaderNodeTexImage"); t.image=img; n=nt.nodes.new("ShaderNodeNormalMap"); n.inputs["Strength"].default_value=strength
        mp=nt.nodes.new("ShaderNodeMapping"); mp.vector_type="POINT"; mp.inputs["Scale"].default_value=(S/tile_cm,)*3; uv=nt.nodes.new("ShaderNodeUVMap"); uv.uv_map="UVMap"
        nt.links.new(uv.outputs[0],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0]); nt.links.new(t.outputs[0],n.inputs["Color"]); nt.links.new(n.outputs[0],b.inputs["Normal"])
    return m
def mesh(name,P,T,U=None,M=None,mats=()):
    me=bpy.data.meshes.new(name); me.from_pydata((P*.01).tolist(),[],T.tolist())
    if U is not None:
        l=me.uv_layers.new(name="UVMap"); l.data.foreach_set("uv",U.reshape(-1).astype(np.float32))
    for m in mats: me.materials.append(m)
    if M is not None: me.polygons.foreach_set("material_index",M.astype(np.int32))
    me.polygons.foreach_set("use_smooth",np.ones(len(T),bool)); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
FAB=META.get("fabric","jersey"); ft=(KN,1.5,.45,.9) if FAB=="jersey" else (KN,1.7,.5,.92) if FAB=="heavy" else (KN,1.1,.35,.92)
if FAB=="denim": ft=(save_img("denim_normal",height_to_normal(twill(),2.6),True),1.6,1.0,.9)
if FAB=="wool": ft=(save_img("wool_normal",height_to_normal(fleece()*1.2,1.),True),2.2,.7,.96)
def pique():
    """small raised diamonds"""
    N=512; y,x=np.mgrid[0:N,0:N]/N; a=np.abs(np.sin((x*8+y*8)*np.pi)); b=np.abs(np.sin((x*8-y*8)*np.pi)); return np.minimum(a,b)**.6*1.3+.12*np.abs(np.sin(y*48*np.pi))
def ribbon():
    N=512; y,x=np.mgrid[0:N,0:N]/N; return .8*np.abs(np.sin((x*14+y*7)*np.pi))*np.abs(np.sin(y*28*np.pi))**.5
if FAB=="pique": ft=(save_img("pique_normal",height_to_normal(pique(),2.2),True),1.35,.75,.93)
if FAB=="ribbon": ft=(save_img("ribbon_normal",height_to_normal(ribbon(),2.2),True),1.2,.95,.82)
if FAB=="nylon": ft=(save_img("nylon_normal",height_to_normal(plain(),.5),True),2.4,.35,.54)
mats=[mat("Fabric",*ft),mat("Rib",RB,1.3,.8,.9),mat("Inside",*((FL,3.,.8,.95) if FAB=="fleece" else ft)),mat("InsideRib",RB,1.3,.8,.9),mat("Thread",None,1,0,.75)]
EXTRA=[k[2:] for k in D.files if k.startswith("X_")]
body=mesh("Garment",D["P"],D["T"],D["U"],D["M"],mats[:4])
objs=[body]
if len(D["ST"]): objs.append(mesh("Stitches",D["SV"],D["ST"],None,None,[mats[4]]))
for e in EXTRA:
    d=D["X_"+e]; mm=mat(e,None,1,0,(.5 if "lanyard" in NAME else .8) if e!="Metal" else (.17 if "lanyard" in NAME else .28)); mm.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value=float(e=="Metal"); (mats.append(mm) if e!="Metal" else None); objs.append(mesh(e,D["XV_"+e],d,None,None,[mm]))

# print lies on the same UVs: META outlines give the app its panels
def view_layer_select(os_):
    for o in bpy.data.objects: o.select_set(o in os_)
if "export" in A:
    view_layer_select(objs)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,NAME+".glb"),export_format="GLB",use_selection=True,export_apply=True,export_tangents=False)
    json.dump(META,open(os.path.join(OUT,NAME+".json"),"w")); print("EXPORTED",os.path.getsize(os.path.join(OUT,NAME+".glb"))/1e6,"MB")
if "save" in A:      # the garment as a Blender file, textures packed in, next to the app's .glb
    BL=os.path.join(ROOT,"blend"); os.makedirs(BL,exist_ok=True); bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BL,NAME+".blend"),compress=True); print("EXPORTED",os.path.getsize(os.path.join(BL,NAME+".blend"))/1e6,"MB blend")

def grid_img():
    n=2048; y,x=np.mgrid[0:n,0:n]*S/n; a=np.ones((n,n,3))*.93
    ch=((x//2).astype(int)+(y//2).astype(int))%2; a[ch==1]=(.80,.82,.86)
    for i,(k,p) in enumerate(META["panels"].items()):
        x0,y0,x1,y1=p["bbox_cm"]; f=(x>=x0)&(x<=x1)&(y>=y0)&(y<=y1); c=[(1,.45,.4),(.35,.6,1),(.4,.85,.5),(1,.8,.3),(.8,.5,1),(.4,.9,.9),(1,.6,.8),(.7,.7,.7)][i%8]; a[f&(ch==1)]=c
        if k=="front": # a 30x30 cm print box
            cx=(x0+x1)/2; cy=y1-28; e=(np.maximum(abs(x-cx),abs(y-cy))<15)&(np.maximum(abs(x-cx),abs(y-cy))>14.4); a[e]=(0,0,0)
    return save_img("grid",a,False)

for spec in [a for a in A if a.startswith("render:")]:
    _,tag,col,mode,views,px=spec.split(":"); px=int(px)
    sc=bpy.context.scene; sc.render.engine="CYCLES"; sc.cycles.samples=96; sc.cycles.use_denoising=True
    pr=bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type="OPTIX"; pr.get_devices()
    for d in pr.devices: d.use=d.type=="OPTIX"
    sc.cycles.device="GPU"; sc.render.resolution_x=px; sc.render.resolution_y=int(px*1.15); sc.view_settings.view_transform="Standard"
    try: sc.view_settings.look="None"
    except Exception: pass
    sc.cycles.preview_denoiser="OPENIMAGEDENOISE"; sc.cycles.denoiser="OPENIMAGEDENOISE"
    rgb=[int(col[i:i+2],16)/255 for i in (0,2,4)]; lin=[c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb]
    for m in mats: m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=(*lin,1)
    if mode=="grid":
        nt=mats[0].node_tree; t=nt.nodes.new("ShaderNodeTexImage"); t.image=grid_img(); nt.links.new(t.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
    if not sc.world:
        sc.world=bpy.data.worlds.new("w"); sc.world.use_nodes=True; sc.world.node_tree.nodes["Background"].inputs[0].default_value=(.94,.95,.97,1); sc.world.node_tree.nodes["Background"].inputs[1].default_value=.5
        def area(loc,size,e,tgt=(0,0,-.35)):
            l=bpy.data.lights.new("a","AREA"); l.energy=e; l.size=size; o=bpy.data.objects.new("a",l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat("-Z","Y").to_euler(); bpy.context.collection.objects.link(o)
        area((-2.2,-1.1,.7),.8,62); area((2.2,-1.6,.2),1.8,9); area((1.6,1.6,1.3),.8,45); area((-1.8,1.6,.3),1.0,26); sc.render.film_transparent=False
        cam=bpy.data.objects.new("cam",bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam); sc.camera=cam; cam.data.lens=85
    cam=sc.camera
    V=np.concatenate([np.array([(o.matrix_world@v.co)[:] for v in o.data.vertices]) for o in objs[:1]]); lo,hi=V.min(0),V.max(0); c=Vector(((lo+hi)/2).tolist()); size=max((hi-lo)[2]*1.0,(hi-lo)[0],.0)*(1.0 if NAME not in ("cap","socks") and "lanyard" not in NAME else 1.45)
    for v in views.split(","):
        tgt=c.copy(); dist=size*1.16*85/36
        if v=="front": d=(0,-1,.06)
        elif v=="back": d=(0,1,.06)
        elif v=="q": d=(.75,-1,.12)
        elif v=="qb": d=(-.75,1,.12)
        elif v=="side": d=(1,-.05,.05)
        elif v=="neck": d=(.15,-1,.45); tgt=Vector((0,-.04,hi[2]-.1)); dist=.95
        elif v=="cuff": d=(.6,-1,.1); tgt=Vector((hi[0]-.08,0,(hi[2]+lo[2])/2+.12)); dist=.9
        elif v=="hem": d=(.3,-1,.15); tgt=Vector((.08,lo[1]*.6,lo[2]+.1)); dist=.8
        elif v=="top": d=(0,-.35,1)
        elif v=="under": d=(.9,-1,-.5); tgt=Vector((.22,0,-.25)); dist=1.2
        d=Vector(d).normalized(); cam.location=tgt+d*dist; cam.rotation_euler=(-d).to_track_quat("-Z","Y").to_euler()
        sc.render.filepath=os.path.join(REN,f"{NAME}_{tag}_{v}.png"); bpy.ops.render.render(write_still=True); print("R",sc.render.filepath)
