"""The front of TEMPO-82 in 3D, made in Blender: case, clear front, printed frame, keys.

  pip install bpy pillow numpy
  python3 case/bake/print.py <folder>                       the flat prints, first
  python3 case/bake/scene.py <folder> chrono|train 1200 40  the pictures, about 5 minutes each
  python3 case/bake/pack.py <folder>                        what the app loads, into case/

1 unit is half a rem of the app. The lamp stands where the LCD's own digit shadows say it does.
Shapes, plastics and light follow the owner's reference pictures, chosen by eye and not measured.
"""
import bpy,math,sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import places
from PIL import Image,ImageDraw,ImageFont
OUT,which,W,SPP=sys.argv[1].rstrip('/')+'/',sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);KEYS={};SSS,SC=.7,.25
LAMP=(-.527,.527,.667);GL=(1.2,1.9,.05,.34);FONT=os.path.dirname(os.path.abspath(__file__))+'/../../saira-keys.woff'
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
lin=lambda c:tuple((v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in (x/255 for x in c))+(1,)
def ring(cx,cy,w,h,r,z,n=24):
    r=min(r,w/2-1e-4,h/2-1e-4);p=[]
    for (sx,sy,a0) in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(n+1):
            a=math.radians(a0+90*i/n);p.append((cx+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a),z))
    return p
def loft(name,rings,mat,cap=True,flip=False):
    n=len(rings[0]);v=[q for r in rings for q in r];f=[]
    for k in range(len(rings)-1):
        for i in range(n):
            j=(i+1)%n;q=(k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i);f.append(q[::-1] if flip else q)
    if cap:
        b=(len(rings)-1)*n;f.append(tuple(range(b,b+n)))
    m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.validate();o=bpy.data.objects.new(name,m);sc.collection.objects.link(o);o.data.materials.append(mat)
    for p in m.polygons:p.use_smooth=True
    return o
def material(name,rgb,rough=.42,sss=0,label=None,ink=None,box=None,grain=.012,spec=.5,glow=None,skin=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N,L=t.nodes,t.links;b=N['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(rgb);b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec
    if rgb[0]>rgb[2]*3:b.inputs['Specular Tint'].default_value=(1,.5,.2,1);b.inputs['Specular IOR Level'].default_value=1
    if sss:
        b.inputs['Subsurface Weight'].default_value=min(1,sss*SSS*5);b.inputs['Subsurface Radius'].default_value=(1,.32,.12) if rgb[0]>rgb[2]*2 else (1,.88,.76);b.inputs['Subsurface Scale'].default_value=SC
    g=N.new('ShaderNodeNewGeometry')
    if skin:   # moulded texture: small soft bumps, close together
        size,deep,much=skin;n=N.new('ShaderNodeTexVoronoi');n.feature='SMOOTH_F1';n.inputs['Smoothness'].default_value=.6;n.inputs['Scale'].default_value=size;L.new(g.outputs['Position'],n.inputs['Vector'])
        n2=N.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=size*.45;n2.inputs['Detail'].default_value=4;L.new(g.outputs['Position'],n2.inputs['Vector']);ad=N.new('ShaderNodeMath');ad.operation='ADD';L.new(n.outputs['Distance'],ad.inputs[0]);L.new(n2.outputs['Fac'],ad.inputs[1])
        u=N.new('ShaderNodeBump');u.inputs['Strength'].default_value=much;u.inputs['Distance'].default_value=deep;L.new(ad.outputs[0],u.inputs['Height']);L.new(u.outputs['Normal'],b.inputs['Normal'])
    elif grain:
        n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=14;n.inputs['Detail'].default_value=3;L.new(g.outputs['Position'],n.inputs['Vector'])
        u=N.new('ShaderNodeBump');u.inputs['Strength'].default_value=.12;u.inputs['Distance'].default_value=grain;L.new(n.outputs['Fac'],u.inputs['Height']);L.new(u.outputs['Normal'],b.inputs['Normal'])
    if label:
        cx,cy,w,h=box;im=bpy.data.images.load(label);im.colorspace_settings.name='Non-Color'
        mp=N.new('ShaderNodeMapping');mp.vector_type='POINT';mp.inputs['Location'].default_value=(.5-cx/w,.5-cy/h,0);mp.inputs['Scale'].default_value=(1/w,1/h,1);L.new(g.outputs['Position'],mp.inputs['Vector'])
        ti=N.new('ShaderNodeTexImage');ti.image=im;ti.extension='CLIP';L.new(mp.outputs['Vector'],ti.inputs['Vector'])
        mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs['A'].default_value=lin(rgb);mx.inputs['B'].default_value=lin(ink);L.new(ti.outputs['Color'],mx.inputs['Factor']);L.new(mx.outputs['Result'],b.inputs['Base Color'])
        mr=N.new('ShaderNodeMix');mr.data_type='FLOAT';mr.inputs['A'].default_value=rough;mr.inputs['B'].default_value=.6;L.new(ti.outputs['Color'],mr.inputs['Factor']);L.new(mr.outputs['Result'],b.inputs['Roughness'])
    # Drawn touch, not physics: edges turned towards the lamp lean to a second colour.
    if glow:
        src=b.inputs['Base Color'].links;d=N.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT';d.inputs[1].default_value=LAMP;L.new(g.outputs['Normal'],d.inputs[0])
        ra=N.new('ShaderNodeMapRange');ra.interpolation_type='SMOOTHSTEP';ra.inputs['From Min'].default_value=.70;ra.inputs['From Max'].default_value=.99;ra.inputs['To Max'].default_value=glow[1];L.new(d.outputs['Value'],ra.inputs['Value'])
        q=N.new('ShaderNodeMix');q.data_type='RGBA';q.inputs['B'].default_value=lin(glow[0]);L.new(ra.outputs['Result'],q.inputs['Factor'])
        if src:L.new(src[0].from_socket,q.inputs['A'])
        else:q.inputs['A'].default_value=lin(rgb)
        L.new(q.outputs['Result'],b.inputs['Base Color'])
    return m
def label(name,w,h,items,font):
    k=140;im=Image.new('L',(int(w*k),int(h*k)),0);d=ImageDraw.Draw(im)
    for t,x,y,size,track in items:
        X,Y=(.5+x/w)*w*k,(.5-y/h)*h*k
        if t in('+','-'):
            a,b=size*k/2,.075*k
            d.rounded_rectangle((X-a,Y-b,X+a,Y+b),.02*k,fill=255)
            if t=='+':d.rounded_rectangle((X-b,Y-a,X+b,Y+a),.02*k,fill=255)
            continue
        if t in('(+)','(-)'):   # in a ring: what the key does while a value blinks
            r,a,b,l=size*k/2,.168*k,.054*k,.064*k
            d.ellipse((X-r,Y-r,X+r,Y+r),outline=255,width=round(l));d.rectangle((X-a,Y-b,X+a,Y+b),fill=255)
            if t=='(+)':d.rectangle((X-b,Y-a,X+b,Y+a),fill=255)
            continue
        f=ImageFont.truetype(font,int(size*k));ws=[f.getlength(c)+track*size*k for c in t];x0=X-(sum(ws)-track*size*k)/2;asc=f.getbbox('H',anchor='ls');mid=-(asc[1])/2
        for c,a in zip(t,ws):d.text((x0,Y+mid),c,font=f,fill=255,anchor='ls');x0+=a
    p=f'{OUT}label-{which}-{name}.png';im.save(p);return p
# One key: straight sides, a rounded edge and a flat face, level with the case (HIGH). Down, it lies TRAVEL deeper, in its opening.
# The pills and the small ones stand up a little, and go down well below the case, so that it is seen.
# Only the three lines in the lower third of the big ones stand out, as the keys had up to version 88.
HIGH,TRAVEL=.14,.7
DEPTH=lambda n:.52 if n in places.SMALL else TRAVEL if {**places.KEYS,**places.TRAINING}[n][3]>2 else .78
RUBBER,PILLS,SHELL=(22,.02,.3),(22,.016,.3),(17,.012,.2)
def key(name,x,y,w,h,rgb,inkc,items,font,sss,r=.52,edge=.13):
    KEYS[name]=dict(box=(x,y,w,h),parts=[]);large=h>5;red=rgb[0]>rgb[2]*3
    if large:items=[(t,a,b+1.42,s,k) for t,a,b,s,k in items]   # the word makes room for the lines
    glow=lambda much:((255,140,62),.75*much) if red else ((120,117,112),.35) if rgb[0]<90 else None
    # Below the gap around it is a rim of its own plastic, so that one does not look into the dark there.
    R=[ring(x,y,w+.11,h+.11,r+.05,-1.6),ring(x,y,w+.11,h+.11,r+.05,-.16),ring(x,y,w,h,r,-.16),ring(x,y,w,h,r,HIGH-edge)]
    for i in range(1,11):
        a=math.pi/2*i/10;e=edge*(1-math.cos(a));R.append(ring(x,y,w-2*e,h-2*e,r-e,HIGH-edge+edge*math.sin(a)))
    for i in range(1,8):
        q=1-i/8;R.append(ring(x,y,(w-2*edge)*q,(h-2*edge)*q,(r-edge)*q,HIGH))
    KEYS[name]['parts'].append(loft(name,R,material(name,rgb,.3,sss,label(name,w,h,items,font),inkc,(x,y,w,h),glow=glow(1),skin=SKIN)))
    if not large:return
    m=material(name+'-lines',rgb,.3,sss,glow=glow(.2));wide,thick,up=w*.606,.27,.13   # calmer than the edge: so near each other, they would look orange
    for k in(-1,0,1):
        yy=y-.255*h+k*.63;R=[ring(x,yy,wide,thick,thick/2,HIGH-.02)]
        for i in range(9):
            a=math.pi/2*i/8;e=(thick/2-.004)*(1-math.cos(a));R.append(ring(x,yy,wide-2*e,thick-2*e,thick/2-e,HIGH+up*math.sin(a)))
        KEYS[name]['parts'].append(loft(name+'-line',R,m))
# A pill of soft rubber: it stands up a little from the panel it is in, with a round edge and a nearly flat top.
FLOOR=.1
def pill(name,x,y,w,h,rgb,inkc,items,font,top=.33,edge=.24,low=-1.6):
    KEYS.setdefault(name,dict(box=(x,y,w,h),parts=[]));r=h/2-.002;R=[ring(x,y,w,h,r,low),ring(x,y,w,h,r,top-edge)]
    for i in range(1,15):
        a=math.pi/2*i/14;e=edge*1.15*(1-math.cos(a));R.append(ring(x,y,w-2*e,h-2*e,r-e,top-edge+edge*.94*math.sin(a)))
    e=edge*1.15
    for i in range(1,7):q=1-i/7;R.append(ring(x,y,(w-h)+(h-2*e)*q if i<6 else .02,(h-2*e)*q,(r-e)*q,top-.06*edge*q*q))
    KEYS[name]['parts'].append(loft(name,R,material(name,rgb,.5,.02,label(name,w,h,items,font),inkc,(x,y,w,h),glow=((120,117,112),.16),skin=PILLS)))
# An outline of straight sides with a radius at each corner: (x, y, radius).
def rounded(P,n=14):
    out=[];sign=lambda v:(v>0)-(v<0)
    for i,(x,y,r) in enumerate(P):
        a,b=P[i-1],P[(i+1)%len(P)];da=(sign(a[0]-x),sign(a[1]-y));db=(sign(b[0]-x),sign(b[1]-y));cx,cy=x+r*(da[0]+db[0]),y+r*(da[1]+db[1])
        for k in range(n+1):t=math.pi/2*k/n;out.append((cx-r*(db[0]*math.cos(t)+da[0]*math.sin(t)),cy-r*(db[1]*math.cos(t)+da[1]*math.sin(t))))
    return out
def slab(name,P,z,thick,bevel,mat):
    cv=bpy.data.curves.new(name,'CURVE');cv.dimensions='2D';cv.fill_mode='BOTH';cv.extrude=thick/2-bevel;cv.bevel_depth=bevel;cv.bevel_resolution=8;cv.offset=-bevel
    s=cv.splines.new('POLY');s.points.add(len(P)-1);s.use_cyclic_u=True
    for q,k in zip(s.points,P):q.co=(*k,0,1)
    o=bpy.data.objects.new(name,cv);sc.collection.objects.link(o);cv.materials.append(mat);o.location.z=z-thick/2;return o
def area(loc,size,power,target=(0,0,0),col=(1,1,1)):
    from mathutils import Vector
    l=bpy.data.lights.new('a','AREA');l.shape='DISK';l.size=size;l.energy=power;l.color=col;o=bpy.data.objects.new('a',l);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def outline(cv,x0,y0,x1,y1,r):
    p=ring((x0+x1)/2,(y0+y1)/2,abs(x1-x0),abs(y1-y0),r,0,16);s=cv.splines.new('POLY');s.points.add(len(p)-1);s.use_cyclic_u=True
    for q,k in zip(s.points,p):q.co=(k[0],k[1],0,1)
# A flat part with openings and rounded edges, its top at z.
def plate(name,outer,holes,z,thick,bevel,mat):
    cv=bpy.data.curves.new(name,'CURVE');cv.dimensions='2D';cv.fill_mode='BOTH';cv.extrude=thick/2-bevel;cv.bevel_depth=bevel;cv.bevel_resolution=6;cv.offset=-bevel
    for o in [outer]+holes:outline(cv,*o)
    o=bpy.data.objects.new(name,cv);sc.collection.objects.link(o);cv.materials.append(mat);o.location.z=z-thick/2;return o
def printed(name,file,size,rough,spec,rest,edge=None,skin=None):
    m=material(name,rest,rough,0,grain=.004,spec=spec,skin=skin);N,L=m.node_tree.nodes,m.node_tree.links;g=N.new('ShaderNodeNewGeometry');mp=N.new('ShaderNodeMapping');mp.inputs['Location'].default_value=(.5,.5,0);mp.inputs['Scale'].default_value=(1/size[0],1/size[1],1)
    ti=N.new('ShaderNodeTexImage');ti.image=bpy.data.images.load(OUT+file);ti.extension='EXTEND';ti.interpolation='Cubic';L.new(g.outputs['Position'],mp.inputs['Vector']);L.new(mp.outputs['Vector'],ti.inputs['Vector']);c=ti.outputs['Color']
    if edge:  # drawn touch: the edge turned to the lamp is a little paler, as worn moulded plastic is
        d=N.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT';d.inputs[1].default_value=(-.62,.62,.48);L.new(g.outputs['Normal'],d.inputs[0]);ra=N.new('ShaderNodeMapRange');ra.interpolation_type='SMOOTHSTEP';ra.inputs['From Min'].default_value=.6;ra.inputs['From Max'].default_value=.86;ra.inputs['To Max'].default_value=edge[1];L.new(d.outputs['Value'],ra.inputs['Value'])
        q=N.new('ShaderNodeMix');q.data_type='RGBA';q.inputs['B'].default_value=lin(edge[0]);L.new(ra.outputs['Result'],q.inputs['Factor']);L.new(c,q.inputs['A']);c=q.outputs['Result']
    L.new(c,N['Principled BSDF'].inputs['Base Color']);return m
def window(y,outer,holes,z,thick,bevel):
    m=bpy.data.materials.new('window');m.use_nodes=True;N,L=m.node_tree.nodes,m.node_tree.links;a=N.new('ShaderNodeBsdfTransparent');a.inputs['Color'].default_value=(.97,.975,.97,1);b=N.new('ShaderNodeBsdfGlossy');b.inputs['Roughness'].default_value=.12;f=N.new('ShaderNodeFresnel');bk=N.new('ShaderNodeNewGeometry');io=N.new('ShaderNodeMapRange');io.inputs['To Min'].default_value=1.49;io.inputs['To Max'].default_value=1/1.49;L.new(bk.outputs['Backfacing'],io.inputs['Value']);L.new(io.outputs[0],f.inputs['IOR'])
    q=N.new('ShaderNodeMixShader');L.new(f.outputs[0],q.inputs[0]);L.new(a.outputs[0],q.inputs[1]);L.new(b.outputs[0],q.inputs[2]);L.new(q.outputs[0],N['Material Output'].inputs['Surface'])
    # Drawn touch: the rounded edge turned to the lamp is paler, along the left and the top.
    g=N.new('ShaderNodeNewGeometry');d=N.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT';d.inputs[1].default_value=(-.62,.62,.48);L.new(g.outputs['Normal'],d.inputs[0]);ra=N.new('ShaderNodeMapRange');ra.interpolation_type='SMOOTHSTEP';ra.inputs['From Min'].default_value=.6;ra.inputs['From Max'].default_value=.88;ra.inputs['To Max'].default_value=.22;L.new(d.outputs['Value'],ra.inputs['Value'])
    df=N.new('ShaderNodeBsdfDiffuse');df.inputs['Color'].default_value=lin((206,204,198));e=N.new('ShaderNodeMixShader');L.new(ra.outputs[0],e.inputs[0]);L.new(q.outputs[0],e.inputs[1]);L.new(df.outputs[0],e.inputs[2]);L.new(e.outputs[0],N['Material Output'].inputs['Surface'])
    # Over the small keys the front only has an opening, and its edge is not seen: the edge that is seen is that of the frame. Standing
    # .26 above the frame, it looked like a raised ring around the key.
    def math_(op,a,b=None):
        n=N.new('ShaderNodeMath');n.operation=op;L.new(a,n.inputs[0])
        if isinstance(b,(int,float)):n.inputs[1].default_value=b
        elif b:L.new(b,n.inputs[1])
        return n.outputs[0]
    ge=N.new('ShaderNodeNewGeometry');no,po=N.new('ShaderNodeSeparateXYZ'),N.new('ShaderNodeSeparateXYZ');L.new(ge.outputs['True Normal'],no.inputs[0]);L.new(ge.outputs['Position'],po.inputs[0])
    hole=math_('LESS_THAN',math_('ABSOLUTE',no.outputs[2]),.995)
    for where in(math_('LESS_THAN',po.outputs[1],Y(8.05)),math_('GREATER_THAN',po.outputs[1],Y(9.02)),math_('LESS_THAN',math_('ABSOLUTE',po.outputs[0]),8.1)):hole=math_('MULTIPLY',hole,where)
    mt=N.new('ShaderNodeBsdfTransparent')
    e=N.new('ShaderNodeMixShader');L.new(hole,e.inputs[0]);L.new(N['Material Output'].inputs['Surface'].links[0].from_socket,e.inputs[1]);L.new(mt.outputs[0],e.inputs[2]);L.new(e.outputs[0],N['Material Output'].inputs['Surface'])
    x=0;plate('window',outer,holes,z,thick,bevel,m)
    # What the window mirrors: a pale room, brighter to the upper left. Seen by reflections only.
    e=loft('room',[ring(x,y+3,60,60,1,60),ring(x,y+3,.1,.1,.02,60)],bpy.data.materials.new('room'));m=e.data.materials[0];m.use_nodes=True;N,L=m.node_tree.nodes,m.node_tree.links;g=N.new('ShaderNodeNewGeometry');d=N.new('ShaderNodeVectorMath');d.operation='DOT_PRODUCT';d.inputs[1].default_value=(-.52,.85,0);s=N.new('ShaderNodeMapRange');s.interpolation_type='SMOOTHSTEP'
    k=y*.85;s.inputs['From Min'].default_value=k+GL[0];s.inputs['From Max'].default_value=k+GL[1];s.inputs['To Min'].default_value=GL[2];s.inputs['To Max'].default_value=GL[3];em=N.new('ShaderNodeEmission');L.new(g.outputs['Position'],d.inputs[0]);L.new(d.outputs['Value'],s.inputs['Value']);L.new(s.outputs['Result'],em.inputs['Strength']);L.new(em.outputs[0],N['Material Output'].inputs['Surface'])
    e.visible_camera=e.visible_diffuse=e.visible_shadow=e.visible_transmission=False
DARK=(38,37,35)
# The app's own card, in its own measures: 1 unit is half a rem, 0,0 the middle of the card.
FW,FH=20.4,34;X=lambda v:(v-4.31)*2;Y=lambda v:(7.63-v)*2;box=lambda x,y,w,h:(X(x),Y(y),X(x+w),Y(y+h));mid=lambda x,y,w,h:(X(x+w/2),Y(y+h/2),2*w,2*h)
OR,INK,CR=(199,45,17),(48,46,44),(246,240,228);F=FONT
# One layout for both pages, from places.py. Here the card begins inside the rim of the case.
card_=lambda b:(b[0]-.382,b[1]-.4195,b[2],b[3]);SCREEN,LCDBOX=card_(places.SCREEN),card_(places.LCD);O=[card_(b) for b in places.KEYS.values()];m=.032;K=[(x+m,y+m,w-2*m,h-2*m) for x,y,w,h in O]
RUB=[(n,card_(b),'-' if n.endswith('Minus') else '+') for n,b in places.SMALL.items()] if which=='train' else []
one=lambda w:[(w,0,0,.76,.07)];big1=lambda w:[(w,0,0,1.15,.06)];big2=lambda a,b:[(a,0,.67,1.15,.06),(b,0,-.67,1.15,.06)]
L4=[('reset',one('RESET')),('recall',one('RECALL')),('split',big2('LAP','RELEASE')),('start',big2('START','STOP'))] if which=='chrono' else [('previousExercise',one('PREV')+[('(-)',-2.53,0,.84,0)]),('nextExercise',one('NEXT')+[('(+)',2.53,0,.84,0)]),('restReset',big1('RESET')),('restToggle',big2('START','STOP'))]
IV=(230,224,212)
SKIN=(19,.016,.34);SOFT=(35,34,32)
for (n,l),k in zip(L4[:2],K[:2]):pill(n,*mid(*k),SOFT,CR,l,F)
for (n,l),k,(c,i,s) in zip(L4[2:],K[2:],((DARK,CR,.03),(OR,CR,.2))):key(n,*mid(*k),c,i,l,F,s)
TRAY=card_(places.TRAY);g_=.03;HOLES=[(*box(*SCREEN),2*places.ROUND_SCREEN),(*box(*TRAY),TRAY[3])]+[(*box(*b),2*places.ROUND) for b in O[2:]]
plate('tray',(*box(TRAY[0]+g_,TRAY[1]+g_,TRAY[2]-2*g_,TRAY[3]-2*g_),TRAY[3]-2*g_-.05),[(*box(*b),b[3]) for b in O[:2]],FLOOR,.5,.07,material('tray',(33,32,30),.45,grain=0,skin=(19,.011,.2),glow=((150,147,141),.28)))
x0,y1,x1,y0=box(-.38,-.42,9.38-0+.38-.38,16.1-0);a,t=2*places.BUMPER['side'],2*places.BUMPER['bottom'];yt=Y(places.BUMPER['top']-.4195);TOP=.2
rub=material('rubber',(39,38,36),.55,grain=0,skin=RUBBER,glow=((120,117,112),.14));ridge=material('ridge',(46,45,43),.5,grain=0,skin=PILLS,glow=((120,117,112),.3))
slab('bumper',rounded([(x0,yt,.16),(x0,y0,2*places.ROUND_CASE),(x1,y0,2*places.ROUND_CASE),(x1,yt,.16),(x1-a,yt,.5),(x1-a,y0+t,.75),(x0+a,y0+t,.75),(x0+a,yt,.5)]),TOP,2.9,.11,rub)
for i in range(5):
    for x in(x0+.5,x1-.5):
        yy=yt-2-i*1.25;th=.36;R=[ring(x,yy,.94,th,th/2,TOP-.05)]
        for k in range(10):q=math.pi/2*k/9;e=(th/2-.004)*(1-math.cos(q));R.append(ring(x,yy,.94-2*e,th-2*e,th/2-e,TOP+.15*math.sin(q)))
        loft('ridge',R,ridge)
card=(18.76,32.2);case=lambda file,holes:plate('case',(*box(-.38,-.42,9.38,16.1),2*places.ROUND_CASE),holes,.14,2.8,.08,printed('case',file,card,.38,.5,(241,237,228),skin=SHELL))
case('print-case.png',HOLES)
dark=material('well',(20,19,18),.7,grain=0);loft('well',[ring(0,Y(12.3),18.2,13.2,.5,-2.5),ring(0,Y(12.3),.1,.1,.02,-2.5)],dark)
# The screen, from the top: one clear piece with holes for the buttons; the frame, printed behind it; a gap; the LCD.
s,g=SCREEN,.035;out=box(s[0]+g,s[1]+g,s[2]-2*g,s[3]-2*g)
def front(cuts):
    window(Y(5.03),(*out,.74),cuts,.15,.25,.07)
    plate('frame',(*out,.74),[(*box(*LCDBOX),.2)]+cuts,-.11,.03,0,printed('frame',f'print-{which}.png',card,.5,.3,(40,39,37)))
front([(*box(*b),2*places.ROUND_SMALL) for _,b,_ in RUB])
loft('back',[ring(0,Y(5.31),17,15.2,.5,-.7),ring(0,Y(5.31),.1,.1,.02,-.7)],dark)
# Small pills of the same rubber, through holes in the clear front and in the frame. The signs are larger than letters.
# They stand as high above the frame as PREV and NEXT above their tray, and the frame bends down into each hole.
EDGE=.07;lip=material('lip',(40,39,37),.5,grain=.004,spec=.3)
for n,b,sign in RUB:
    x,y,w,h=mid(*b);at=lambda o,z:ring(x,y,w+2*o,h+2*o,h/2+o,z)
    loft('lip-'+n,[at(EDGE+.05,-.109),at(EDGE,-.109)]+[at(EDGE*(1-math.sin(t)),-.109-EDGE*(1-math.cos(t))) for t in(math.pi/2*k/10 for k in range(1,11))]+[at(0,-.68)],lip,cap=False,flip=True)
for n,b,sign in RUB:pill(n,*mid(b[0]+.03,b[1]+.03,b[2]-.06,b[3]-.06),SOFT,CR,[(sign,0,0,.56,0)],F,top=.11,edge=.23,low=-.68)
GLASS=mid(*LCDBOX);lcd=material('lcd',(196,204,188),.95,grain=0,spec=0);loft('lcd',[ring(0,Y(5.03),16.3,12.2,.5,-.52),ring(0,Y(5.03),.1,.1,.02,-.52)],lcd)
bg=(104,101,96)   # the charcoal ground of the app up to 1.2.0: a little of its light falls on the case
p=loft('table',[ring(0,0,200,200,1,-2.6),ring(0,0,.1,.1,.02,-2.6)],material('table',bg,.8,grain=.02));

f=3;EX=.55;area(tuple(94*f*v for v in LAMP),52*f,205000*f*f*EX,(0,0,0),(1,.988,.97));area((60*f,-40*f,60*f),60*f,14000*f*f*EX,(0,0,0),(.95,.97,1))
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.10
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;D=400;co.location=(0,0,D);c.sensor_width=36;c.sensor_fit='HORIZONTAL';c.lens=36*(D-.6)/FW;c.clip_end=900
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=6;sc.render.threads_mode='AUTO'
sc.render.resolution_x=W;sc.render.resolution_y=H=round(W*FH/FW);sc.view_settings.view_transform='Standard';sc.render.image_settings.file_format='PNG';sc.render.use_persistent_data=True
def shoot(file,box=None):   # the whole picture, or a part of it, in its pixels from the corner of the case
    sc.render.filepath=OUT+file;sc.render.use_border=sc.render.use_crop_to_border=bool(box)
    if box:
        x,y,w,h=box;x+=48;y+=53;q=.25;sc.render.border_min_x=(x+q)/W;sc.render.border_max_x=(x+w+q)/W;sc.render.border_min_y=1-(y+h-q)/H;sc.render.border_max_y=1-(y-q)/H
    bpy.ops.render.render(write_still=True)
# The front at rest. Then the window over a pale LCD and over a black one: from the two, pack.py
# works out how much light it lets through and how much shine it adds.
shoot(which+'-up.png')
if which=='chrono':
    g=places.pixels(places.LCD,0);shoot('lcd1.png',g);lcd.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0,0,0,1);shoot('lcd0.png',g);lcd.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*lin((196,204,188))[:3],1)
# Each key at its depths, its neighbours up, with all that its shadow and its light can reach. Both pages share START STOP.
for n in [k for k in KEYS if k!='restToggle']:
    small=n in places.SMALL;b=places.pixels(places.SMALL[n],3) if small else places.pixels({**places.KEYS,**places.TRAINING}[n]);a=places.AROUND_SMALL if small else places.AROUND
    for i in range(1,places.STEPS):
        for o in KEYS[n]['parts']:o.location.z=-DEPTH(n)*i/(places.STEPS-1)
        shoot(f'{n}-{i}.png',(b[0]-a,b[1]-a,b[2]+2*a,b[3]+2*a))
    for o in KEYS[n]['parts']:o.location.z=0
# What lies behind the parts, with its real openings: the case with nothing on it or in it, and the screen without its buttons.
def remove(*names):
    for o in list(sc.objects):
        if o.name in names:bpy.data.objects.remove(o)
if which=='chrono':
    remove('case','window','room','frame','lcd',*KEYS);case('print-blank.png',HOLES);shoot('case.png')
else:
    remove(*(n for n,*_ in RUB));shoot('train-screen.png')
