# The house, in metres. x across the hall, y along it, z up. The kitchen is on the left.
import bpy, numpy as np, math, random
from mathutils import Vector, Matrix, Euler
T='/home/claude/dark/tex/'; RND=random.Random(5)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
MAT={}; SCALE=dict(floor=2,wood=1.3,trim=1.5,green=1.5,cab=1.5,paper=1.25,paperclean=1.25,plaster=2.6,tile=1,lino=1.2,linen=.35,wool=.4,runner=1)
def mat(n,color=None,rough=.4,metal=0,tex=True,emit=None):
    if n in MAT: return MAT[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    if color is None:
        def im(s,cs):
            i=bpy.data.images.load(T+n+s+'.png'); i.colorspace_settings.name=cs; t=nt.nodes.new('ShaderNodeTexImage'); t.image=i; return t
        nt.links.new(im('_c','sRGB').outputs[0],b.inputs['Base Color']); sp=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(im('_r','Non-Color').outputs[0],sp.inputs[0]); nt.links.new(sp.outputs[1],b.inputs['Roughness'])
        nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(im('_n','Non-Color').outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    else: b.inputs['Base Color'].default_value=(*[(int(color[i:i+2],16)/255)**2.2 for i in (1,3,5)],1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    MAT[n]=m; return m
for n in SCALE: mat(n)
mat('brass','#7d6233',.42,1); mat('steel','#8b8d8c',.32,1); mat('ceramic','#c9c4b6',.22); mat('black','#141312',.5); mat('paperw','#b9b19c',.9); mat('photo','#4d473d',.35); mat('photo2','#3a3b3a',.35); mat('wilt','#3b2c1e',.9); mat('candle','#c8bd9c',.5); mat('crumb','#7a5a34',.9); mat('dark','#050505',1); mat('glow','#ffffff',1); mat('glass','#ffffff',.05); mat('shade','#5f6a5c',.45); mat('enamel','#a8aca4',.25)
G={}                                                             # group name -> objects
def add(name,me,group,m,uvs=None,bevel=0,shift=True):
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); me.materials.append(MAT[m]); G.setdefault(group,[]).append(o)
    if bevel: k=o.modifiers.new('b','BEVEL'); k.width=bevel; k.segments=2; k.limit_method='ANGLE'; k.harden_normals=False
    o['s']=SCALE.get(m,1); o['off']=(RND.random(),RND.random()) if shift else (0,0); return o
def boxuv(o,axis):                                               # axis = the way the grain runs
    me=o.data; uv=me.uv_layers.new(name='UVMap'); s=o['s']; a,b=o['off']; co=[v.co for v in me.vertices]
    for p in me.polygons:
        n=p.normal; k=max(range(3),key=lambda i:abs(n[i])); ax=[i for i in range(3) if i!=k]; g=axis if axis in ax else (1 if k==0 else 0); h=[i for i in ax if i!=g][0]
        for l in p.loop_indices: c=co[me.loops[l].vertex_index]; uv.data[l].uv=(c[g]/s+a,c[h]/s+b)
def box(name,c,d,m,group,axis=0,bevel=.003,rot=None,shift=True):
    x,y,z=[q/2 for q in d]; v=[(i*x,j*y,k*z) for i in (-1,1) for j in (-1,1) for k in (-1,1)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=add(name,me,group,m,bevel=min(bevel,min(d)*.3),shift=shift); boxuv(o,axis); o.location=c
    if rot: o.rotation_euler=rot
    return o
def quad(name,p,m,group,uv=None,div=1):                          # a wall sheet: p = 4 corners, uv in metres
    me=bpy.data.meshes.new(name); me.from_pydata(p,[],[(0,1,2,3)]); me.update(); o=add(name,me,group,m,shift=False); u=me.uv_layers.new(name='UVMap'); s=o['s']; a=Vector(p[1])-Vector(p[0]); b=Vector(p[3])-Vector(p[0]); base=uv or (0,0)
    for l,q in zip(me.polygons[0].loop_indices,[(0,0),(a.length,0),(a.length,b.length),(0,b.length)]): u.data[l].uv=((q[0]+base[0])/s,(q[1]+base[1])/s)
    return o
def outward(me):
    import bmesh; b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-6); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free(); me.update()
def lathe(name,prof,c,m,group,n=40,sx=1,sy=1,rot=None):
    v=[];f=[];k=len(prof)
    for i in range(n): a=i/n*2*math.pi; v+=[(r*math.cos(a)*sx,r*math.sin(a)*sy,z) for r,z in prof]
    for i in range(n):
        j=(i+1)%n
        for q in range(k-1): f.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.validate(); outward(me); o=add(name,me,group,m); boxuv(o,2); [setattr(p,'use_smooth',True) for p in me.polygons]; o.location=c
    if rot: o.rotation_euler=rot
    return o
def tube(name,pts,r,m,group,n=10):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for b,p in zip(sp.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    cu.bevel_depth=r; cu.bevel_resolution=3; cu.resolution_u=8; cu.use_fill_caps=True; t=bpy.data.objects.new(name,cu); S.collection.objects.link(t); bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); me.materials.clear()
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    o=add(name,me,group,m); boxuv(o,2); [setattr(p,'use_smooth',True) for p in me.polygons]; return o
def sheet(name,fn,nu,nv,m,group,thick=.004):
    v=[fn(i/nu,j/nv) for i in range(nu+1) for j in range(nv+1)]; f=[(i*(nv+1)+j,(i+1)*(nv+1)+j,(i+1)*(nv+1)+j+1,i*(nv+1)+j+1) for i in range(nu) for j in range(nv)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=add(name,me,group,m); boxuv(o,2); [setattr(p,'use_smooth',True) for p in me.polygons]; k=o.modifiers.new('s','SOLIDIFY'); k.thickness=thick; return o
def door(name,cx,cy,cz,face,m,group,w=.80,h=2.04,gap=.012,knob='brass',side=1,frame=True):   # face: rotation about z; local front = -y
    parts=[]; R_=Matrix.Rotation(face,4,'Z'); W=lambda p:Vector((cx,cy,cz))+R_@Vector(p); B=lambda n,c,d,ax,mm=m,bv=.004:parts.append(box(name+n,W(c),d,mm,group,ax,bv,(0,0,face)))
    st=.11; H=h-gap; zb=gap
    for sx in (-1,1): B('st',(sx*(w/2-st/2),0,zb+H/2),(st,.042,H),2)
    rails=[(zb+.11,.22),(zb+.86,.17),(zb+H-.065,.13)]
    for z,d in rails: B('ra',(0,0,z),(w-2*st,.040,d),0)
    B('mu',(0,0,zb+.22+(.86-.085-.22)/2),(.10,.040,.86-.085-.22),2); B('mu2',(0,0,(zb+.945+zb+H-.13)/2),(.10,.040,H-.13-.945),2)
    for sx in (-1,1):
        for z0,z1 in ((.22,.775),(.945,H-.13)):
            pw=(w-2*st-.10)/2; x=sx*(.05+pw/2); B('pa',(x,.008,zb+(z0+z1)/2),(pw,.014,z1-z0),2); B('pf',(x,.002,zb+(z0+z1)/2),(pw-.07,.016,z1-z0-.07),2,bv=.006)
    kx=side*(w/2-.055); parts.append(lathe(name+'kn',[(0,.066),(.018,.064),(.027,.052),(.027,.044),(.012,.030),(.010,.008),(.026,.006),(.026,0),(0,0)],W((kx,-.021,zb+.98)),knob,group,24,rot=Euler((math.pi/2,0,face),'XYZ'))); B('kp',(kx,-.0225,zb+.94),(.05,.003,.20),2,knob,.001); B('kh',(kx,-.0245,zb+.885),(.009,.002,.022),2,'dark',.001)
    if frame:
        fw=.095
        for sx in (-1,1): B('f1',(sx*(w/2+.012+fw/2),-.012,(h+.0)/2),(fw,.10,h+.012),2,'trim'); B('f2',(sx*(w/2+.012+fw-.012),-.03,(h+.05)/2),(.024,.10,h+.09),2,'trim',.007)
        B('f3',(0,-.012,h+.012+fw/2),(w+.024+2*fw,.10,fw),0,'trim'); B('f4',(0,-.03,h+.012+fw-.012),(w+.024+2*fw+.0,.10,.024),0,'trim',.007)
    return parts
HW=.86; HH=2.74; Y0,Y1=-2.2,9.6; KX0,KX1=-5.15,-1.02; KY0,KY1=1.15,5.45; DY0,DY1=2.75,3.70; DH=2.08; WZ=1.02
# ---- hall shell
quad('hfloor',[(-HW,Y0,0),(-HW,Y1,0),(HW,Y1,0),(HW,Y0,0)],'floor','shell')
quad('hceil',[(-HW,Y0,HH),(HW,Y0,HH),(HW,Y1,HH),(-HW,Y1,HH)],'plaster','shell')
quad('hback',[(-HW,Y0,0),(HW,Y0,0),(HW,Y0,HH),(-HW,Y0,HH)][::-1],'paper','shell')
def wall(side,a,b,z0,z1,m,name,grp='shell'):                     # hall wall sheet facing inwards
    x=side*HW; p=[(x,a,z0),(x,b,z0),(x,b,z1),(x,a,z1)]; p=p if side<0 else [p[1],p[0],p[3],p[2]]; quad(name,p,m,grp,(a if side<0 else -b,z0))
def wains(side,a,b,grp='trimh'):
    x=side*(HW-.008); wall(side,a,b,0,WZ,'green','ws'); L=b-a
    if L<.05: return
    box('sk',(side*(HW-.013),(a+b)/2,.085),(.026,L,.17),'green',grp,1,.006); box('ra1',(side*(HW-.018),(a+b)/2,WZ),(.036,L,.05),'green',grp,1,.012); box('ra2',(side*(HW-.008),(a+b)/2,WZ-.075),(.016,L,.09),'green',grp,1); box('ra3',(side*(HW-.008),(a+b)/2,.215),(.016,L,.09),'green',grp,1)
    n=max(1,round(L/.52))
    for i in range(n+1): y=a+(L)*i/n; y=min(max(y,a+.045),b-.045); box('ms',(x,y,.595),(.016,.09,.67),'green',grp,2)
def run(side,a,b): wains(side,a,b); wall(side,a,b,WZ,HH,'paper','wp'); box('cor',(side*(HW-.03),(a+b)/2,HH-.045),(.06,b-a,.09),'plaster','trimh',1,.02)
SD=[(-1,-.75),(1,1.35),(1,5.35),(-1,6.95),(1,8.6)]               # shut doors along the hall
for side in (-1,1):
    cuts=sorted([(y-.41-.107,y+.41+.107) for s,y in SD if s==side]+([(DY0-.107,DY1+.107)] if side<0 else [])); a=Y0
    for c0,c1 in cuts:
        run(side,a,c0); top=2.05+.107; wall(side,c0,c1,top,HH,'paper','wt'); box('cor',(side*(HW-.03),(c0+c1)/2,HH-.045),(.06,c1-c0,.09),'plaster','trimh',1,.02); a=c1
    run(side,a,Y1)
for i,(s,y) in enumerate(SD): door(f'sd{i}',s*(HW+.012),y,0,(math.pi/2 if s<0 else -math.pi/2),'trim','trimh',w=.82,h=2.05,side=1 if i%2 else -1)
# doorway to the kitchen: lining and architrave
for y in (DY0,DY1): box('li',((-HW+KX1)/2,y+(-.012 if y==DY0 else .012),DH/2),(KX1*-1-HW+.03,.024,DH),'trim','trimh',2)
box('lt',((-HW+KX1)/2,(DY0+DY1)/2,DH+.012),(KX1*-1-HW+.03,DY1-DY0+.05,.024),'trim','trimh',1); quad('thr',[(KX1,DY0,.002),(KX1,DY1,.002),(-HW,DY1,.002),(-HW,DY0,.002)],'wood','shell')
for X,sg in ((-HW,1),(KX1,-1)):
    for y,q in ((DY0,-1),(DY1,1)): box('ar',(X+sg*.012,y+q*.055,(DH+.1)/2),(.03,.10,DH+.1),'trim','trimh',2,.008)
    box('at',(X+sg*.012,(DY0+DY1)/2,DH+.055),(.03,DY1-DY0+.21,.10),'trim','trimh',1,.008)
wall(-1,DY0-.107,DY1+.107,DH+.1,HH,'paper','wk')
# runner, rucked at one place
def rn(u,v): y=-1.6+u*9.4; x=(v-.5)*.76+.02*math.sin(y*.7); r=.022*math.exp(-((y-1.7+.25*x)/.09)**2)+.014*math.exp(-((y-1.95-.2*x)/.07)**2); return (x,y,.007+r)
o=sheet('runner',rn,420,14,'runner','trimh',.006); uv=o.data.uv_layers[0]
for p in o.data.polygons:
    for l in p.loop_indices: c=o.data.vertices[o.data.loops[l].vertex_index].co; uv.data[l].uv=(c.y/1.0,c.x/.80+.5)
# pictures: the family, and the ghost of one that was taken down
def frame(y,z,w,h,side,m='photo',tilt=0):
    x=side*(HW-.012); e=(tilt,0,0)
    for q in (-1,1): box('fr',(x,y+q*(w/2-.011)*math.cos(tilt),z+q*(w/2-.011)*math.sin(tilt)),(.022,.022,h),'wood','small',2,.004,e); box('fr',(x,y-q*(h/2-.011)*math.sin(tilt),z+q*(h/2-.011)*math.cos(tilt)),(.022,w,.022),'wood','small',1,.004,e)
    box('mt',(x+side*.004,y,z),(.006,w-.04,h-.04),'paperw','small',1,0,e); box('ph',(x+side*.0005,y,z),(.006,w-.13,h-.13),m,'small',1,0,e)
frame(4.55,1.62,.30,.38,1); frame(4.12,1.55,.22,.28,1,'photo2',.04); frame(2.35,1.62,.34,.44,1); frame(6.35,1.6,.3,.38,1,'photo2'); frame(7.2,1.64,.24,.3,1)
quad('ghost',[(HW-.0015,3.62,1.36),(HW-.0015,3.20,1.36),(HW-.0015,3.20,1.90),(HW-.0015,3.62,1.90)],'paperclean','small',(.38,1.36)); lathe('nail',[(0,.02),(.004,.02),(.004,.018),(.0015,.017),(.0015,0)],(HW,3.41,1.86),'steel','small',10,rot=(0,-math.pi/2,0))
# coat rail: many hooks, one coat
box('cr',(-HW+.014,1.35,1.72),(.028,1.25,.11),'green','small',1,.006)
for i in range(6): y=.85+i*.2; tube('hk',[(-HW+.028,y,1.71),(-HW+.075,y,1.695),(-HW+.085,y,1.725)],.0045,'brass','small')
def coat(u,v):
    a=u*2*math.pi; z=1.70-v*1.12; sh=min(1,v/.10)**.6; w=.055+.155*sh+.05*v; d=.03+.05*sh+.03*v; f=1+.10*v*math.sin(a*7+v*2)+.05*math.sin(a*3+1+v*4); return (-HW+.105+.02*v+d*math.cos(a)*f,1.65+w*math.sin(a)*f*(1-.12*math.sin(v*3)),z+.012*math.sin(a*5)*v)
sheet('coat',coat,72,40,'wool','small',.006)
for q in (-1,1): 
    def sl(u,v,q=q): a=u*2*math.pi; r=.052*(1-.16*v)*(1+.10*math.sin(v*17+a)+.05*math.sin(a*3)); return (-HW+.115+r*math.cos(a)*.8+.03*v,1.65+q*(.185+.055*math.sin(v*1.6))+r*math.sin(a),1.60-v*.60)
    sheet('sleeve',sl,24,30,'wool','small',.005)
# hall lamp, lit; and the dead one further on
def lamp(y,on): lathe('rose',[(0,0),(.055,0),(.05,-.02),(.012,-.03),(0,-.03)],(0,y,HH),'enamel','small'); tube('flex',[(0,y,HH-.03),(0,y,HH-.24),(0.002,y,HH-.44)],.003,'black','small',6); lathe('shd',[(.018,0),(.03,-.02),(.12,-.09),(.165,-.13),(.16,-.13),(.115,-.085),(.026,-.012),(.018,-.004)],(0,y,HH-.42),'shade','small',48); lathe('bulb'+('on' if on else 'off'),[(0,-.125),(.022,-.118),(.03,-.095),(.024,-.065),(.013,-.045),(.013,-.01)],(0,y,HH-.42),'glow' if on else 'ceramic','bulbh' if on else 'small',20)
lamp(.55,1); lamp(6.0,0)
# ---- kitchen shell
WY0,WY1,WB,WT=2.55,3.95,.98,2.25; KH=2.62; HT=1.28
quad('kfloor',[(KX0,KY0,0),(KX0,KY1,0),(KX1,KY1,0),(KX1,KY0,0)],'lino','shell'); quad('kceil',[(KX0,KY0,KH),(KX1,KY0,KH),(KX1,KY1,KH),(KX0,KY1,KH)],'plaster','shell')
def kq(name,a,b,z0,z1,m,off=0): quad(name,[(*a,z0),(*b,z0),(*b,z1),(*a,z1)],m,'shell',(off,z0))
def kwall(name,a,b,off=0,z0=0,z1=KH):
    if z0<HT: kq(name+'t',a,b,z0,min(HT,z1),'tile',off)
    if z1>HT: kq(name+'p',a,b,max(HT,z0),z1,'plaster',off)
kwall('k+y',(KX1,KY1)[::1],(KX0,KY1)); kwall('k-y',(KX0,KY0),(KX1,KY0))
kwall('kw1',(KX0,KY1),(KX0,WY1)); kwall('kw2',(KX0,WY0),(KX0,KY0),.1); kwall('kw3',(KX0,WY1),(KX0,WY0),.5,0,WB); kwall('kw4',(KX0,WY1),(KX0,WY0),.5,WT,KH)
kwall('ke1',(KX1,KY0),(KX1,DY0-.1)); kwall('ke2',(KX1,DY1+.1),(KX1,KY1),.3); kwall('ke3',(KX1,DY0-.1),(KX1,DY1+.1),.2,DH+.1,KH)
for a,b,off in (((KX1,KY1-.008),(KX0,KY1-.008),0),((KX0,KY0+.008),(KX1,KY0+.008),0)): box('tr',((KX0+KX1)/2,a[1],HT),(KX1-KX0,.016,.03),'green','kit',0,.005)
for a,b in ((KY0,WY0-.08),(WY1+.08,KY1)): box('tr',(KX0+.008,(a+b)/2,HT),(.016,b-a,.03),'green','kit',1,.005)
# window: reveal, frame, glazing bars, sill
D=.16
quad('r1',[(KX0,WY0,WB),(KX0,WY0,WT),(KX0-D,WY0,WT),(KX0-D,WY0,WB)],'plaster','shell'); quad('r2',[(KX0-D,WY1,WB),(KX0-D,WY1,WT),(KX0,WY1,WT),(KX0,WY1,WB)],'plaster','shell'); quad('r3',[(KX0,WY0,WT),(KX0,WY1,WT),(KX0-D,WY1,WT),(KX0-D,WY0,WT)],'plaster','shell')
box('sill',(KX0-.03,(WY0+WY1)/2,WB-.012),(.30,WY1-WY0+.14,.03),'trim','kit',1,.008); wx=KX0-D+.03
for y in (WY0+.03,WY1-.03,(WY0+WY1)/2): box('wf',(wx,y,(WB+WT)/2),(.045,.06 if y!=(WY0+WY1)/2 else .075,WT-WB),'trim','kit',2)
for z in (WB+.03,WT-.03,WB+.86): box('wb',(wx,(WY0+WY1)/2,z),(.045 if z!=WB+.86 else .03,WY1-WY0,.06 if z!=WB+.86 else .032),'trim','kit',1)
quad('pane',[(wx,WY0,WB),(wx,WY1,WB),(wx,WY1,WT),(wx,WY0,WT)],'glass','pane')
tube('rod',[(KX0+.09,WY0-.28,WT+.10),(KX0+.09,3.2,WT+.095),(KX0+.09,WY1+.28,WT+.10)],.009,'brass','kit')
for q,(a,b) in enumerate(((WY0-.24,WY0+.20),(WY1-.16,WY1+.24))):
    def cu(u,v,a=a,b=b,q=q): g=1-.16*math.sin(min(1,v)*2.4); y=(a+b)/2+(u-.5)*(b-a)*g; return (KX0+.09+.030*math.sin(u*math.pi*2*6.5+.6*math.sin(v*3)+q)*(.55+.45*v)+.008*math.sin(u*31+v*5),y,WT+.09-v*1.62)
    sheet('curtain',cu,110,36,'linen','kit',.002)
# units along the +y wall, right to left from the hall side
def unit(x0,x1): 
    box('ub',((x0+x1)/2,KY1-.29,.47),(x1-x0,.56,.76),'cab','kit',2); box('kick',((x0+x1)/2,KY1-.26,.045),(x1-x0,.50,.09),'black','kit'); n=round((x1-x0)/.5)
    for i in range(n):
        w=(x1-x0)/n; x=x0+w*(i+.5); box('dr',(x,KY1-.58,.77),(w-.012,.022,.13),'cab','kit',0,.006); box('do',(x,KY1-.58,.395),(w-.012,.022,.59),'cab','kit',2,.006); box('dp',(x,KY1-.593,.395),(w-.14,.006,.45),'cab','kit',2,.003); tube('hd',[(x-.05,KY1-.592,.77),(x-.045,KY1-.615,.77),(x+.045,KY1-.615,.77),(x+.05,KY1-.592,.77)],.005,'brass','kit',6); tube('hd',[(x+(.17 if i%2==0 else -.17),KY1-.592,.62),(x+(.17 if i%2==0 else -.17),KY1-.615,.61),(x+(.17 if i%2==0 else -.17),KY1-.615,.54),(x+(.17 if i%2==0 else -.17),KY1-.592,.53)],.005,'brass','kit',6)
unit(-4.55,-1.85); box('top1',(-4.02,KY1-.30,.87),(1.1,.62,.038),'wood','kit',0,.006); box('top2',(-2.31,KY1-.30,.87),(1.0,.62,.038),'wood','kit',0,.006); 
box('sk1',(-3.14,KY1-.555,.875),(.66,.05,.05),'ceramic','kit',0,.012); box('sk2',(-3.14,KY1-.04,.875),(.66,.08,.05),'ceramic','kit',0,.012); [box('sk3',(x,KY1-.30,.875),(.05,.56,.05),'ceramic','kit',1,.012) for x in (-3.445,-2.835)]; box('sk4',(-3.14,KY1-.30,.70),(.60,.5,.02),'ceramic','kit')
tube('tap',[(-3.14,KY1-.05,.90),(-3.14,KY1-.05,1.12),(-3.14,KY1-.14,1.20),(-3.14,KY1-.23,1.15),(-3.14,KY1-.24,1.10)],.011,'steel','kit'); [lathe('tk',[(0,.05),(.022,.048),(.022,.036),(.008,.032),(.008,0),(0,0)],(-3.14+q*.09,KY1-.05,.90),'steel','kit',12) for q in (-1,1)]
mug=[(0,.006),(.034,.006),(.037,.02),(.037,.092),(.040,.092),(.041,.02),(.036,0),(0,0)]
def mugs(x,y,z,g,r=0): lathe('mug',mug,(x,y,z),'ceramic',g,28); tube('mh',[(x+.038*math.cos(r),y+.038*math.sin(r),z+.075),(x+.068*math.cos(r),y+.068*math.sin(r),z+.066),(x+.062*math.cos(r),y+.062*math.sin(r),z+.03),(x+.038*math.cos(r),y+.038*math.sin(r),z+.02)],.0045,'ceramic',g,6)
mugs(-2.62,KY1-.32,.889,'small',2.3)
lathe('kettle',[(0,.0),(.10,.0),(.112,.02),(.108,.09),(.07,.145),(.03,.158),(.012,.165),(.014,.18),(0,.185)],(-4.05,KY1-.30,.889),'enamel','small',36); tube('kh',[(-4.14,KY1-.30,1.02),(-4.13,KY1-.30,1.13),(-3.97,KY1-.30,1.13),(-3.96,KY1-.30,1.02)],.008,'black','small'); tube('ks',[(-3.96,KY1-.30,.95),(-3.90,KY1-.30,.99),(-3.87,KY1-.30,1.05)],.014,'enamel','small')
box('sh',(-3.2,KY1-.11,1.62),(2.0,.20,.026),'wood','kit',0,.004); [box('sb',(x,KY1-.09,1.55),(.024,.15,.12),'wood','kit',2) for x in (-4.05,-3.2,-2.35)]
plate=[(0,.008),(.075,.008),(.10,.016),(.128,.022),(.130,.019),(.10,.010),(.078,.002),(.06,0),(0,0)]
for i in range(6): lathe('ps',plate,(-3.75,KY1-.115,1.633+i*.0105),'ceramic','small',36,sx=.72,sy=.72)
for i,x in enumerate((-3.35,-3.2,-3.05)): lathe('jar',[(0,0),(.04,0),(.043,.01),(.043,.11),(.036,.125),(.038,.14),(0,.142)],(x,KY1-.11,1.633),['enamel','shade','enamel'][i],'small',24)
mugs(-2.72,KY1-.11,1.633,'small',-1.2)
# fridge, calendar, clock
box('fd',(-1.42,KY1-.33,.82),(.62,.60,1.62),'enamel','kit',2,.035); box('fl',(-1.42,KY1-.633,1.27),(.60,.03,.62),'enamel','kit',2,.012); box('fl2',(-1.42,KY1-.633,.51),(.60,.03,.86),'enamel','kit',2,.012); [box('fh',(-1.66,KY1-.665,z),(.02,.03,h),'steel','kit',2,.006) for z,h in ((1.12,.22),(.82,.22))]; box('nt',(-1.36,KY1-.650,1.36),(.10,.002,.13),'paperw','kit',2,0,(0,.06,0)); box('nt2',(-1.52,KY1-.650,1.42),(.08,.002,.08),'paperw','kit',2,0,(0,-.04,0))
box('cal',(KX0+.004,4.62,1.62),(.006,.24,.34),'paperw','small',2,0); box('calp',(KX0+.008,4.62,1.70),(.004,.22,.16),'photo2','small',2,0)
lathe('clk',[(0,.02),(.125,.02),(.128,.035),(.14,.035),(.145,.02),(.145,0),(0,0)],(KX0,1.86,1.92),'black','small',48,rot=(0,math.pi/2,0)); lathe('clf',[(0,.0225),(.122,.0225),(.122,.021)],(KX0,1.86,1.92),'paperw','small',48,rot=(0,math.pi/2,0)); [box('ch',(KX0+.026,1.86+math.sin(a)*l*.42,1.92+math.cos(a)*l*.42),(.003,.007,l),'black','small',2,0,(-a,0,0)) for a,l in ((1.9,.07),(-.35,.10))]
# table, 1.35 x .80
TX,TY,TZ=-3.18,3.24,.755; g='kit'
box('tt',(TX,TY,TZ-.016),(.82,1.36,.032),'wood',g,1,.006); [box('ap',(TX+q*.34,TY,TZ-.075),(.022,1.16,.085),'wood',g,1) for q in (-1,1)]; [box('ap',(TX,TY+q*.60,TZ-.075),(.66,.022,.085),'wood',g,0) for q in (-1,1)]; [box('tl',(TX+a*.345,TY+b*.605,(TZ-.032)/2),(.055,.055,TZ-.032),'wood',g,2,.008) for a in (-1,1) for b in (-1,1)]
def chair(name,x,y,rz,grp):
    R_=Matrix.Rotation(rz,4,'Z'); W=lambda p:Vector((x,y,0))+R_@Vector(p); Bx=lambda c,d,ax=2,tilt=0,bv=.006:box(name,W(c),d,'wood',grp,ax,bv,Euler((tilt,0,rz),'XYZ'))     # faces -y; back at +y
    Bx((0,0,.445),(.40,.40,.028),0,bv=.011); [Bx((a*.165,-.165,.215),(.034,.034,.43)) for a in (-1,1)]; [Bx((a*.17,.19,.45),(.034,.030,.90),2,-.05) for a in (-1,1)]
    [Bx((0,.176+.05*(z-.45)+.012,z),(.31,.018,h),0) for z,h in ((.60,.05),(.72,.05),(.85,.075))]; [Bx((a*.165,0,.20),(.02,.32,.024),1) for a in (-1,1)]; Bx((0,-.165,.27),(.31,.02,.024),0)
chair('cA',TX,TY-.70,math.pi,'chairA')                            # the empty place, pushed in
chair('cB',TX+.16,TY+1.02,-.38,'chairB')                          # the used one, pushed back
chair('cC',TX-.02,TY-.94,math.pi+.30,'chairC')                    # the empty place, as it was
def setting(y,s,used):
    lathe('pl',plate,(TX,y,TZ),'ceramic','small',56); X_=TX
    if used: box('fk',(X_+.03,y+.01,TZ+.021),(.016,.17,.003),'steel','small',1,.001,(0,.06,.7)); [box('cb',(X_+RND.uniform(-.05,.05),y+RND.uniform(-.05,.05),TZ+.011),(.006,.005,.004),'crumb','small',0,.001,(0,0,RND.random()*3)) for _ in range(16)]
    else: box('fk',(X_-s*.17,y,TZ+.003),(.014,.185,.003),'steel','small',1,.001)
    box('kn',(X_+s*.17,y,TZ+.003),(.013,.20,.003),'steel','small',1,.001,(0,0,.03 if not used else .25))
setting(TY-.45,1,0); setting(TY+.44,-1,1)
glassp=[(0,.006),(.029,.006),(.033,.108),(.0345,.108),(.031,0),(0,0)]; lathe('g1',glassp,(TX+.22,TY-.26,TZ),'glass','glass',36); lathe('g2',glassp,(TX-.21,TY+.24,TZ),'glass','glass',36); lathe('water',[(0,.007),(.0285,.007),(.0305,.052),(0,.052)],(TX-.21,TY+.24,TZ),'glass','glass',36)
lathe('vase',[(0,.004),(.03,.004),(.046,.05),(.04,.10),(.018,.15),(.022,.175),(.019,.175),(.015,.15),(.036,.10),(0,.02)],(TX+.04,TY+.0,TZ),'shade','small',36)
for i in range(5):
    a=i*1.26+.3; r=.09+.03*(i%3); z=.33-.05*(i%2); p=[(TX+.04,TY,TZ+.15),(TX+.04+.02*math.cos(a),TY+.02*math.sin(a),TZ+.24),(TX+.04+r*.6*math.cos(a),TY+r*.6*math.sin(a),TZ+z),(TX+.04+r*math.cos(a),TY+r*math.sin(a),TZ+z-.07)]; tube('stm',p,.0018,'wilt','small',5); lathe('hdf',[(0,.0),(.012,-.006),(.022,-.022),(.013,-.034),(0,-.03)],p[-1],'wilt','small',9,sx=1,sy=.8,rot=(.5*math.cos(a),.4,a))
for i in range(7): a=RND.random()*6.3; r=.06+RND.random()*.13; box('pt',(TX+.04+r*math.cos(a),TY+r*math.sin(a),TZ+.002),(.018,.010,.0015),'wilt','small',0,0,(RND.uniform(-.2,.2),RND.uniform(-.2,.2),a))
box('env',(TX+.17,TY+.13,TZ+.002),(.11,.22,.003),'paperw','small',1,.0005,(0,0,.32)); tube('key',[(TX+.18,TY+.10,TZ+.0065),(TX+.165,TY+.145,TZ+.0065)],.002,'brass','small',6); lathe('kr',[(.006,0),(.0105,.0),(.0105,.003),(.006,.003),(.006,0)],(TX+.184,TY+.088,TZ+.005),'brass','small',20); box('kb',(TX+.171,TY+.146,TZ+.0065),(.008,.006,.002),'brass','small',0,0,(0,0,.3))
# pendant over the table
tube('pf',[(TX,TY,KH),(TX,TY,2.1),(TX,TY,1.72)],.003,'black','small',6); lathe('pr',[(0,0),(.05,0),(.045,-.02),(0,-.025)],(TX,TY,KH),'enamel','small'); lathe('psd',[(.022,0),(.04,-.02),(.10,-.05),(.19,-.15),(.205,-.17),(.200,-.17),(.095,-.055),(.036,-.026),(.018,-.008)],(TX,TY,1.74),'shade','small',56); lathe('pb',[(0,-.13),(.024,-.122),(.032,-.098),(.026,-.068),(.013,-.045),(.013,-.01)],(TX,TY,1.74),'glow','bulbk',20)
# ---- the two doors at the far end, their own piece (y = 0 is the wall)
E=100.0
quad('ew',[(-HW,E,0),(HW,E,0),(HW,E,HH),(-HW,E,HH)],'paper','end',(0,0)); box('ecor',(0,E-.03,HH-.045),(HW*2,.06,.09),'plaster','end',0,.02)
door('dl',-.415,E-.02,0,0,'cab','end',w=.62,h=2.03,gap=.018,side=1); door('dr',.415,E-.02,0,0,'trim','end',w=.62,h=2.03,gap=.018,side=-1)
box('mid',(0,E-.012,1.0),(.012,.03,2.0),'green','end',2)
for i,z in enumerate((.92,.98,1.05,1.11,1.19)): box('mk',(-.415-.31-.055,E-.0835,z),(.045,.0015,.0025),'black','end',0,0,(0,RND.uniform(-.06,.06),0))     # a child was measured here
